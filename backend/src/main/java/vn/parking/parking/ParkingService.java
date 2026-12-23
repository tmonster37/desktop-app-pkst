package vn.parking.parking;

import java.time.*;
import java.util.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.parking.realtime.OperationsChange;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.parking.audit.AuditService;
import vn.parking.auth.Actor;
import vn.parking.common.*;
import vn.parking.model.*;

@Service
public class ParkingService {
  public static final UUID LOT = UUID.fromString("00000000-0000-0000-0000-000000000001");
  private final Store db;
  private final Clock clock;
  private final AuditService audit;
  private final long staleSeconds;

  private final JdbcTemplate jdbc;
  private final ApplicationEventPublisher events;

  public ParkingService(
      Store db,
      Clock clock,
      AuditService audit,
      JdbcTemplate jdbc,
      ApplicationEventPublisher events,
      @Value("${parking.device-stale-seconds:15}") long staleSeconds) {
    this.db = db;
    this.clock = clock;
    this.audit = audit;
    this.jdbc = jdbc;
    this.events = events;
    this.staleSeconds = Math.max(5L, staleSeconds);
  }

  private List<ParkingSlot> orderedSlots() {
    return db.list(ParkingSlot.class, "order by length(e.code), e.code");
  }

  public Map<String, Object> occupancy() {
    Instant now = clock.instant();
    List<ParkingSlot> slots = orderedSlots();
    int total = slots.size();
    boolean stale =
        slots.isEmpty()
            || slots.stream()
                .anyMatch(
                    s -> s.reportedAt == null || s.reportedAt.isBefore(now.minusSeconds(staleSeconds)));
    List<Map<String, Object>> views = new ArrayList<>();
    int occupied = 0, free = 0, unknown = 0;
    Instant updated = null;
    for (var s : slots) {
      String state = stale ? "UNKNOWN" : s.reportedState;
      if (state.equals("FREE")) free++;
      else if (state.equals("OCCUPIED")) occupied++;
      else unknown++;
      if (s.reportedAt != null && (updated == null || s.reportedAt.isBefore(updated)))
        updated = s.reportedAt;
      views.add(
          Util.map(
              "slotId",
              s.code,
              "state",
              state,
              "reportedState",
              s.reportedState,
              "reportedAt",
              s.reportedAt));
    }
    long open = db.count(ParkingSession.class, "where e.status='OPEN'");
    long held = jdbc.queryForObject("select count(*) from booking_entry_intents i join parking_bookings b on b.id=i.booking_id"
        + " where i.session_id is null and i.expires_at>? and b.status='CONFIRMED'",
        Long.class, java.sql.Timestamp.from(now));
    // Advisory only. Do not guide to a reserved space even if its sensor is free.
    String suggestion = null;
    if (unknown == 0 && Math.max(occupied, open) + held < slots.size()) {
      var blocked = jdbc.queryForList("""
          select s.code from parking_slots s where not s.booking_enabled
          or exists (select 1 from parking_sessions p where p.slot_id=s.id and p.status='OPEN')
          or exists (select 1 from parking_bookings b where b.slot_id=s.id
            and b.status in ('PENDING','CONFIRMED') and b.expires_at > ?)
          """, String.class, java.sql.Timestamp.from(now));
      suggestion = slots.stream().filter(s -> "FREE".equals(s.reportedState) && !blocked.contains(s.code))
          .map(s -> s.code).findFirst().orElse(null);
    }
    return Util.map(
        "suggestedSlot",
        suggestion,
        "capacity",
        total,
        "occupiedCount",
        occupied,
        "freeCount",
        free,
        "unknownCount",
        unknown,
        "openSessionCount",
        open,
        "admissionAvailable",
        unknown > 0 ? null : Math.max(0, total - Math.max(occupied, open) - held),
        "stale",
        stale,
        "updatedAt",
        updated,
        "serverTime",
        now,
        "slots",
        views);
  }

  public Map<String, Object> sessionView(ParkingSession s) {
    return Util.map(
        "id",
        s.id,
        "cardId",
        s.cardId,
        "cardUid",
        db.get(Card.class, s.cardId).uid,
        "ownerId",
        s.ownerIdSnapshot,
        "ownerName",
        db.get(User.class, s.ownerIdSnapshot).fullName,
        "status",
        s.status,
        "entryAt",
        s.entryAt,
        "exitAt",
        s.exitAt,
        "closureType",
        s.closureType,
        "bookingId",
        s.bookingId,
        "slotCode",
        s.slotId == null ? null : db.get(ParkingSlot.class, s.slotId).code,
        "entryPlate", s.entryPlate,
        "exitPlate", s.exitPlate);
  }

  public boolean hasBookingEntryHold(UUID owner, Instant now) {
    return Boolean.TRUE.equals(jdbc.queryForObject("""
        select exists(select 1 from booking_entry_intents i join parking_bookings b on b.id=i.booking_id
          where b.owner_id=? and b.status='CONFIRMED' and i.session_id is null and i.expires_at>?)
        """, Boolean.class, owner, java.sql.Timestamp.from(now)));
  }

  public void completeBooking(ParkingSession session, Instant now) {
    if (session.bookingId == null) return;
    if (jdbc.update("update parking_bookings set status='COMPLETED',updated_at=? where id=? and status='CHECKED_IN'",
        java.sql.Timestamp.from(now), session.bookingId) != 1)
      throw Problem.conflict("BOOKING_STATE_CONFLICT");
    events.publishEvent(new OperationsChange(OperationsChange.Kind.BOOKING_COMPLETED,
        session.ownerIdSnapshot));
  }

