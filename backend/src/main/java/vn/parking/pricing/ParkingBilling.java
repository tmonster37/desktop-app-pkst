package vn.parking.pricing;

import static java.sql.Timestamp.from;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.parking.audit.AuditService;
import vn.parking.auth.Actor;
import vn.parking.common.Problem;
import vn.parking.common.Store;
import vn.parking.common.Util;
import vn.parking.payments.PaymentGateway;
import vn.parking.realtime.OperationsChange;

@Service
public class ParkingBilling {
  public record Tariff(UUID id, UUID lotId, String vehicleType, Instant effectiveAt,
                       long rateVnd, int unitMinutes, int graceMinutes, long capVnd) {}
  public record TariffList(UUID lotId, String lotCode, List<Tariff> items) {}
  public record Fee(UUID sessionId, UUID tariffId, String vehicleType, Instant entryAt,
                    Instant exitAt, @JsonFormat(shape = JsonFormat.Shape.STRING) long amountVnd,
                    UUID receiptId, Instant paidAt, String paymentMethod,
                    UUID qrOrderId, String qrStatus, String qrPayload, String checkoutUrl,
                    Instant qrExpiresAt) {}
  public record Daily(LocalDate date, long entries, long exits, long bookings,
                      long cashPayments,
                      @JsonFormat(shape = JsonFormat.Shape.STRING) BigDecimal cashRevenueVnd,
                      BigDecimal averageStaySeconds) {}
  public record Report(String timezone, List<Daily> days, long activeSessionsNow) {}
  private record Session(UUID lot, UUID owner, String status, Instant start, Instant end) {}
  private record FeeOrderRow(UUID id, UUID sessionId, long amountVnd, String provider,
                             long orderCode, String status, String paymentId, Instant expiresAt) {}

  private static final ZoneId REPORT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final long MAX_RATE = 1_000_000_000_000L;
  private static final long MIN_PAYOS_AMOUNT = 2_000L;
  private static final String FEE = """
      select f.session_id,f.tariff_id,t.vehicle_type,f.entry_at,f.exit_at,f.amount_vnd,
             r.id,r.paid_at,
             o.id,o.provider,o.status,o.qr_payload,o.checkout_url,o.expires_at,o.paid_at
      from parking_fees f
      join parking_tariffs t on t.id=f.tariff_id
      left join parking_cash_receipts r on r.session_id=f.session_id
      left join lateral (
        select id,provider,status,qr_payload,checkout_url,expires_at,paid_at
        from parking_fee_orders
        where session_id=f.session_id
        order by case when status='PAID' then 0 when status='PENDING' then 1 when status='CREATING' then 2 else 3 end,
                 created_at desc
        limit 1
      ) o on true
      where f.session_id=?
      """;

  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final AuditService audit;
  private final ApplicationEventPublisher events;
  private final Store db;
  private final PaymentGateway gateway;
  private final TransactionTemplate tx;
  private final String paymentMode;
  private final String publicUrl;

  ParkingBilling(
      JdbcTemplate jdbc,
      Clock clock,
      AuditService audit,
      ApplicationEventPublisher events,
      Store db,
      PaymentGateway gateway,
      PlatformTransactionManager tm,
      @Value("${parking.payment-mode}") String paymentMode,
      @Value("${parking.public-url}") String publicUrl) {
    this.jdbc = jdbc;
    this.clock = clock;
    this.audit = audit;
    this.events = events;
    this.db = db;
    this.gateway = gateway;
    this.tx = new TransactionTemplate(Objects.requireNonNull(tm));
    this.paymentMode = paymentMode;
    this.publicUrl = publicUrl;
  }

  @Transactional(readOnly = true)
  public TariffList listTariffs(Actor actor, String lotCode) {
    requireAdmin(actor);
    String code = (lotCode == null || lotCode.isBlank()) ? "MAIN" : lotCode.trim();
    var lots = jdbc.queryForList("select id from parking_lots where code=?", UUID.class, code);
    if (lots.isEmpty()) throw Problem.missing();
    UUID lotId = lots.getFirst();
    List<Tariff> items = jdbc.query("""
        select id,lot_id,vehicle_type,effective_at,rate_vnd,unit_minutes,grace_minutes,cap_vnd
        from parking_tariffs
        where lot_id=?
        order by vehicle_type asc, effective_at desc
        """, (r, i) -> new Tariff(r.getObject(1, UUID.class), r.getObject(2, UUID.class),
            r.getString(3), instant(r, 4), r.getLong(5), r.getInt(6), r.getInt(7), r.getLong(8)),
        lotId);
    return new TariffList(lotId, code, items);
  }

