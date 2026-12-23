package vn.parking;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.parking.auth.Actor;
import vn.parking.cards.CardService;
import vn.parking.common.*;
import vn.parking.devices.DeviceService;
import vn.parking.model.*;
import vn.parking.payments.*;
import vn.parking.users.UserService;

@SpringBootTest(
    properties = {
      "spring.profiles.active=dev",
      "parking.device-key=integration-device-key-123456789",
      "parking.admin-username=testadmin",
      "parking.admin-password=Integration-admin-12345"
    })
@AutoConfigureMockMvc
@org.springframework.context.annotation.Import(IntegrationTest.TestClockConfig.class)
class IntegrationTest {
  @org.springframework.boot.test.context.TestConfiguration
  static class TestClockConfig {
    @org.springframework.context.annotation.Bean
    @org.springframework.context.annotation.Primary
    MutableClock controlledClock() {
      return new MutableClock();
    }
  }

  static class MutableClock extends Clock {
    volatile Instant now = Instant.now();

    public ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    public Clock withZone(ZoneId zone) {
      return this;
    }

    public Instant instant() {
      return now;
    }
  }

  @Autowired MutableClock clock;

  @BeforeEach
  void resetClock() {
    clock.now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
  }

  static EmbeddedPostgres pg;

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry r) throws Exception {
    pg = EmbeddedPostgres.builder().setPort(0).start();
    r.add("spring.datasource.url", () -> pg.getJdbcUrl("postgres", "postgres"));
    r.add("spring.datasource.username", () -> "postgres");
    r.add("spring.datasource.password", () -> "");
  }

  @AfterAll
  static void close() throws Exception {
    if (pg != null) pg.close();
  }

  @Autowired MockMvc mvc;
  @org.springframework.test.context.bean.override.mockito.MockitoSpyBean
  vn.parking.realtime.ParkingRealtime realtime;
  @Autowired org.springframework.context.ApplicationEventPublisher events;

  @Test
  void realtimeListenerReceivesOnlyCommittedTransactions() {
    var rolledBack = new vn.parking.realtime.OperationsChange(
        vn.parking.realtime.OperationsChange.Kind.BOOKING_CREATED, UUID.randomUUID());
    new TransactionTemplate(tm).executeWithoutResult(tx -> {
      events.publishEvent(rolledBack);
      tx.setRollbackOnly();
    });
    org.mockito.Mockito.verify(realtime, org.mockito.Mockito.never()).committed(rolledBack);

    var committed = new vn.parking.realtime.OperationsChange(
        vn.parking.realtime.OperationsChange.Kind.BOOKING_CREATED, UUID.randomUUID());
    new TransactionTemplate(tm).executeWithoutResult(tx -> events.publishEvent(committed));
    org.mockito.Mockito.verify(realtime).committed(committed);
  }


  @Autowired vn.parking.pricing.ParkingBilling billing;

  @Test
  void cashFeeIsImmutableAndIncludedExactlyOnceInVietnamDayReport() throws Exception {
    clearParking();
    UUID owner = user();
    UUID card = card(owner);
    UUID lot = jdbc.queryForObject("select id from parking_lots where code='MAIN'", UUID.class);
    UUID session = UUID.randomUUID();
    Instant entry = Instant.parse("2027-02-02T15:50:00Z");
    Instant exit = Instant.parse("2027-02-02T17:01:00Z");
    clock.now = exit.plusSeconds(1);
    jdbc.update(
        "insert into parking_sessions (id,lot_id,card_id,owner_id_snapshot,status,entry_at,exit_at,closure_type)"
            + " values (?,?,?,?,'CLOSED',?,?,'SCAN')",
        session, lot, card, owner, java.sql.Timestamp.from(entry), java.sql.Timestamp.from(exit));
    var admin = admin();
    Actor customer = new Actor(owner, "cash-customer", "USER", "");
    assertThatThrownBy(() -> billing.assess(customer, session, "CAR")).isInstanceOf(Problem.class)
        .extracting(e -> ((Problem) e).status).isEqualTo(403);
    assertThatThrownBy(() -> billing.assess(admin, session, "CAR")).isInstanceOf(Problem.class)
        .extracting(e -> ((Problem) e).code).isEqualTo("PARKING_TARIFF_NOT_CONFIGURED");
    var policy = billing.addTariff(admin, lot, "CAR", entry.minusSeconds(1), 15000, 60, 10, 25000,
        "Integration test tariff");
    assertThat(billing.assess(admin, session, "CAR").amountVnd()).isEqualTo(25000);
    billing.addTariff(admin, lot, "CAR", entry, 5, 60, 0, 0, "New integration test tariff");
    assertThat(billing.assess(admin, session, "CAR").tariffId()).isEqualTo(policy.id());
    var receipts = parallel(4, () -> billing.recordCash(admin, session, "Received in integration test"));
    assertThat(receipts).extracting(x -> x.receiptId()).containsOnly(receipts.getFirst().receiptId());
    assertThat(receipts.getFirst().receiptId()).isNotNull();
    assertThatThrownBy(() -> parking.correct(session, "REOPEN", "Integration test", admin))
        .isInstanceOf(Problem.class).extracting(e -> ((Problem) e).code).isEqualTo("PARKING_FEE_ALREADY_ASSESSED");
    var days = billing.report(admin, LocalDate.parse("2027-02-02"), LocalDate.parse("2027-02-03")).days();
    assertThat(days.getFirst().entries()).isEqualTo(1);
    assertThat(days.getFirst().cashRevenueVnd()).isEqualByComparingTo("0");
    assertThat(days.getLast().exits()).isEqualTo(1);
    assertThat(days.getLast().cashPayments()).isEqualTo(1);
    assertThat(days.getLast().cashRevenueVnd()).isEqualByComparingTo("25000");
    assertThat(days.getLast().averageStaySeconds()).isEqualByComparingTo("4260");
  }


  @Autowired ObjectMapper json;
  @Autowired Store db;
  @Autowired UserService users;
  @Autowired CardService cards;
  @Autowired DeviceService devices;
  @Autowired PaymentService payments;
  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager tm;
  static final String KEY = "integration-device-key-123456789";

  Actor admin() {
    User u = db.one(User.class, "where e.role='ADMIN'").orElseThrow();
    return new Actor(u.id, u.username, u.role, Util.sha(u.passwordHash));
  }

  UUID user() {
    return (UUID)
        users
            .create(
                "u" + UUID.randomUUID().toString().replace("-", ""),
                "Integration-user-12345",
                "Người kiểm thử",
                null,
                admin().id())
            .get("id");
  }

  UUID card(UUID owner) {
    return (UUID)
        cards
            .create(UUID.randomUUID().toString().replace("-", "").substring(0, 8), owner, admin())
            .get("id");
  }

  void clearParking() {
    jdbc.update(
        "update parking_sessions set status='VOIDED',exit_at=null,closure_type='ADMIN' where"
            + " status='OPEN'");
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void guidanceSkipsDisabledAndExpiredTelemetry() {
    clearParking();
    jdbc.update("update parking_bookings set status='CANCELLED' where status in ('PENDING','CONFIRMED')");
    jdbc.update("update parking_slots set booking_enabled=true");
    heartbeat();
    assertThat(parking.occupancy().get("suggestedSlot")).isEqualTo("S1");
    jdbc.update("update parking_slots set booking_enabled=false where code='S1'");
    assertThat(parking.occupancy().get("suggestedSlot")).isEqualTo("S2");
    clock.now = clock.now.plusSeconds(60);
    assertThat(parking.occupancy().get("suggestedSlot")).isNull();
  }

  UUID heartbeat() {
    UUID boot = UUID.randomUUID();
    devices.heartbeat(
        "ESP32-01",
        KEY,
        "test",
        new DeviceService.Heartbeat(
            boot,
            1L,
            0L,
            "test",
            List.of(
                new DeviceService.Slot("S1", "FREE"),
                new DeviceService.Slot("S2", "FREE"),
                new DeviceService.Slot("S3", "FREE"))));
    return boot;
  }

  Map<?, ?> scan(UUID card, UUID boot, String gate, UUID event) {
    return (Map<?, ?>)
        devices.scan(
            "ESP32-01",
            KEY,
            "test",
            new DeviceService.Scan(event, boot, gate, db.get(Card.class, card).uid));
  }

  UUID order(UUID card) {
    return (UUID)
        payments
            .create(
                card,
                UUID.fromString("00000000-0000-0000-0000-000000000030"),
                UUID.randomUUID(),
                admin())
            .order()
            .get("id");
  }

  PaymentGateway.VerifiedPayment verified(UUID id, String ref) {
    var o = db.get(RenewalOrder.class, id);
    return new PaymentGateway.VerifiedPayment(
        "mock",
        o.providerOrderCode,
        "mock-" + o.providerOrderCode,
        ref,
        o.amountVnd,
        "VND",
        Instant.now(),
        true,
        Util.sha(ref));
  }

  @Test
  void AT36_38_39_40_registrationSecurity() throws Exception {
    String username = "reg" + UUID.randomUUID().toString().substring(0, 8);
    String body =
        Util.json(
            Util.map(
                "username",
                username.toUpperCase(),
                "password",
                "Registration-12345",
                "fullName",
                "Người mới",
                "phone",
                "0912345678"));
    mvc.perform(post("/api/v1/auth/register").contentType("application/json").content(body))
        .andExpect(status().isForbidden());
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(body))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.username").value(username))
        .andExpect(jsonPath("$.role").value("USER"))
        .andExpect(jsonPath("$.passwordHash").doesNotExist());
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(body))
        .andExpect(status().isConflict());
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(body.substring(0, body.length() - 1) + ",\"role\":\"ADMIN\"}"))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/me")).andExpect(status().isUnauthorized());
    User u = db.one(User.class, "where e.username=?1", username).orElseThrow();
    assertThat(u.passwordHash).startsWith("$2");
    assertThat(db.count(Card.class, "where e.ownerId=?1", u.id)).isZero();
  }

  @Test
  void AT37_concurrentRegistration() throws Exception {
    String username = "race" + UUID.randomUUID().toString().substring(0, 8);
    var results =
        parallel(
            10,
            () -> {
              try {
                users.create(username, "Concurrent-12345", "Test", "0912345678", null);
                return "OK";
              } catch (Problem p) {
                return p.code;
              }
            });
    assertThat(results.stream().filter("OK"::equals).count()).isEqualTo(1);
    assertThat(results).allMatch(s -> s.equals("OK") || s.equals("USERNAME_TAKEN"));
  }

  @Test
  void AT01_02_03_40_webOwnershipAndDisabledSession() throws Exception {
    UUID owner = user(), foreign = card(user());
    User u = db.get(User.class, owner);
    var response =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        Util.json(
                            Util.map(
                                "username", u.username, "password", "Integration-user-12345"))))
            .andExpect(status().isOk())
            .andReturn();
    var session = (MockHttpSession) response.getRequest().getSession(false);
    mvc.perform(get("/api/v1/cards/" + foreign).session(session)).andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/admin/users").session(session)).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/cards").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items").isEmpty());
    jdbc.update("update users set status='DISABLED' where id=?", owner);
    mvc.perform(get("/api/v1/me").session(session)).andExpect(status().isUnauthorized());
  }

  @Autowired vn.parking.booking.BookingService bookings;

  @Test
  @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(named = "PLATE_TEST_CONTROL", matches = ".+")
  void fullPlateFlow() throws Exception {
    var control = java.nio.file.Path.of(System.getenv("PLATE_TEST_CONTROL"));
    clearParking();
    UUID card = card(user()), boot = heartbeat(), event = UUID.randomUUID();
    jdbc.update("update cards set expires_at=? where id=?", java.sql.Timestamp.from(clock.instant().plusSeconds(86400)), card);
    java.nio.file.Files.writeString(control, "none");
    assertThat(scan(card, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("CAMERA_UNAVAILABLE");
    java.nio.file.Files.writeString(control, "Tgmt_0368");
    var in = scan(card, boot, "IN", event);
    assertThat(in.get("reason")).isEqualTo("ENTRY_ALLOWED");
    UUID session = (UUID) in.get("sessionId");
    assertThat(db.get(ParkingSession.class, session).entryPlate).isEqualTo("30F71578");
    java.nio.file.Files.writeString(control, "Tgmt_0392");
    assertThat(scan(card, boot, "IN", event).get("sessionId").toString()).isEqualTo(session.toString());
    UUID exit = UUID.randomUUID();
    var rejected = scan(card, boot, "OUT", exit);
    assertThat(rejected.get("reason")).isEqualTo("PLATE_MISMATCH");
    assertThat(rejected.get("command")).isEqualTo("NONE");
    assertThat(jdbc.queryForObject("select observed_plate from access_events where event_id=?", String.class, exit))
        .isEqualTo("30A92957");
    assertThat(db.get(ParkingSession.class, session).status).isEqualTo("OPEN");
    java.nio.file.Files.writeString(control, "Tgmt_0368");
    assertThat(scan(card, boot, "OUT", exit).get("decision")).isEqualTo("DENY");
    assertThat(scan(card, boot, "OUT", UUID.randomUUID()).get("reason")).isEqualTo("EXIT_ALLOWED");
    var closed = db.get(ParkingSession.class, session);
    assertThat(closed.status).isEqualTo("CLOSED");
    assertThat(closed.exitPlate).isEqualTo(closed.entryPlate);
    bookedRfidEntryIsLinkedOnlyAfterPassageAndCannotBeReplayedIntoAnotherSession();
    assertThat(jdbc.queryForObject("select count(*) from parking_sessions where booking_id is not null and entry_plate=exit_plate and entry_plate='30F71578'", Integer.class)).isPositive();
  }

  @Test
  void bookedRfidEntryIsLinkedOnlyAfterPassageAndCannotBeReplayedIntoAnotherSession() throws Exception {
    clearParking();
    UUID owner = user(), card = card(owner);
    UUID slot = jdbc.queryForObject("select id from parking_slots where code='S1'", UUID.class);
    Actor actor = new Actor(owner, "passage-owner", "USER", "");
    Instant start = clock.instant().plusSeconds(120);
    var reservation = bookings.create(actor, slot, "CAR", start, start.plusSeconds(1800), UUID.randomUUID());
    bookings.setState(actor, reservation.id(), true);
    clock.now = start.plusSeconds(1);
    UUID boot = heartbeat(), scan = UUID.randomUUID();
    jdbc.update("update cards set expires_at=? where id=?", java.sql.Timestamp.from(start.plusSeconds(86400)), card);
    String uid = db.get(Card.class, card).uid;
    String request = Util.json(Util.map("eventId", scan, "bootId", boot, "cardUid", uid));
    mvc.perform(post("/api/v1/device/booking-entry-intents")
            .header("X-Device-Id", "ESP32-01").header("X-Device-Key", "incorrect")
            .contentType("application/json").content(request))
        .andExpect(status().isUnauthorized());
    var intent = mvc.perform(post("/api/v1/device/booking-entry-intents")
            .header("X-Device-Id", "ESP32-01").header("X-Device-Key", KEY)
            .contentType("application/json").content(request))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("WAITING_FOR_PASSAGE"))
        .andReturn();
    String id = json.readTree(intent.getResponse().getContentAsString()).get("intentId").asText();
    assertThat(bookings.detail(actor, reservation.id()).status()).isEqualTo("CONFIRMED");
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1", card)).isZero();
    String passage = Util.json(Util.map("intentId", id, "bootId", boot));
    var ack = post("/api/v1/device/booking-entry-passages")
        .header("X-Device-Id", "ESP32-01").header("X-Device-Key", KEY)
        .contentType("application/json").content(passage);
    var result = mvc.perform(ack).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CHECKED_IN")).andReturn();
    String session = json.readTree(result.getResponse().getContentAsString()).get("sessionId").asText();
    mvc.perform(ack).andExpect(status().isOk()).andExpect(jsonPath("$.sessionId").value(session));
    assertThat(bookings.detail(actor, reservation.id()).status()).isEqualTo("CHECKED_IN");
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1 and e.status='OPEN'", card)).isEqualTo(1);
    assertThat(scan(card, boot, "OUT", UUID.randomUUID()).get("reason")).isEqualTo("EXIT_ALLOWED");
    assertThat(bookings.detail(actor, reservation.id()).status()).isEqualTo("COMPLETED");
  }

  @Test
  void expiredBookingEntryReleasesCapacityAndRejectsLateOrForeignBootPassage() throws Exception {
    clearParking();
    UUID owner = user(), card = card(owner);
    UUID slot = jdbc.queryForObject("select id from parking_slots where code='S2'", UUID.class);
    Actor actor = new Actor(owner, "passage-expiry", "USER", "");
    Instant start = clock.instant().plusSeconds(120);
    var reservation = bookings.create(actor, slot, "CAR", start, start.plusSeconds(1800), UUID.randomUUID());
    bookings.setState(actor, reservation.id(), true);
    clock.now = start.plusSeconds(1);
    UUID boot = heartbeat(), event = UUID.randomUUID();
    jdbc.update("update cards set expires_at=? where id=?", java.sql.Timestamp.from(start.plusSeconds(86400)), card);
    String uid = db.get(Card.class, card).uid;
    String request = Util.json(Util.map("eventId", event, "bootId", boot, "cardUid", uid));
    var prepared = post("/api/v1/device/booking-entry-intents")
        .header("X-Device-Id", "ESP32-01").header("X-Device-Key", KEY)
        .contentType("application/json").content(request);
    var response = mvc.perform(prepared).andExpect(status().isOk()).andReturn();
    String id = json.readTree(response.getResponse().getContentAsString()).get("intentId").asText();
    mvc.perform(prepared).andExpect(status().isOk()).andExpect(jsonPath("$.intentId").value(id));
    assertThat(((Number) parking.occupancy().get("admissionAvailable")).longValue()).isEqualTo(2);
    assertThat(scan(card, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("BOOKING_ENTRY_ALREADY_PENDING");
    assertThatThrownBy(() -> bookings.setState(actor, reservation.id(), false))
        .isInstanceOf(Problem.class).extracting(e -> ((Problem) e).code).isEqualTo("BOOKING_ENTRY_ALREADY_PENDING");
    mvc.perform(post("/api/v1/device/booking-entry-passages")
        .header("X-Device-Id", "ESP32-01").header("X-Device-Key", KEY)
        .contentType("application/json")
        .content(Util.json(Util.map("intentId", id, "bootId", UUID.randomUUID()))))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("DEVICE_BOOT_NOT_REGISTERED"));
    clock.now = start.plusSeconds(31);
    mvc.perform(prepared).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("EXPIRED"));
    mvc.perform(post("/api/v1/device/booking-entry-passages")
        .header("X-Device-Id", "ESP32-01").header("X-Device-Key", KEY)
        .contentType("application/json").content(Util.json(Util.map("intentId", id, "bootId", boot))))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("BOOKING_PASSAGE_EXPIRED"));
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1", card)).isZero();
    assertThat(bookings.setState(actor, reservation.id(), false).status()).isEqualTo("CANCELLED");
  }

  @Test
  void bookingSerializesSlotConflictsAndReleasesExpiredHolds() throws Exception {
    var owner = new Actor(user(), "booking-owner", "USER", "");
    var other = new Actor(user(), "booking-other", "USER", "");
    UUID slot = jdbc.queryForObject("select id from parking_slots where code='S1'", UUID.class);
    Instant start = clock.instant().plusSeconds(3600);
    Instant end = start.plusSeconds(3600);
    var contenders = new java.util.concurrent.atomic.AtomicInteger();
    var results = parallel(2, () -> {
      Actor actor = contenders.getAndIncrement() == 0 ? owner : other;
      try {
        UUID key = UUID.randomUUID();
        var created = bookings.create(actor, slot, "CAR", start, end, key);
        assertThat(bookings.create(actor, slot, "CAR", start, end, key).id()).isEqualTo(created.id());
        return created.id();
      } catch (Problem p) {
        assertThat(p.code).isEqualTo("BOOKING_WINDOW_TAKEN");
        return null;
      }
    });
    var id = results.stream().filter(Objects::nonNull).findFirst().orElseThrow();
    assertThat(results.stream().filter(Objects::nonNull).count()).isEqualTo(1);
    var record = bookings.detail(admin(), id);
    Actor winner = record.ownerId().equals(owner.id()) ? owner : other;
    Actor loser = winner == owner ? other : owner;
    assertThatThrownBy(() -> bookings.detail(loser, id)).isInstanceOf(Problem.class)
        .extracting(p -> ((Problem) p).status).isEqualTo(404);
    assertThat(bookings.setState(winner, id, true).status()).isEqualTo("CONFIRMED");
    assertThat(bookings.setState(winner, id, false).status()).isEqualTo("CANCELLED");
    var hold = bookings.create(loser, slot, "MOTORCYCLE", start, end, UUID.randomUUID());
    clock.now = hold.expiresAt();
    bookings.expire();
    assertThat(bookings.detail(loser, hold.id()).status()).isEqualTo("EXPIRED");
    assertThat(bookings.availability("MAIN", start, end)).anyMatch(s -> s.id().equals(slot) && s.available());
  }

  @Test
  void bookingRejectsDisabledSlotsAndUnauthenticatedClients() throws Exception {
    mvc.perform(get("/api/v1/bookings/me")).andExpect(status().isUnauthorized());
    UUID slot = jdbc.queryForObject("select id from parking_slots where code='S2'", UUID.class);
    Actor actor = new Actor(user(), "booking-maintenance", "USER", "");
    Instant start = clock.instant().plusSeconds(7200);
    jdbc.update("update parking_slots set booking_enabled=false where id=?", slot);
    try {
      assertThatThrownBy(() -> bookings.create(actor, slot, "CAR", start, start.plusSeconds(3600), UUID.randomUUID()))
          .isInstanceOf(Problem.class).extracting(p -> ((Problem) p).code).isEqualTo("BOOKING_SLOT_UNAVAILABLE");
    } finally {
      jdbc.update("update parking_slots set booking_enabled=true where id=?", slot);
    }
  }

  @Test
  void flywayUpgradesV1ThroughV3WithoutRewritingExistingRows() {
    var config = org.flywaydb.core.Flyway.configure()
        .dataSource(pg.getJdbcUrl("postgres", "postgres"), "postgres", "")
        .schemas("upgrade_v1");
    config.target("1").load().migrate();

    UUID owner = UUID.randomUUID(), card = UUID.randomUUID(), session = UUID.randomUUID();
    jdbc.update(
        "insert into upgrade_v1.users (id,username,password_hash,full_name,role,status)"
            + " values (?,?,'unused','Test','USER','ACTIVE')",
        owner, "upgrade_test_user");
    jdbc.update(
        "insert into upgrade_v1.cards (id,uid,owner_id,status) values (?,'AA112233',?,'ENABLED')",
        card, owner);
    jdbc.update(
        "insert into upgrade_v1.parking_sessions"
            + " (id,lot_id,card_id,owner_id_snapshot,status,entry_at,closure_type)"
            + " select ?,id,?,?,'CLOSED',now(),'SCAN' from upgrade_v1.parking_lots",
        session, card, owner);

    var upgraded = config.target("2").load();
    upgraded.migrate();
    upgraded.validate();

    assertThat(jdbc.queryForObject(
        "select count(*) from upgrade_v1.parking_sessions where id=? and exit_at is null",
        Integer.class, session)).isEqualTo(1);
    assertThatThrownBy(() -> jdbc.update(
        "update upgrade_v1.parking_sessions set updated_at=now() where id=?", session))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);

    var withBookings = config.target("3").load();
    withBookings.migrate();
    withBookings.validate();
    assertThat(jdbc.queryForObject(
        "select count(*) from upgrade_v1.parking_slots where booking_enabled",
        Integer.class)).isEqualTo(3);
    assertThat(jdbc.queryForObject(
        "select count(*) from upgrade_v1.parking_sessions where id=? and exit_at is null",
        Integer.class, session)).isEqualTo(1);

    var withBilling = config.target("4").load();
    withBilling.migrate();
    withBilling.validate();
    assertThat(jdbc.queryForObject("select count(*) from upgrade_v1.parking_fees", Integer.class))
        .isZero();
    assertThat(jdbc.queryForObject(
        "select count(*) from upgrade_v1.parking_sessions where id=? and exit_at is null",
        Integer.class, session)).isEqualTo(1);

    var withPassage = config.target("5").load();
    withPassage.migrate();
    withPassage.validate();
    assertThat(jdbc.queryForObject(
        "select count(*) from upgrade_v1.parking_sessions where id=? and booking_id is null and slot_id is null",
        Integer.class, session)).isEqualTo(1);
  }

  @Test
  void postgresRejectsIncompleteParkingSessionClosures() {
    UUID owner = user(), card = card(owner);
    UUID lot = jdbc.queryForObject("select id from parking_lots limit 1", UUID.class);
    String insert =
        "insert into parking_sessions (id,lot_id,card_id,owner_id_snapshot,status,entry_at,exit_at,closure_type)"
            + " values (?,?,?,?,?,now(),?,?)";
    assertThatThrownBy(() -> jdbc.update(insert, UUID.randomUUID(), lot, card, owner, "CLOSED", null, "SCAN"))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    assertThatThrownBy(() -> jdbc.update(insert, UUID.randomUUID(), lot, card, owner, "VOIDED", null, null))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    jdbc.update(
        "insert into parking_sessions (id,lot_id,card_id,owner_id_snapshot,status,entry_at,exit_at,closure_type)"
            + " values (?,?,?,?,'CLOSED',now(),now(),'SCAN')",
        UUID.randomUUID(), lot, card, owner);
  }

  @Test
  void concurrentDistinctExitScansCloseTheSessionOnlyOnce() throws Exception {
    clearParking();
    UUID card = card(user()), boot = heartbeat();
    jdbc.update("update cards set expires_at=now()+interval '30 day' where id=?", card);
    assertThat(scan(card, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("ENTRY_ALLOWED");

    var exits = parallel(6, () -> scan(card, boot, "OUT", UUID.randomUUID()).get("reason"));
    assertThat(exits.stream().filter("EXIT_ALLOWED"::equals).count()).isEqualTo(1);
    assertThat(exits.stream().filter("NO_ACTIVE_SESSION"::equals).count()).isEqualTo(5);
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1 and e.status='CLOSED'", card))
        .isEqualTo(1);
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1 and e.status='OPEN'", card))
        .isZero();
  }

  @Test
  void AT05_07_09_10_11_parkingIdempotencyAndExit() throws Exception {
    clearParking();
    UUID card = card(user()), boot = heartbeat();
    assertThat(scan(card, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("CARD_EXPIRED");
    jdbc.update("update cards set expires_at=now()+interval '30 day' where id=?", card);
    UUID event = UUID.randomUUID();
    var responses = parallel(10, () -> scan(card, boot, "IN", event));
    assertThat(responses).allMatch(r -> r.get("decision").equals("ALLOW"));
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1 and e.status='OPEN'", card))
        .isEqualTo(1);
    assertThat(scan(card, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("ALREADY_INSIDE");
    assertThatThrownBy(() -> scan(card, boot, "OUT", event)).isInstanceOf(Problem.class);
    jdbc.update(
        "update cards set status='BLOCKED',expires_at=now()-interval '1 day' where id=?", card);
    jdbc.update(
        "update users set status='DISABLED' where id=(select owner_id from cards where id=?)",
        card);
    assertThat(scan(card, boot, "OUT", UUID.randomUUID()).get("reason")).isEqualTo("EXIT_ALLOWED");
    assertThat(scan(card, boot, "OUT", UUID.randomUUID()).get("reason"))
        .isEqualTo("NO_ACTIVE_SESSION");
  }

  @Test
  void firmwareHttpContractPersistsEntryExitAndWebHistory() throws Exception {
    clearParking();
    UUID owner = user(), card = card(owner), boot = UUID.randomUUID();
    String uid = db.get(Card.class, card).uid;
    jdbc.update("update cards set expires_at=now()+interval '30 day' where id=?", card);
    var heartbeatBody =
        new DeviceService.Heartbeat(
            boot,
            0L,
            10L,
            "sps24-backend-1.0.0",
            List.of(
                new DeviceService.Slot("S1", "FREE"),
                new DeviceService.Slot("S2", "FREE"),
                new DeviceService.Slot("S3", "FREE")));
    mvc.perform(
            post("/api/v1/device/heartbeats")
                .header("X-Device-Id", "ESP32-01")
                .header("X-Device-Key", KEY)
                .contentType("application/json")
                .content(Util.json(heartbeatBody)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accepted").value(true));
    UUID entryId = UUID.randomUUID();
    String entryBody = Util.json(new DeviceService.Scan(entryId, boot, "IN", uid));
    var entered =
        mvc.perform(
                post("/api/v1/device/access-events")
                    .header("X-Device-Id", "ESP32-01")
                    .header("X-Device-Key", KEY)
                    .contentType("application/json")
                    .content(entryBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.decision").value("ALLOW"))
            .andExpect(jsonPath("$.command").value("OPEN"))
            .andExpect(jsonPath("$.openDurationMs").value(3000))
            .andExpect(jsonPath("$.eventId").value(entryId.toString()))
            .andReturn()
            .getResponse()
            .getContentAsString();
    var entryJson = json.readTree(entered);
    assertThat(
            Duration.between(
                Instant.parse(entryJson.get("serverTime").asText()),
                Instant.parse(entryJson.get("validUntil").asText())))
        .isEqualTo(Duration.ofSeconds(3));
    UUID sessionId = UUID.fromString(entryJson.get("sessionId").asText());
    clock.now = clock.now.plusSeconds(4);
    // A retry returns the original expiry and creates neither a new log nor a session.
    mvc.perform(
            post("/api/v1/device/access-events")
                .header("X-Device-Id", "ESP32-01")
                .header("X-Device-Key", KEY)
                .contentType("application/json")
                .content(entryBody))
        .andExpect(status().isOk())
        .andExpect(content().json(entered));
    mvc.perform(
            post("/api/v1/device/access-events")
                .header("X-Device-Id", "ESP32-01")
                .header("X-Device-Key", KEY)
                .contentType("application/json")
                .content(Util.json(new DeviceService.Scan(UUID.randomUUID(), boot, "OUT", uid))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.reason").value("EXIT_ALLOWED"))
        .andExpect(jsonPath("$.sessionId").value(sessionId.toString()));
    mvc.perform(
            post("/api/v1/device/access-events")
                .header("X-Device-Id", "ESP32-01")
                .header("X-Device-Key", KEY)
                .contentType("application/json")
                .content(Util.json(new DeviceService.Scan(UUID.randomUUID(), boot, "OUT", uid))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.decision").value("DENY"))
        .andExpect(jsonPath("$.reason").value("NO_ACTIVE_SESSION"));
    assertThat(db.count(ParkingSession.class, "where e.cardId=?1", card)).isEqualTo(1);
    assertThat(db.get(ParkingSession.class, sessionId).status).isEqualTo("CLOSED");
    assertThat(db.count(AccessEvent.class, "where e.cardId=?1", card)).isEqualTo(3);
    User user = db.get(User.class, owner);
    var login =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        Util.json(
                            Util.map(
                                "username", user.username, "password", "Integration-user-12345"))))
            .andExpect(status().isOk())
            .andReturn();
    var session = (MockHttpSession) login.getRequest().getSession(false);
    mvc.perform(get("/api/v1/parking/sessions").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].id").value(sessionId.toString()))
        .andExpect(jsonPath("$.items[0].status").value("CLOSED"))
        .andExpect(jsonPath("$.items[0].entryAt").isNotEmpty())
        .andExpect(jsonPath("$.items[0].exitAt").isNotEmpty());
  }

  @Test
  void AT12_lastSpaceRace() throws Exception {
    clearParking();
    UUID boot = heartbeat();
    List<UUID> ids = new ArrayList<>();
    for (int i = 0; i < 4; i++) {
      UUID id = card(user());
      jdbc.update("update cards set expires_at=now()+interval '30 day' where id=?", id);
      ids.add(id);
    }
    scan(ids.get(0), boot, "IN", UUID.randomUUID());
    scan(ids.get(1), boot, "IN", UUID.randomUUID());
    try (var pool = Executors.newFixedThreadPool(2)) {
      var f1 = pool.submit(() -> scan(ids.get(2), boot, "IN", UUID.randomUUID()));
      var f2 = pool.submit(() -> scan(ids.get(3), boot, "IN", UUID.randomUUID()));
      assertThat(List.of(f1.get().get("decision"), f2.get().get("decision")))
          .containsExactlyInAnyOrder("ALLOW", "DENY");
    }
    assertThat(db.count(ParkingSession.class, "where e.status='OPEN'")).isEqualTo(3);
  }

  @Test
  void AT15_oldHeartbeatDoesNotRefresh() {
    UUID old = heartbeat(), current = heartbeat();
    Object result =
        devices.heartbeat(
            "ESP32-01",
            KEY,
            "test",
            new DeviceService.Heartbeat(
                old,
                999L,
                0L,
                "old",
                List.of(
                    new DeviceService.Slot("S1", "FREE"),
                    new DeviceService.Slot("S2", "FREE"),
                    new DeviceService.Slot("S3", "FREE"))));
    assertThat(((Map<?, ?>) result).get("accepted")).isEqualTo(false);
    assertThat(db.one(Device.class, "where e.code='ESP32-01'").orElseThrow().currentBootId)
        .isEqualTo(current);
  }

  @Test
  void AT18_19_21_42_43_paymentRaceHistory() throws Exception {
    clearParking();
    UUID card = card(user()), id = order(card);
    var p = verified(id, "ref-" + UUID.randomUUID());
    parallel(
        10,
        () -> {
          payments.apply(p, false, null, null);
          return true;
        });
    assertThat(db.count(CardRenewal.class, "where e.orderId=?1", id)).isEqualTo(1);
    CardRenewal first = db.one(CardRenewal.class, "where e.orderId=?1", id).orElseThrow();
    assertThat(first.oldExpiresAt).isNull();
    Instant original = first.newExpiresAt;
    UUID second = order(card);
    payments.apply(verified(second, "ref-" + UUID.randomUUID()), false, null, null);
    assertThat(db.get(Card.class, card).expiresAt).isEqualTo(original.plusSeconds(30 * 86400L));
    assertThat(payments.get(id, admin()).get("newExpiresAt")).isEqualTo(original);
    payments.apply(p, false, null, null);
    assertThat(db.get(Card.class, card).expiresAt).isEqualTo(original.plusSeconds(30 * 86400L));
  }

  @Test
  void AT22_24_25_28_35_paymentExceptions() {
    clearParking();
    UUID card = card(user()), id = order(card);
    var p = verified(id, "late-" + UUID.randomUUID());
    var o = db.get(RenewalOrder.class, id);
    jdbc.update("update renewal_orders set status='EXPIRED' where id=?", id);
    UUID next = order(card);
    var late =
        new PaymentGateway.VerifiedPayment(
            p.provider(),
            p.orderCode(),
            p.paymentId(),
            p.reference(),
            p.amount(),
            p.currency(),
            o.expiresAt.plusSeconds(2),
            true,
            p.deliveryHash());
    payments.apply(late, false, null, null);
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("REVIEW");
    assertThat(db.get(RenewalOrder.class, next).status).isEqualTo("PENDING");
    assertThat(db.count(CardRenewal.class, "where e.orderId=?1", id)).isZero();
    jdbc.update("update cards set status='BLOCKED' where id=?", card);
    payments.apply(verified(next, "blocked-" + UUID.randomUUID()), false, null, null);
    assertThat(db.get(Card.class, card).status).isEqualTo("BLOCKED");
    assertThat(db.get(RenewalOrder.class, next).status).isEqualTo("PAID");
  }

  @Test
  void AT30_transactionRollback() {
    clearParking();
    UUID c = card(user()), id = order(c);
    var tx = new TransactionTemplate(tm);
    assertThatThrownBy(
            () ->
                tx.executeWithoutResult(
                    s -> {
                      payments.apply(
                          verified(id, "rollback-" + UUID.randomUUID()), false, null, null);
                      throw new IllegalStateException("rollback");
                    }))
        .isInstanceOf(IllegalStateException.class);
    assertThat(db.count(CardRenewal.class, "where e.orderId=?1", id)).isZero();
    assertThat(db.get(Card.class, c).expiresAt).isNull();
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("PENDING");
  }

  @Test
  void AT04_uidNormalizationAndUniqueness() {
    clearParking();
    String raw = "00:" + UUID.randomUUID().toString().replace("-", "").substring(0, 6);
    UUID id = (UUID) cards.create(raw, user(), admin()).get("id");
    assertThat(db.get(Card.class, id).uid).startsWith("00").hasSize(8);
    UUID another = user();
    assertThatThrownBy(() -> cards.create(raw.toLowerCase(), another, admin()))
        .isInstanceOf(Problem.class)
        .hasMessageContaining("UID_TAKEN");
  }

  @Test
  void AT05_boundaryExpiry() {
    clearParking();
    UUID c = card(user()), boot = heartbeat();
    jdbc.update(
        "update cards set expires_at=? where id=?", java.sql.Timestamp.from(clock.instant()), c);
    assertThat(scan(c, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("CARD_EXPIRED");
  }

  @Test
  void AT13_14_unknownStaleAndExitPriority() {
    clearParking();
    UUID c = card(user()), boot = heartbeat();
    jdbc.update(
        "update cards set expires_at=? where id=?",
        java.sql.Timestamp.from(clock.instant().plusSeconds(86400)),
        c);
    assertThat(scan(c, boot, "IN", UUID.randomUUID()).get("decision")).isEqualTo("ALLOW");
    clock.now = clock.now.plusSeconds(16);
    assertThat(((Map<?, ?>) devices.summary(false)).get("status")).isEqualTo("OFFLINE");
    assertThat(scan(c, boot, "OUT", UUID.randomUUID()).get("decision")).isEqualTo("ALLOW");
    assertThat(scan(c, boot, "IN", UUID.randomUUID()).get("reason")).isEqualTo("OCCUPANCY_UNKNOWN");
    var p = parking.occupancy();
    assertThat(p.get("unknownCount")).isEqualTo(3);
    assertThat(p.get("freeCount")).isEqualTo(0);
  }

  @Autowired vn.parking.parking.ParkingService parking;

  @Test
  void AT17_32_correctionsAreAuditedAndDoNotChangeEvents() {
    clearParking();
    UUID c = card(user()), boot = heartbeat();
    jdbc.update("update cards set expires_at=now()+interval '1 day' where id=?", c);
    Map<?, ?> event = scan(c, boot, "IN", UUID.randomUUID());
    UUID session = (UUID) event.get("sessionId");
    assertThatThrownBy(() -> parking.correct(session, "VOID_ENTRY", "short", admin()))
        .isInstanceOf(Problem.class);
    parking.correct(session, "VOID_ENTRY", "Xe chưa thực sự qua cổng", admin());
    assertThat(db.get(ParkingSession.class, session).status).isEqualTo("VOIDED");
    assertThat(db.count(AccessEvent.class, "where e.sessionId=?1 and e.decision='ALLOW'", session))
        .isEqualTo(1);
    assertThat(db.count(AuditLog.class, "where e.entityId=?1", session)).isEqualTo(1);
    assertThatThrownBy(() -> parking.correct(session, "REOPEN", "Thử mở lại phiên đã hủy", admin()))
        .isInstanceOf(Problem.class);
  }

  @Test
  void AT18_creationIdempotencyAndConflict() throws Exception {
    clearParking();
    UUID c = card(user()),
        key = UUID.randomUUID(),
        pack = UUID.fromString("00000000-0000-0000-0000-000000000030");
    Actor a = admin();
    var results = parallel(10, () -> payments.create(c, pack, key, a));
    assertThat(results.stream().map(r -> r.order().get("id")).distinct().count()).isEqualTo(1);
    assertThat(db.count(RenewalOrder.class, "where e.cardId=?1", c)).isEqualTo(1);
    assertThatThrownBy(
            () ->
                payments.create(c, UUID.fromString("00000000-0000-0000-0000-000000000090"), key, a))
        .isInstanceOf(Problem.class)
        .hasMessageContaining("IDEMPOTENCY_CONFLICT");
  }

  @Test
  void AT20_expiredCardRenewalStartsAtApply() {
    clearParking();
    UUID c = card(user());
    jdbc.update(
        "update cards set expires_at=? where id=?",
        java.sql.Timestamp.from(clock.instant().minusSeconds(86400)),
        c);
    UUID id = order(c);
    payments.apply(verified(id, "expired-" + UUID.randomUUID()), false, null, null);
    CardRenewal r = db.one(CardRenewal.class, "where e.orderId=?1", id).orElseThrow();
    assertThat(r.newExpiresAt).isEqualTo(r.appliedAt.plusSeconds(30 * 86400L));
  }

  @Test
  void AT22_amountMismatchAndExcessPaymentDoNotRenew() {
    clearParking();
    UUID c = card(user()), id = order(c);
    var p = verified(id, "amount-" + UUID.randomUUID());
    var wrong =
        new PaymentGateway.VerifiedPayment(
            p.provider(),
            p.orderCode(),
            p.paymentId(),
            p.reference(),
            BigDecimal.ONE,
            p.currency(),
            p.paidAt(),
            true,
            p.deliveryHash());
    payments.apply(wrong, false, null, null);
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("REVIEW");
    assertThat(db.get(Card.class, c).expiresAt).isNull();
    payments.apply(p, false, null, null);
    Instant expires = db.get(Card.class, c).expiresAt;
    payments.apply(verified(id, "extra-" + UUID.randomUUID()), false, null, null);
    assertThat(db.get(Card.class, c).expiresAt).isEqualTo(expires);
    assertThat(
            db.count(
                PaymentReceipt.class,
                "where e.orderId=?1 and e.processingStatus='EXCESS_PAYMENT_REVIEW'",
                id))
        .isEqualTo(1);
  }

  @Test
  void AT24_timelyPaymentArrivingAfterExpiry() {
    clearParking();
    UUID c = card(user()), id = order(c);
    var p = verified(id, "delayed-" + UUID.randomUUID());
    clock.now = clock.now.plusSeconds(1000);
    payments.expire();
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("EXPIRED");
    payments.apply(p, false, null, null);
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("PAID");
    assertThat(db.get(Card.class, c).expiresAt).isEqualTo(clock.instant().plusSeconds(30 * 86400L));
  }

  @Test
  void AT25_27_latePaymentRequiresAdminReconcile() {
    clearParking();
    UUID owner = user(), c = card(owner), id = order(c);
    payments.simulate(id, "LATE", admin());
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("REVIEW");
    User u = db.get(User.class, owner);
    Actor actor = new Actor(owner, u.username, "USER", Util.sha(u.passwordHash));
    assertThatThrownBy(() -> payments.reconcile(id, true, "Người dùng tự nhận khoản muộn", actor))
        .isInstanceOf(Problem.class);
    payments.reconcile(id, true, "Đã tra soát khoản trả muộn mô phỏng", admin());
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("PAID");
  }

  @Test
  void AT26_lateQrResponseDoesNotOverwritePayment() {
    clearParking();
    UUID c = card(user()), id = order(c);
    jdbc.update(
        "update renewal_orders set status='CREATING',qr_payload=null,provider_payment_id=null where"
            + " id=?",
        id);
    var p = verified(id, "early-webhook-" + UUID.randomUUID());
    payments.apply(p, false, null, null);
    payments.saveLink(id, new PaymentGateway.Link(p.paymentId(), "LATE_QR", null));
    assertThat(db.get(RenewalOrder.class, id).status).isEqualTo("PAID");
    assertThat(payments.get(id, admin()).get("qrPayload")).isNull();
  }

  @Test
  void AT29_twoOrdersSameCardDoNotLoseDuration() throws Exception {
    clearParking();
    UUID c = card(user()), first = order(c);
    jdbc.update("update renewal_orders set status='EXPIRED' where id=?", first);
    UUID second = order(c);
    var p1 = verified(first, "parallel1-" + UUID.randomUUID());
    var p2 = verified(second, "parallel2-" + UUID.randomUUID());
    try (var pool = Executors.newFixedThreadPool(2)) {
      var a = pool.submit(() -> payments.apply(p1, false, null, null));
      var b = pool.submit(() -> payments.apply(p2, false, null, null));
      a.get(10, TimeUnit.SECONDS);
      b.get(10, TimeUnit.SECONDS);
    }
    assertThat(db.get(Card.class, c).expiresAt).isEqualTo(clock.instant().plusSeconds(60 * 86400L));
  }

  @Test
  void AT31_wrongDeviceKeyCannotMutate() throws Exception {
    long count = db.count(AccessEvent.class, "");
    mvc.perform(
            post("/api/v1/device/access-events")
                .header("X-Device-Id", "ESP32-01")
                .header("X-Device-Key", "bad-key")
                .contentType("application/json")
                .content(
                    Util.json(
                        new DeviceService.Scan(
                            UUID.randomUUID(), UUID.randomUUID(), "IN", "00112233"))))
        .andExpect(status().isUnauthorized());
    assertThat(db.count(AccessEvent.class, "")).isEqualTo(count);
  }

  @Test
  void AT39_invalidRequestsAreRateLimited() throws Exception {
    for (int i = 0; i < 5; i++)
      mvc.perform(
              post("/api/v1/auth/register")
                  .with(
                      r -> {
                        r.setRemoteAddr("198.51.100.50");
                        return r;
                      })
                  .with(csrf())
                  .contentType("application/json")
                  .content("{\"unexpected\":true}"))
          .andExpect(status().isBadRequest());
    mvc.perform(
            post("/api/v1/auth/register")
                .with(
                    r -> {
                      r.setRemoteAddr("198.51.100.50");
                      return r;
                    })
                .with(csrf())
                .contentType("application/json")
                .content("{}"))
        .andExpect(status().isTooManyRequests())
        .andExpect(header().exists("Retry-After"));
  }

  @Test
  void AT44_authenticatedCannotRegisterAndPasswordsAreNotEchoed() throws Exception {
    var result =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        "{\"username\":\"testadmin\",\"password\":\"Integration-admin-12345\"}"))
            .andExpect(status().isOk())
            .andReturn();
    var session = (MockHttpSession) result.getRequest().getSession(false);
    mvc.perform(
            post("/api/v1/auth/register")
                .session(session)
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"username\":\"another\",\"password\":\"TooShort\",\"fullName\":\"Another\"}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ALREADY_AUTHENTICATED"));
    mvc.perform(
            post("/api/v1/auth/register")
                .with(
                    r -> {
                      r.setRemoteAddr("198.51.100.51");
                      return r;
                    })
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"username\":\"another\",\"password\":\"TooShort\",\"fullName\":\"Another\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(
            content()
                .string(
                    org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("TooShort"))));
  }

  @Test
  void AT45_packageChangesDoNotAlterSnapshot() {
    clearParking();
    UUID c = card(user()), id = order(c);
    UUID pack = db.get(RenewalOrder.class, id).packageId;
    try {
      jdbc.update(
          "update renewal_packages set duration_days=3,price_vnd=1,enabled=false where id=?", pack);
      payments.apply(verified(id, "snapshot-" + UUID.randomUUID()), false, null, null);
      assertThat(db.get(Card.class, c).expiresAt)
          .isEqualTo(clock.instant().plusSeconds(30 * 86400L));
      assertThat(db.get(RenewalOrder.class, id).amountVnd).isEqualByComparingTo("30000");
    } finally {
      jdbc.update(
          "update renewal_packages set duration_days=30,price_vnd=30000,enabled=true where id=?",
          pack);
    }
  }

  @Autowired QueryService queries;

  @Test
  void AT42_appliedFilterUsesRenewalHistory() {
    clearParking();
    UUID c = card(user()), id = order(c);
    payments.apply(verified(id, "history-query-" + UUID.randomUUID()), false, null, null);
    var page =
        (Map<?, ?>)
            queries.list(
                "orders",
                Map.of(
                    "cardId",
                    c.toString(),
                    "applied",
                    "true",
                    "from",
                    clock.instant().minusSeconds(1).toString(),
                    "to",
                    clock.instant().plusSeconds(1).toString()),
                admin());
    assertThat((Long) page.get("totalElements")).isEqualTo(1L);
    var row = (Map<?, ?>) ((List<?>) page.get("items")).getFirst();
    assertThat(row.get("id")).isEqualTo(id);
    assertThat(row.get("oldExpiresAt")).isNull();
    assertThat(row.get("renewalAppliedAt")).isEqualTo(clock.instant());
  }

  @Test
  void loginFailuresAreLimitedAndPasswordChangeRevokesSessions() throws Exception {
    String body = "{\"username\":\"missing-user\",\"password\":\"Wrong-password-12345\"}";
    for (int i = 0; i < 10; i++)
      mvc.perform(
              post("/api/v1/auth/login")
                  .with(
                      r -> {
                        r.setRemoteAddr("198.51.100.70");
                        return r;
                      })
                  .with(csrf())
                  .contentType("application/json")
                  .content(body))
          .andExpect(status().isUnauthorized());
    mvc.perform(
            post("/api/v1/auth/login")
                .with(
                    r -> {
                      r.setRemoteAddr("198.51.100.70");
                      return r;
                    })
                .with(csrf())
                .contentType("application/json")
                .content(body))
        .andExpect(status().isTooManyRequests());
    UUID id = user();
    User u = db.get(User.class, id);
    List<MockHttpSession> sessions = new ArrayList<>();
    for (int i = 0; i < 2; i++) {
      var r =
          mvc.perform(
                  post("/api/v1/auth/login")
                      .with(csrf())
                      .contentType("application/json")
                      .content(
                          Util.json(
                              Util.map(
                                  "username", u.username, "password", "Integration-user-12345"))))
              .andExpect(status().isOk())
              .andReturn();
      sessions.add((MockHttpSession) r.getRequest().getSession(false));
    }
    mvc.perform(
            put("/api/v1/me/password")
                .session(sessions.getFirst())
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"currentPassword\":\"Integration-user-12345\",\"newPassword\":\"Updated-password-12345\"}"))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/me").session(sessions.getLast())).andExpect(status().isUnauthorized());
  }

  @Test
  void registrationRequiresPhoneNumber() throws Exception {
    String username = "nophone" + UUID.randomUUID().toString().substring(0, 8);
    String missingPhone =
        Util.json(
            Util.map(
                "username", username, "password", "Registration-12345", "fullName", "Thiếu SĐT"));
    mvc.perform(
            post("/api/v1/auth/register")
                .with(r -> {
                  r.setRemoteAddr("198.51.100.81");
                  return r;
                })
                .with(csrf())
                .contentType("application/json")
                .content(missingPhone))
        .andExpect(status().isBadRequest());

    String blankPhone =
        Util.json(
            Util.map(
                "username",
                username,
                "password",
                "Registration-12345",
                "fullName",
                "Thiếu SĐT",
                "phone",
                "   "));
    mvc.perform(
            post("/api/v1/auth/register")
                .with(r -> {
                  r.setRemoteAddr("198.51.100.82");
                  return r;
                })
                .with(csrf())
                .contentType("application/json")
                .content(blankPhone))
        .andExpect(status().isBadRequest());

    String validBody =
        Util.json(
            Util.map(
                "username",
                username,
                "password",
                "Registration-12345",
                "fullName",
                "Đủ SĐT",
                "phone",
                "0988777666"));
    mvc.perform(
            post("/api/v1/auth/register")
                .with(r -> {
                  r.setRemoteAddr("198.51.100.83");
                  return r;
                })
                .with(csrf())
                .contentType("application/json")
                .content(validBody))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.phone").value("0988777666"))
        .andExpect(jsonPath("$.licensePlates").isArray());
  }

  @Test
  void multiLicensePlatesSearchAndCardRequestPaymentFlow() throws Exception {
    // Login as admin and create two users
    var adminLogin =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        "{\"username\":\"testadmin\",\"password\":\"Integration-admin-12345\"}"))
            .andExpect(status().isOk())
            .andReturn();
    var adminSession = (MockHttpSession) adminLogin.getRequest().getSession(false);

    UUID u1Id = user();
    UUID u2Id = user();
    User u1 = db.get(User.class, u1Id);
    User u2 = db.get(User.class, u2Id);

    var u1Login =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        Util.json(
                            Util.map("username", u1.username, "password", "Integration-user-12345"))))
            .andExpect(status().isOk())
            .andReturn();
    var u1Session = (MockHttpSession) u1Login.getRequest().getSession(false);

    var u2Login =
        mvc.perform(
                post("/api/v1/auth/login")
                    .with(csrf())
                    .contentType("application/json")
                    .content(
                        Util.json(
                            Util.map("username", u2.username, "password", "Integration-user-12345"))))
            .andExpect(status().isOk())
            .andReturn();
    var u2Session = (MockHttpSession) u2Login.getRequest().getSession(false);

    // Step 1: Card request with empty license plates must be rejected (400)
    mvc.perform(
            post("/api/v1/card-requests")
                .session(u1Session)
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content("{\"licensePlates\":[]}"))
        .andExpect(status().isBadRequest());

    // Step 1b: Invalid license plate format must be rejected (400)
    mvc.perform(
            post("/api/v1/card-requests")
                .session(u1Session)
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content("{\"licensePlates\":[\"29B1-678.90\"]}"))
        .andExpect(status().isBadRequest());

    mvc.perform(
            post("/api/v1/me/license-plates")
                .session(u1Session)
                .with(csrf())
                .contentType("application/json")
                .content("{\"plateNumber\":\"30A25634\"}"))
        .andExpect(status().isBadRequest());

    // Step 2: Create pending card request with 2 valid license plates
    String idemKey = UUID.randomUUID().toString();
    var createdRes =
        mvc.perform(
                post("/api/v1/card-requests")
                    .session(u1Session)
                    .with(csrf())
                    .header("Idempotency-Key", idemKey)
                    .contentType("application/json")
                    .content("{\"licensePlates\":[\"30A-256.34\",\"29B-678.90\"]}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.licensePlates.length()").value(2))
            .andReturn();
    String reqId = json.readTree(createdRes.getResponse().getContentAsString()).get("id").asText();

    // Pending order is NOT payment: plates are not yet attached to user
    mvc.perform(get("/api/v1/me/license-plates").session(u1Session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(0));

    // Ownership check: u2 cannot pay u1's card request
    mvc.perform(
            post("/api/v1/card-requests/" + reqId + "/pay")
                .session(u2Session)
                .with(csrf())
                .contentType("application/json")
                .content("{\"scenario\":\"SUCCESS\"}"))
        .andExpect(status().isNotFound());

    // Step 3: Payment succeeds -> status PAID, message contains "Cảm ơn quý khách!", plates saved on User
    mvc.perform(
            post("/api/v1/card-requests/" + reqId + "/pay")
                .session(u1Session)
                .with(csrf())
                .contentType("application/json")
                .content("{\"scenario\":\"SUCCESS\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("PAID"))
        .andExpect(jsonPath("$.message").value("Yêu cầu cấp thẻ thành công. Cảm ơn quý khách!"));

    // Verify User u1 has both license plates and can search own license plates
    mvc.perform(get("/api/v1/me/license-plates?search=30a-256").session(u1Session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.items[0].plateNumber").value("30A-256.34"));

    // User u2 cannot see u1's license plates
    mvc.perform(get("/api/v1/me/license-plates?search=30A-256").session(u2Session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(0));

    // Admin searches users by licensePlate parameter and by general search parameter
    mvc.perform(get("/api/v1/admin/users?licensePlate=29B-678").session(adminSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.items[0].id").value(u1Id.toString()))
        .andExpect(jsonPath("$.items[0].licensePlates.length()").value(2));

    mvc.perform(get("/api/v1/admin/users?search=30A-256.34").session(adminSession))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.items[0].id").value(u1Id.toString()));

    // Rule 1: User already has license plates -> card request with empty plates succeeds and reuses existing plates
    mvc.perform(
            post("/api/v1/card-requests")
                .session(u1Session)
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content("{\"licensePlates\":[]}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.status").value("PENDING"))
        .andExpect(jsonPath("$.licensePlates.length()").value(2));

    // Rule 2: Give u1 an active (non-expired) card -> deleting down to 1 plate works, deleting the last plate is blocked (409)
    UUID u1CardId = card(u1Id);
    Card u1Card = db.get(Card.class, u1CardId);
    jdbc.update(
        "update cards set status='ENABLED', expires_at=? where id=?",
        java.sql.Timestamp.from(clock.instant().plusSeconds(86400)),
        u1Card.id);

    var platesRes =
        mvc.perform(get("/api/v1/me/license-plates").session(u1Session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.hasActiveCard").value(true))
            .andExpect(jsonPath("$.totalCount").value(2))
            .andReturn();
    var plateNodes = json.readTree(platesRes.getResponse().getContentAsString()).get("items");
    String firstPlateId = plateNodes.get(0).get("id").asText();
    String secondPlateId = plateNodes.get(1).get("id").asText();

    // Deleting 1 of 2 plates is allowed
    mvc.perform(delete("/api/v1/me/license-plates/" + firstPlateId).session(u1Session).with(csrf()))
        .andExpect(status().isNoContent());

    // Deleting the last remaining plate while card is active must fail with 409
    mvc.perform(delete("/api/v1/me/license-plates/" + secondPlateId).session(u1Session).with(csrf()))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACTIVE_CARD_REQUIRES_LICENSE_PLATE"));

    // Admin clearing all plates while card is active must also fail with 409
    mvc.perform(
            patch("/api/v1/admin/users/" + u1Id)
                .session(adminSession)
                .with(csrf())
                .contentType("application/json")
                .content("{\"fullName\":\"Updated Name\",\"phone\":\"0912345678\",\"status\":\"ACTIVE\",\"licensePlates\":[]}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACTIVE_CARD_REQUIRES_LICENSE_PLATE"));
  }

  static <T> List<T> parallel(int n, Callable<T> job) throws Exception {
    try (var pool = Executors.newFixedThreadPool(n)) {
      List<Future<T>> futures = new ArrayList<>();
      for (int i = 0; i < n; i++) futures.add(pool.submit(job));
      List<T> results = new ArrayList<>();
      for (var f : futures) results.add(f.get(30, TimeUnit.SECONDS));
      return results;
    }
  }
}