  @Transactional
  public Map<String, Object> correct(UUID id, String action, String reason, Actor actor) {
    Util.reason(reason);
    Util.choice(action, "VOID_ENTRY", "CLOSE", "REOPEN");
    db.lock(ParkingLot.class, LOT);
    ParkingSession found = db.get(ParkingSession.class, id);
    db.lock(User.class, found.ownerIdSnapshot);
    db.lock(Card.class, found.cardId);
    ParkingSession s = db.lock(ParkingSession.class, id);
    var before = sessionView(s);
    if (s.bookingId != null && !action.equals("CLOSE"))
      throw Problem.conflict("BOOKING_SESSION_REQUIRES_RECONCILIATION");
    if (action.equals("REOPEN")) {
      if (Boolean.TRUE.equals(jdbc.queryForObject(
          "select exists(select 1 from parking_fees where session_id=?)", Boolean.class, id)))
        throw Problem.conflict("PARKING_FEE_ALREADY_ASSESSED");
      if (!s.status.equals("CLOSED")) throw Problem.conflict("INVALID_SESSION_STATE");
      long capacity = Math.max(1L, db.count(ParkingSlot.class, ""));
      if (db.count(
                  ParkingSession.class,
                  "where e.status='OPEN' and (e.ownerIdSnapshot=?1 or e.cardId=?2)",
                  s.ownerIdSnapshot,
                  s.cardId)
              > 0
          || db.count(ParkingSession.class, "where e.status='OPEN'") >= capacity)
        throw Problem.conflict("SESSION_CAPACITY_CONFLICT");
      s.status = "OPEN";
      s.exitAt = null;
      s.closureType = null;
      s.exitPlate = null;
    } else {
      if (!s.status.equals("OPEN")) throw Problem.conflict("INVALID_SESSION_STATE");
      s.status = action.equals("CLOSE") ? "CLOSED" : "VOIDED";
      s.exitAt = action.equals("CLOSE") ? clock.instant() : null;
      s.closureType = "ADMIN";
      if (s.exitAt != null) completeBooking(s, s.exitAt);
    }
    audit.record(
        actor.id(), "SESSION_" + action, "PARKING_SESSION", id, before, sessionView(s), reason);
    events.publishEvent(new OperationsChange(action.equals("CLOSE")
        ? OperationsChange.Kind.SESSION_COMPLETED : OperationsChange.Kind.SESSION_UPDATED,
        s.ownerIdSnapshot));
    return sessionView(s);
  }

  @Transactional
  public Map<String, Object> createSlot(String requestedCode, Actor actor) {
    ParkingLot lot = db.lock(ParkingLot.class, LOT);
    List<ParkingSlot> existing = orderedSlots();
    if (existing.size() >= 24) throw Problem.conflict("MAX_SLOTS_REACHED");
    Set<String> taken = new HashSet<>();
    for (ParkingSlot s : existing) taken.add(s.code);
    String code;
    if (requestedCode == null || requestedCode.isBlank()) {
      int n = 1;
      while (taken.contains("S" + n)) n++;
      code = "S" + n;
    } else {
      code = requestedCode.strip().toUpperCase(Locale.ROOT);
      if (code.length() > 10 || !code.matches("^S[1-9][0-9]*$"))
        throw Problem.bad("Mã vị trí phải theo dạng S1, S2, S4...");
      if (taken.contains(code)) throw Problem.conflict("SLOT_CODE_EXISTS");
    }
    Device device = db.one(Device.class, "where e.code='ESP32-01'").orElseThrow();
    Instant now = clock.instant();
    boolean deviceOnline =
        device.lastSeenAt != null && !device.lastSeenAt.isBefore(now.minusSeconds(staleSeconds));
    ParkingSlot slot = new ParkingSlot();
    slot.lotId = LOT;
    slot.code = code;
    slot.deviceId = device.id;
    if (deviceOnline) {
      slot.reportedState = "FREE";
      slot.reportedAt = device.lastSeenAt;
    } else {
      slot.reportedState = "UNKNOWN";
      slot.reportedAt = null;
    }
    db.add(slot);
    lot.capacity = existing.size() + 1;
    db.flush();
    audit.record(
        actor.id(),
        "SLOT_CREATED",
        "PARKING_SLOT",
        slot.id,
        Map.of(),
        Util.map("code", slot.code, "capacity", lot.capacity),
        null);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.SLOT_UPDATED, null));
    return occupancy();
  }

  @Transactional
  public Map<String, Object> deleteSlot(String rawCode, Actor actor) {
    String code = rawCode == null ? "" : rawCode.strip().toUpperCase(Locale.ROOT);
    ParkingLot lot = db.lock(ParkingLot.class, LOT);
    List<ParkingSlot> existing = orderedSlots();
    ParkingSlot target =
        existing.stream().filter(s -> s.code.equals(code)).findFirst().orElseThrow(Problem::missing);
    if (existing.size() <= 1) throw Problem.conflict("MIN_SLOT_REQUIRED");
    boolean hasBookings =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from parking_bookings where slot_id=?)",
                Boolean.class,
                target.id));
    boolean hasSessions =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from parking_sessions where slot_id=?)",
                Boolean.class,
                target.id));
    if (hasBookings || hasSessions) throw Problem.conflict("SLOT_HAS_HISTORY");
    db.remove(target);
    lot.capacity = existing.size() - 1;
    db.flush();
    audit.record(
        actor.id(),
        "SLOT_DELETED",
        "PARKING_SLOT",
        target.id,
        Util.map("code", target.code),
        Util.map("capacity", lot.capacity),
        null);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.SLOT_UPDATED, null));
    return occupancy();
  }
}