  @Transactional
  public Tariff addTariff(Actor actor, UUID lot, String vehicle, Instant effective, long rate,
                          int unit, int grace, long cap, String reason) {
    requireAdmin(actor);
    vehicle = vehicle(vehicle);
    if (lot == null) {
      var lots = jdbc.queryForList("select id from parking_lots where code='MAIN'", UUID.class);
      if (lots.isEmpty()) throw Problem.missing();
      lot = lots.getFirst();
    }
    if (effective == null) effective = clock.instant();
    if (rate < 0 || rate > MAX_RATE || unit < 0
        || unit > 1440 || grace < 0 || grace > 1440 || cap < 0 || cap > MAX_RATE)
      throw Problem.bad("Biểu giá không hợp lệ");
    requireReason(reason);
    if (jdbc.queryForList("select id from parking_lots where id=?", UUID.class, lot).isEmpty())
      throw Problem.missing();
    UUID id = UUID.randomUUID();
    try {
      jdbc.update("""
          insert into parking_tariffs(id,lot_id,vehicle_type,effective_at,rate_vnd,unit_minutes,grace_minutes,cap_vnd)
          values (?,?,?,?,?,?,?,?)
          """, id, lot, vehicle, from(effective), rate, unit, grace, cap);
    } catch (DuplicateKeyException duplicate) {
      throw Problem.conflict("PARKING_TARIFF_ALREADY_EXISTS");
    }
    var tariff = new Tariff(id, lot, vehicle, effective, rate, unit, grace, cap);
    audit.record(actor.id(), "PARKING_TARIFF_CREATED", "PARKING_TARIFF", id, null, tariff, reason);
    return tariff;
  }

  @Transactional
  public Fee assess(Actor actor, UUID id, String vehicle) {
    requireAdmin(actor);
    vehicle = vehicle(vehicle);
    Session session = lock(id);
    var existing = findFee(id);
    if (!existing.isEmpty()) {
      Fee saved = existing.getFirst();
      if (!saved.vehicleType().equals(vehicle)) throw Problem.conflict("PARKING_FEE_ALREADY_ASSESSED");
      return saved;
    }
    if (!session.status().equals("CLOSED") || session.end() == null)
      throw Problem.conflict("PARKING_SESSION_NOT_CLOSED");
    var tariffs = jdbc.query("""
        select id,lot_id,vehicle_type,effective_at,rate_vnd,unit_minutes,grace_minutes,cap_vnd
        from parking_tariffs where lot_id=? and vehicle_type=? and effective_at<=?
        order by effective_at desc limit 1
        """, (r, i) -> new Tariff(r.getObject(1, UUID.class), r.getObject(2, UUID.class),
            r.getString(3), instant(r, 4), r.getLong(5), r.getInt(6), r.getInt(7), r.getLong(8)),
        session.lot(), vehicle, from(session.start()));
    if (tariffs.isEmpty()) throw Problem.conflict("PARKING_TARIFF_NOT_CONFIGURED");
    Tariff tariff = tariffs.getFirst();
    long charge = PricingRules.amount(session.start(), session.end(), tariff.rateVnd(),
        tariff.unitMinutes(), tariff.graceMinutes(), tariff.capVnd());
    jdbc.update("""
        insert into parking_fees(session_id,tariff_id,entry_at,exit_at,amount_vnd,assessed_at)
        values (?,?,?,?,?,?)
        """, id, tariff.id(), from(session.start()), from(session.end()), charge, from(clock.instant()));
    Fee fee = details(actor, id);
    audit.record(actor.id(), "PARKING_FEE_ASSESSED", "PARKING_SESSION", id, null, fee, null);
    return fee;
  }

