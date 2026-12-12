package vn.parking.pricing;

import static java.sql.Timestamp.from;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.List;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.parking.audit.AuditService;
import vn.parking.auth.Actor;
import vn.parking.common.Problem;
import vn.parking.realtime.OperationsChange;

@Service
public class ParkingBilling {
  public record Tariff(UUID id, UUID lotId, String vehicleType, Instant effectiveAt,
                       long rateVnd, int unitMinutes, int graceMinutes, long capVnd) {}
  public record Fee(UUID sessionId, UUID tariffId, String vehicleType, Instant entryAt,
                    Instant exitAt, @JsonFormat(shape = JsonFormat.Shape.STRING) long amountVnd, UUID receiptId, Instant paidAt) {}
  public record Daily(LocalDate date, long entries, long exits, long bookings,
                      long cashPayments,
                      @JsonFormat(shape = JsonFormat.Shape.STRING) java.math.BigDecimal cashRevenueVnd,
                      java.math.BigDecimal averageStaySeconds) {}
  public record Report(String timezone, List<Daily> days, long activeSessionsNow) {}
  private record Session(UUID lot, UUID owner, String status, Instant start, Instant end) {}

  private static final ZoneId REPORT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
  private static final long MAX_RATE = 1_000_000_000_000L;
  private static final String FEE = """
      select f.session_id,f.tariff_id,t.vehicle_type,f.entry_at,f.exit_at,f.amount_vnd,r.id,r.paid_at
      from parking_fees f join parking_tariffs t on t.id=f.tariff_id
      left join parking_cash_receipts r on r.session_id=f.session_id
      where f.session_id=?
      """;

  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final AuditService audit;
  private final ApplicationEventPublisher events;

  ParkingBilling(JdbcTemplate jdbc, Clock clock, AuditService audit, ApplicationEventPublisher events) {
    this.jdbc = jdbc;
    this.clock = clock;
    this.audit = audit;
    this.events = events;
  }

  @Transactional
  public Tariff addTariff(Actor actor, UUID lot, String vehicle, Instant effective, long rate,
                          int unit, int grace, long cap, String reason) {
    requireAdmin(actor);
    vehicle = vehicle(vehicle);
    if (lot == null || effective == null || rate < 0 || rate > MAX_RATE || unit < 0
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
    if (before.receiptId() != null) return before;
    if (!session.status().equals("CLOSED") || !before.entryAt().equals(session.start())
        || !before.exitAt().equals(session.end())) throw Problem.conflict("PARKING_SESSION_CHANGED");
    if (before.amountVnd() == 0) throw Problem.conflict("PARKING_FEE_NOT_PAYABLE");
    UUID receipt = UUID.randomUUID();
    jdbc.update("insert into parking_cash_receipts values (?,?,?,?)",
        receipt, id, actor.id(), from(clock.instant()));
    Fee after = details(actor, id);
    audit.record(actor.id(), "PARKING_CASH_RECORDED", "PARKING_SESSION", id, before, after, reason);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.PAYMENT_COMPLETED, session.owner()));
    return after;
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
        fromTime, toTime, fromTime, toTime, fromTime, toTime, fromTime, toTime, fromDay, toDay);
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

  private List<Fee> findFee(UUID id) {
    return jdbc.query(FEE, (r, i) -> new Fee(r.getObject(1, UUID.class), r.getObject(2, UUID.class),
        r.getString(3), instant(r, 4), instant(r, 5), r.getLong(6), r.getObject(7, UUID.class),
        instant(r, 8)), id);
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
