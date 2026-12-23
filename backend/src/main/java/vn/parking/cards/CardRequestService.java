package vn.parking.cards;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.parking.audit.AuditService;
import vn.parking.auth.Actor;
import vn.parking.common.*;
import vn.parking.model.*;
import vn.parking.payments.PaymentGateway;
import vn.parking.realtime.OperationsChange;
import vn.parking.users.UserService;

@Service
public class CardRequestService {
  private static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
  private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};

  private final Store db;
  private final Clock clock;
  private final AuditService audit;
  private final UserService users;
  private final PaymentGateway gateway;
  private final ApplicationEventPublisher events;
  private final TransactionTemplate tx;
  private final String mode;

  public CardRequestService(
      Store db,
      Clock clock,
      AuditService audit,
      UserService users,
      PaymentGateway gateway,
      ApplicationEventPublisher events,
      PlatformTransactionManager tm,
      @Value("${parking.payment-mode}") String mode) {
    this.db = db;
    this.clock = clock;
    this.audit = audit;
    this.users = users;
    this.gateway = gateway;
    this.events = events;
    this.tx = new TransactionTemplate(Objects.requireNonNull(tm));
    this.mode = mode;
  }

  public record Creation(Map<String, Object> request, boolean fresh) {}

  public Map<String, Object> view(CardRequest r) {
    List<String> plates = parsePlates(r.licensePlatesJson);
    boolean activeQr = r.status.equals("PENDING") && clock.instant().isBefore(r.expiresAt);
    User requester = db.one(User.class, "where e.id=?1", r.userId).orElse(null);
    Card assignedCard =
        r.assignedCardId == null
            ? null
            : db.one(Card.class, "where e.id=?1", r.assignedCardId).orElse(null);
    String message =
        "FULFILLED".equals(r.status)
            ? "Thẻ RFID đã được cấp và kích hoạt."
            : "PAID".equals(r.status) ? "Yêu cầu cấp thẻ thành công. Cảm ơn quý khách!" : null;
    return Util.map(
        "id",
        r.id,
        "userId",
        r.userId,
        "username",
        requester == null ? null : requester.username,
        "userFullName",
        requester == null ? null : requester.fullName,
        "packageId",
        r.packageId,
        "packageCode",
        r.packageCodeSnapshot,
        "amountVnd",
        r.amountVnd,
        "currency",
        r.currency,
        "paymentMode",
        r.paymentMode,
        "providerOrderCode",
        r.providerOrderCode,
        "licensePlates",
        plates,
        "status",
        r.status,
        "qrPayload",
        activeQr ? r.qrPayload : null,
        "checkoutUrl",
        activeQr ? r.checkoutUrl : null,
        "expiresAt",
        r.expiresAt,
        "paidAt",
        r.paidAt,
        "assignedCardId",
        r.assignedCardId,
        "assignedCardUid",
        assignedCard == null ? null : assignedCard.uid,
        "fulfilledAt",
        r.fulfilledAt,
        "createdAt",
        r.createdAt,
        "message",
        message);
  }

  public Map<String, Object> list(Actor actor) {
    return tx.execute(
        s -> {
          List<CardRequest> rows =
              actor.admin()
                  ? db.list(CardRequest.class, "order by e.createdAt desc, e.id desc")
                  : db.list(
                      CardRequest.class,
                      "where e.userId=?1 order by e.createdAt desc, e.id desc",
                      actor.id());
          List<Map<String, Object>> items = rows.stream().map(this::view).toList();
          return Util.map("items", items, "totalElements", items.size());
        });
  }

  public Map<String, Object> get(UUID id, Actor actor) {
    return tx.execute(
        s -> {
          CardRequest r = db.get(CardRequest.class, id);
          actor.owner(r.userId);
          return view(r);
        });
  }

  public Creation create(List<String> rawPlates, UUID packageId, UUID key, Actor actor) {
    if (key == null) throw Problem.bad("Thiếu Idempotency-Key");
    record Started(CardRequest request, boolean fresh) {}
    Started started =
        Objects.requireNonNull(
            tx.execute(
                s -> {
                  db.advisory("card-request:" + actor.id() + ":" + key);
                  CardRequest existing =
                      db.one(
                              CardRequest.class,
                              "where e.userId=?1 and e.idempotencyKey=?2",
                              actor.id(),
                              key)
                          .orElse(null);
                  if (existing != null) {
                    return new Started(existing, false);
                  }
                  User user = db.lock(User.class, actor.id());
                  if (!user.status.equals("ACTIVE")) throw Problem.conflict("USER_DISABLED");

                  List<String> existingPlates =
                      user.licensePlates == null
                          ? List.of()
                          : user.licensePlates.stream().map(p -> p.plateNumber).toList();
                  List<String> providedPlates =
                      Util.licensePlates(rawPlates, existingPlates.isEmpty());
                  List<String> plates = providedPlates.isEmpty() ? existingPlates : providedPlates;

                  RenewalPackage pkg;
                  if (packageId != null) {
                    pkg = db.get(RenewalPackage.class, packageId);
                    if (!pkg.enabled) throw Problem.conflict("PACKAGE_DISABLED");
                  } else {
                    pkg =
                        db.list(RenewalPackage.class, "where e.enabled=true order by e.durationDays")
                            .stream()
                            .findFirst()
                            .orElseThrow(() -> Problem.conflict("PACKAGE_NOT_AVAILABLE"));
                  }

                  Instant now = clock.instant();
                  CardRequest r = new CardRequest();
                  r.userId = actor.id();
                  r.packageId = pkg.id;
                  r.packageCodeSnapshot = pkg.code;
                  r.amountVnd = pkg.priceVnd;
                  r.currency = "VND";
                  r.paymentMode = mode;
                  r.providerOrderCode = db.nextOrderCode();
                  r.licensePlatesJson = Util.json(plates);
                  r.status = "PENDING";
                  r.createdAt = now;
                  r.updatedAt = now;
                  r.expiresAt = now.plusSeconds(900);
                  r.idempotencyKey = key;
                  db.add(r);
                  audit.record(
                      actor.id(),
                      "CARD_REQUEST_CREATED",
                      "CARD_REQUEST",
                      r.id,
                      null,
                      view(r),
                      null);
                  return new Started(r, true);
                }));

    if (started.fresh) {
      PaymentGateway.Link link = gateway.create(asOrder(started.request));
      tx.executeWithoutResult(
          s -> {
            CardRequest r = db.lock(CardRequest.class, started.request.id);
            r.providerPaymentId = link.paymentId();
            r.qrPayload = link.qr();
            r.checkoutUrl = link.url();
          });
    }
    return new Creation(get(started.request.id, actor), started.fresh);
  }

  public Map<String, Object> reconcile(UUID id, Actor actor) {
    Map<String, Object> current = get(id, actor);
    if (!"PENDING".equals(current.get("status"))) return current;
    if ("mock".equals(current.get("paymentMode"))) return current;
    if (!mode.equals(current.get("paymentMode")))
      throw Problem.conflict("PAYMENT_MODE_MISMATCH");

    CardRequest snapshot = tx.execute(s -> db.get(CardRequest.class, id));
    if (snapshot == null) throw Problem.missing();
    PaymentGateway.QueryResult result = gateway.query(asOrder(snapshot));
    tx.executeWithoutResult(
        s -> {
          User user = db.lock(User.class, snapshot.userId);
          CardRequest r = db.lock(CardRequest.class, id);
          if (!"PENDING".equals(r.status)) return;
          if (result.link() != null) {
            if (result.link().paymentId() != null) r.providerPaymentId = result.link().paymentId();
            if (result.link().qr() != null) r.qrPayload = result.link().qr();
            if (result.link().url() != null) r.checkoutUrl = result.link().url();
          }
          boolean paid =
              "PAID".equalsIgnoreCase(result.status())
                  || result.payments().stream()
                      .anyMatch(
                          p ->
                              p.success()
                                  && p.amount() != null
                                  && p.amount().compareTo(r.amountVnd) == 0);
          if (paid) {
            completePaidRequest(user, r, actor.id(), "Xác nhận thanh toán PayOS thành công");
          } else if (Set.of("CANCELLED", "EXPIRED").contains(result.status())
              && !clock.instant().isBefore(r.expiresAt)) {
            r.status = "FAILED";
          }
        });
    return get(id, actor);
  }

  public Map<String, Object> pay(UUID id, String scenario, Actor actor) {
    Util.choice(scenario, "SUCCESS", "FAILURE");
    if (!"mock".equals(mode)) throw Problem.conflict("PAYMENT_MODE_MISMATCH");
    return tx.execute(
        s -> {
          CardRequest found = db.get(CardRequest.class, id);
          actor.owner(found.userId);
          User user = db.lock(User.class, found.userId);
          CardRequest r = db.lock(CardRequest.class, id);
          if (!r.status.equals("PENDING")) throw Problem.conflict("CARD_REQUEST_NOT_PENDING");
          if (!clock.instant().isBefore(r.expiresAt)) {
            r.status = "FAILED";
            throw Problem.conflict("CARD_REQUEST_EXPIRED");
          }
          var before = view(r);
          if ("FAILURE".equals(scenario)) {
            r.status = "FAILED";
            audit.record(
                actor.id(),
                "CARD_REQUEST_PAYMENT_FAILED",
                "CARD_REQUEST",
                r.id,
                before,
                view(r),
                "Thanh toán yêu cầu cấp thẻ thất bại");
            return view(r);
          }
          completePaidRequest(user, r, actor.id(), "Thanh toán yêu cầu cấp thẻ thành công");
          return view(r);
        });
  }

  @org.springframework.transaction.annotation.Transactional
  public boolean applyWebhookPayment(PaymentGateway.VerifiedPayment p) {
    if (p.orderCode() == null) return false;
    CardRequest found =
        db.one(
                CardRequest.class,
                "where e.paymentMode=?1 and e.providerOrderCode=?2",
                p.provider(),
                p.orderCode())
            .orElse(null);
    if (found == null) return false;
    User user = db.lock(User.class, found.userId);
    CardRequest r = db.lock(CardRequest.class, found.id);
    if ("PAID".equals(r.status) || "FULFILLED".equals(r.status)) return true;
    boolean valid =
        p.success()
            && p.amount() != null
            && p.amount().compareTo(r.amountVnd) == 0
            && "VND".equals(p.currency());
    if (!valid) {
      audit.record(
          null,
          "CARD_REQUEST_PAYMENT_REVIEW",
          "CARD_REQUEST",
          r.id,
          Util.map("status", r.status),
          Util.map("status", r.status, "amount", p.amount(), "success", p.success()),
          "Thông tin thanh toán yêu cầu cấp thẻ cần đối chiếu");
      return true;
    }
    if (r.providerPaymentId == null && p.paymentId() != null) {
      r.providerPaymentId = p.paymentId();
    }
    completePaidRequest(user, r, null, "Xác nhận thanh toán PayOS qua webhook");
    return true;
  }

  private void completePaidRequest(User user, CardRequest r, UUID actorId, String reason) {
    var before = view(r);
    Instant now = clock.instant();
    List<String> plates = Util.licensePlates(parsePlates(r.licensePlatesJson), true);
    users.addPlatesToLockedUser(user, plates);
    r.status = "PAID";
    r.paidAt = now;
    db.flush();
    audit.record(actorId, "CARD_REQUEST_PAID", "CARD_REQUEST", r.id, before, view(r), reason);

    Card existingCard =
        db.one(Card.class, "where e.ownerId=?1 and e.status='ENABLED'", user.id).orElse(null);
    if (existingCard != null) {
      Card card = db.lock(Card.class, existingCard.id);
      RenewalPackage pkg = db.get(RenewalPackage.class, r.packageId);
      Instant base = (card.expiresAt != null && card.expiresAt.isAfter(now)) ? card.expiresAt : now;
      card.expiresAt = base.plus(Duration.ofDays(pkg.durationDays));
      r.status = "FULFILLED";
      r.assignedCardId = card.id;
      r.fulfilledAt = now;
      db.flush();
      audit.record(
          actorId,
          "CARD_REQUEST_FULFILLED",
          "CARD_REQUEST",
          r.id,
          Util.map("status", "PAID"),
          Util.map(
              "status",
              "FULFILLED",
              "assignedCardId",
              card.id,
              "uid",
              card.uid,
              "expiresAt",
              card.expiresAt),
          "Tự động kích hoạt thẻ RFID đã gán sau khi thanh toán yêu cầu cấp thẻ");
      events.publishEvent(new OperationsChange(OperationsChange.Kind.CARD_ASSIGNED, r.userId));
    }

    events.publishEvent(new OperationsChange(OperationsChange.Kind.PAYMENT_COMPLETED, r.userId));
  }

  private static RenewalOrder asOrder(CardRequest r) {
    RenewalOrder o = new RenewalOrder();
    o.id = r.id;
    o.amountVnd = r.amountVnd;
    o.currency = r.currency;
    o.provider = r.paymentMode;
    o.providerOrderCode = r.providerOrderCode;
    o.expiresAt = r.expiresAt;
    return o;
  }

  private static List<String> parsePlates(String json) {
    try {
      return JSON.readValue(json, STRING_LIST);
    } catch (Exception e) {
      return List.of();
    }
  }
}