  public Fee details(Actor actor, UUID id) {
    requireAdmin(actor);
    var results = findFee(id);
    if (results.isEmpty()) throw Problem.missing();
    return results.getFirst();
  }

  @Transactional
  public Fee recordCash(Actor actor, UUID id, String reason) {
    requireAdmin(actor);
    requireReason(reason);
    Session session = lock(id);
    Fee before = details(actor, id);
    if (before.receiptId() != null) {
      if ("CASH".equals(before.paymentMethod())) return before;
      throw Problem.conflict("PARKING_FEE_ALREADY_PAID_QR");
    }
    if (!session.status().equals("CLOSED") || !before.entryAt().equals(session.start())
        || !before.exitAt().equals(session.end())) throw Problem.conflict("PARKING_SESSION_CHANGED");
    if (before.amountVnd() == 0) throw Problem.conflict("PARKING_FEE_NOT_PAYABLE");
    jdbc.update(
        "update parking_fee_orders set status='EXPIRED', updated_at=? where session_id=? and status in ('CREATING','PENDING')",
        from(clock.instant()), id);
    UUID receipt = UUID.randomUUID();
    jdbc.update("insert into parking_cash_receipts values (?,?,?,?)",
        receipt, id, actor.id(), from(clock.instant()));
    Fee after = details(actor, id);
    audit.record(actor.id(), "PARKING_CASH_RECORDED", "PARKING_SESSION", id, before, after, reason);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.PAYMENT_COMPLETED, session.owner()));
    return after;
  }

  public Fee createQrPayment(Actor actor, UUID sessionId) {
    requireAdmin(actor);
    record Started(UUID orderId, long orderCode, long amountVnd, Instant expiresAt, boolean reuse, Fee existing) {}
    Started started = Objects.requireNonNull(tx.execute(status -> {
      lock(sessionId);
      Fee fee = details(actor, sessionId);
      if (fee.receiptId() != null) {
        return new Started(null, 0, fee.amountVnd(), null, true, fee);
      }
      if (fee.amountVnd() <= 0) throw Problem.conflict("PARKING_FEE_NOT_PAYABLE");
      if ("payos".equals(paymentMode) && fee.amountVnd() < MIN_PAYOS_AMOUNT) {
        throw Problem.conflict("PAYOS_MIN_AMOUNT");
      }
      Instant now = clock.instant();
      if ("PENDING".equals(fee.qrStatus())
          && fee.qrPayload() != null
          && fee.qrExpiresAt() != null
          && now.isBefore(fee.qrExpiresAt())) {
        return new Started(fee.qrOrderId(), 0, fee.amountVnd(), fee.qrExpiresAt(), true, fee);
      }
      jdbc.update(
          "update parking_fee_orders set status='EXPIRED', updated_at=? where session_id=? and status in ('CREATING','PENDING')",
          from(now), sessionId);
      UUID orderId = UUID.randomUUID();
      long orderCode = db.nextOrderCode();
      Instant expiresAt = now.plusSeconds(900);
      jdbc.update("""
          insert into parking_fee_orders(
            id,session_id,created_by,amount_vnd,currency,provider,provider_order_code,
            status,created_at,updated_at,expires_at
          ) values (?,?,?,?,'VND',?,?,'CREATING',?,?,?)
          """, orderId, sessionId, actor.id(), fee.amountVnd(), paymentMode, orderCode,
          from(now), from(now), from(expiresAt));
      return new Started(orderId, orderCode, fee.amountVnd(), expiresAt, false, null);
    }));
    if (started.reuse()) return started.existing();

    PaymentGateway.Link link;
    try {
      link = gateway.createLink(
          started.orderCode(),
          started.amountVnd(),
          "PHI GUI XE " + started.orderCode(),
          publicUrl + "/reports",
          started.expiresAt());
    } catch (Problem ex) {
      tx.executeWithoutResult(status ->
          jdbc.update(
              "update parking_fee_orders set status='FAILED', updated_at=? where id=? and status='CREATING'",
              from(clock.instant()), started.orderId()));
      throw ex;
    }

    return Objects.requireNonNull(tx.execute(status -> {
      Instant now = clock.instant();
      jdbc.update("""
          update parking_fee_orders
          set status='PENDING', provider_payment_id=?, qr_payload=?, checkout_url=?, updated_at=?
          where id=? and status='CREATING'
          """, link.paymentId(), link.qr(), link.url(), from(now), started.orderId());
      audit.record(
          actor.id(),
          "PARKING_FEE_QR_CREATED",
          "PARKING_SESSION",
          sessionId,
          null,
          Util.map("orderId", started.orderId(), "orderCode", started.orderCode(), "amountVnd", started.amountVnd()),
          null);
      return details(actor, sessionId);
    }));
  }

  public Fee reconcileQrPayment(Actor actor, UUID sessionId) {
    requireAdmin(actor);
    FeeOrderRow order = findLatestFeeOrder(sessionId);
    if (order == null) throw Problem.missing();
    if ("PAID".equals(order.status())) return details(actor, sessionId);
    if (!paymentMode.equals(order.provider())) throw Problem.conflict("PAYMENT_MODE_MISMATCH");

    PaymentGateway.QueryResult result = gateway.queryLink(order.orderCode(), "VND");
    for (PaymentGateway.VerifiedPayment vp : result.payments()) {
      applyFeePayment(vp);
    }
    tx.executeWithoutResult(status -> {
      if (result.payments().isEmpty()
          && ("CANCELLED".equalsIgnoreCase(result.status())
              || "EXPIRED".equalsIgnoreCase(result.status()))) {
        jdbc.update(
            "update parking_fee_orders set status='EXPIRED', updated_at=? where id=? and status in ('CREATING','PENDING')",
            from(clock.instant()), order.id());
      }
    });
    return details(actor, sessionId);
  }

  @Transactional
  public boolean applyFeePayment(PaymentGateway.VerifiedPayment p) {
    if (p.orderCode() == null) return false;
    var rows = jdbc.query("""
        select id,session_id,amount_vnd,provider,provider_order_code,status,provider_payment_id,expires_at
        from parking_fee_orders
        where provider=? and provider_order_code=?
        for update
        """, (r, i) -> new FeeOrderRow(
            r.getObject(1, UUID.class),
            r.getObject(2, UUID.class),
            r.getLong(3),
            r.getString(4),
            r.getLong(5),
            r.getString(6),
            r.getString(7),
            instant(r, 8)),
        p.provider(), p.orderCode());
    if (rows.isEmpty()) return false;
    FeeOrderRow order = rows.getFirst();
    if ("PAID".equals(order.status())) return true;

    Session session = lock(order.sessionId());
    boolean hasCash = Boolean.TRUE.equals(jdbc.queryForObject(
        "select exists(select 1 from parking_cash_receipts where session_id=?)",
        Boolean.class, order.sessionId()));
    boolean amountMatches = p.amount() != null
        && p.amount().compareTo(BigDecimal.valueOf(order.amountVnd())) == 0;
    boolean valid = p.success()
        && amountMatches
        && "VND".equals(p.currency())
        && !hasCash;

    Instant now = clock.instant();
    if (!valid) {
      jdbc.update(
          "update parking_fee_orders set status='REVIEW', updated_at=? where id=?",
          from(now), order.id());
      audit.record(
          null,
          "PARKING_FEE_QR_REVIEW",
          "PARKING_SESSION",
          order.sessionId(),
          Util.map("status", order.status()),
          Util.map("status", "REVIEW", "hasCash", hasCash, "amountMatches", amountMatches),
          "Thanh toán QR phí gửi xe cần đối chiếu");
      return true;
    }

    Instant paidAt = p.paidAt() != null ? p.paidAt() : now;
    jdbc.update("""
        update parking_fee_orders
        set status='PAID', paid_at=?, transaction_ref=?, provider_payment_id=coalesce(provider_payment_id, ?), updated_at=?
        where id=?
        """, from(paidAt), p.reference(), p.paymentId(), from(now), order.id());
    audit.record(
        null,
        "PARKING_FEE_QR_PAID",
        "PARKING_SESSION",
        order.sessionId(),
        Util.map("status", order.status()),
        Util.map("status", "PAID", "orderId", order.id(), "amountVnd", order.amountVnd(), "provider", order.provider()),
        null);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.PAYMENT_COMPLETED, session.owner()));
    return true;
  }

  public void expireFeeOrders() {
    tx.executeWithoutResult(status -> {
      Instant now = clock.instant();
      jdbc.update("""
          update parking_fee_orders
          set status='EXPIRED', updated_at=?
          where status in ('CREATING','PENDING') and expires_at<=?
          """, from(now), from(now));
    });
  }

  public void scheduledReconcileFeeOrders() {
    var openOrders = jdbc.query("""
        select id,session_id,amount_vnd,provider,provider_order_code,status,provider_payment_id,expires_at
        from parking_fee_orders
        where provider=? and status='PENDING'
        order by created_at asc
        limit 10
        """, (r, i) -> new FeeOrderRow(
            r.getObject(1, UUID.class),
            r.getObject(2, UUID.class),
            r.getLong(3),
            r.getString(4),
            r.getLong(5),
            r.getString(6),
            r.getString(7),
            instant(r, 8)),
        paymentMode);
    for (FeeOrderRow order : openOrders) {
      try {
        PaymentGateway.QueryResult result = gateway.queryLink(order.orderCode(), "VND");
        for (PaymentGateway.VerifiedPayment vp : result.payments()) {
          applyFeePayment(vp);
        }
        if (result.payments().isEmpty()
            && ("CANCELLED".equalsIgnoreCase(result.status())
                || "EXPIRED".equalsIgnoreCase(result.status()))) {
          tx.executeWithoutResult(status ->
              jdbc.update(
                  "update parking_fee_orders set status='EXPIRED', updated_at=? where id=? and status='PENDING'",
                  from(clock.instant()), order.id()));
        }
      } catch (RuntimeException ignored) {
        // Keep PENDING; next scheduled cycle retries reconciliation.
      }
    }
  }

  @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public Report report(Actor actor, LocalDate fromDay, LocalDate toDay) {
    requireAdmin(actor);
    if (fromDay == null || toDay == null || toDay.isBefore(fromDay)
        || java.time.temporal.ChronoUnit.DAYS.between(fromDay, toDay) > 92
        || fromDay.getYear() < 2000 || toDay.getYear() > 2200)
      throw Problem.bad("Khoảng báo cáo không hợp lệ (tối đa 93 ngày)");
    var fromTime = from(fromDay.atStartOfDay(REPORT_ZONE).toInstant());
    var toTime = from(toDay.plusDays(1).atStartOfDay(REPORT_ZONE).toInstant());
    List<Daily> days = jdbc.query("""
        with facts as (
          select entry_at t, 'entry' k, 0::numeric value from parking_sessions
            where entry_at>=? and entry_at<? and status<>'VOIDED'
          union all
          select exit_at, 'exit', extract(epoch from (exit_at-entry_at)) from parking_sessions
            where exit_at>=? and exit_at<? and status='CLOSED'
          union all
          select created_at, 'booking', 0::numeric from parking_bookings
            where created_at>=? and created_at<?
          union all
          select r.paid_at, 'cash', f.amount_vnd::numeric from parking_cash_receipts r
            join parking_fees f on f.session_id=r.session_id where r.paid_at>=? and r.paid_at<?
          union all
          select o.paid_at, 'cash', o.amount_vnd::numeric from parking_fee_orders o
            where o.status='PAID' and o.paid_at>=? and o.paid_at<?
        ), daily as (
          select (t at time zone 'Asia/Ho_Chi_Minh')::date d,
            count(*) filter(where k='entry') entries, count(*) filter(where k='exit') exits,
            count(*) filter(where k='booking') bookings, count(*) filter(where k='cash') cash_count,
            coalesce(sum(value) filter(where k='cash'),0) revenue,
            round(avg(value) filter(where k='exit'),2) stay_seconds
          from facts group by 1
        )
        select d::date, coalesce(entries,0),coalesce(exits,0),coalesce(bookings,0),
            coalesce(cash_count,0),coalesce(revenue,0),stay_seconds
        from generate_series(?::date::timestamp, ?::date::timestamp, interval '1 day') g(d)
        left join daily using(d) order by d
        """, (r, i) -> new Daily(r.getObject(1, LocalDate.class), r.getLong(2), r.getLong(3),
            r.getLong(4), r.getLong(5), r.getBigDecimal(6), r.getBigDecimal(7)),
        fromTime, toTime, fromTime, toTime, fromTime, toTime, fromTime, toTime, fromTime, toTime,
        fromDay, toDay);
    long active = jdbc.queryForObject("select count(*) from parking_sessions where status='OPEN'", Long.class);
    return new Report(REPORT_ZONE.getId(), days, active);
  }

  private Session lock(UUID id) {
    var rows = jdbc.query("""
        select lot_id,owner_id_snapshot,status,entry_at,exit_at from parking_sessions where id=? for update
        """, (r, i) -> new Session(r.getObject(1, UUID.class), r.getObject(2, UUID.class),
            r.getString(3), instant(r, 4), instant(r, 5)), id);
    if (rows.isEmpty()) throw Problem.missing();
    return rows.getFirst();
  }

  private FeeOrderRow findLatestFeeOrder(UUID sessionId) {
    var rows = jdbc.query("""
        select id,session_id,amount_vnd,provider,provider_order_code,status,provider_payment_id,expires_at
        from parking_fee_orders
        where session_id=?
        order by case when status='PAID' then 0 when status='PENDING' then 1 when status='CREATING' then 2 else 3 end,
                 created_at desc
        limit 1
        """, (r, i) -> new FeeOrderRow(
            r.getObject(1, UUID.class),
            r.getObject(2, UUID.class),
            r.getLong(3),
            r.getString(4),
            r.getLong(5),
            r.getString(6),
            r.getString(7),
            instant(r, 8)),
        sessionId);
    return rows.isEmpty() ? null : rows.getFirst();
  }

  private List<Fee> findFee(UUID id) {
    Instant now = clock.instant();
    return jdbc.query(FEE, (r, i) -> {
      UUID cashReceiptId = r.getObject(7, UUID.class);
      Instant cashPaidAt = instant(r, 8);
      UUID qrOrderId = r.getObject(9, UUID.class);
      String qrProvider = r.getString(10);
      String qrStatus = r.getString(11);
      String qrPayloadRaw = r.getString(12);
      String checkoutUrlRaw = r.getString(13);
      Instant qrExpiresAt = instant(r, 14);
      Instant qrPaidAt = instant(r, 15);

      UUID receiptId;
      Instant paidAt;
      String paymentMethod;
      if (cashReceiptId != null) {
        receiptId = cashReceiptId;
        paidAt = cashPaidAt;
        paymentMethod = "CASH";
      } else if ("PAID".equals(qrStatus) && qrOrderId != null) {
        receiptId = qrOrderId;
        paidAt = qrPaidAt;
        paymentMethod = qrProvider == null ? "PAYOS" : qrProvider.toUpperCase(Locale.ROOT);
      } else {
        receiptId = null;
        paidAt = null;
        paymentMethod = null;
      }

      boolean livePending = "PENDING".equals(qrStatus) && qrExpiresAt != null && now.isBefore(qrExpiresAt);
      return new Fee(
          r.getObject(1, UUID.class),
          r.getObject(2, UUID.class),
          r.getString(3),
          instant(r, 4),
          instant(r, 5),
          r.getLong(6),
          receiptId,
          paidAt,
          paymentMethod,
          qrOrderId,
          qrStatus,
          livePending ? qrPayloadRaw : null,
          livePending ? checkoutUrlRaw : null,
          qrExpiresAt);
    }, id);
  }

  private static Instant instant(ResultSet r, int column) throws SQLException {
    var value = r.getTimestamp(column);
    return value == null ? null : value.toInstant();
  }

  private static void requireAdmin(Actor actor) {
    if (!actor.admin()) throw new Problem(403, "FORBIDDEN", "Không có quyền quản lý phí gửi xe");
  }

  private static void requireReason(String reason) {
    if (reason == null || reason.isBlank() || reason.length() > 255) throw Problem.bad("Cần lý do hợp lệ");
  }

  private static String vehicle(String vehicle) {
    if (!"CAR".equals(vehicle) && !"MOTORCYCLE".equals(vehicle))
      throw Problem.bad("Loại phương tiện không hợp lệ");
    return vehicle;
  }
}
