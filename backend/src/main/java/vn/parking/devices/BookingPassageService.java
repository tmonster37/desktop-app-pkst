package vn.parking.devices;

import static java.sql.Timestamp.from;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.parking.audit.AuditService;
import vn.parking.common.Problem;
import vn.parking.common.Store;
import vn.parking.common.Util;
import vn.parking.model.*;
import vn.parking.parking.ParkingService;
import vn.parking.realtime.OperationsChange;

@Service
public class BookingPassageService {
  public record Entry(UUID eventId, UUID bootId, String cardUid) {}
  public record Passage(UUID intentId, UUID bootId) {}
  public record Result(UUID intentId, String status, Instant expiresAt, UUID sessionId) {}
  private record Booking(UUID id, UUID owner, UUID slot, Instant expiresAt) {}
  private record Intent(UUID id, UUID device, UUID boot, UUID booking, UUID card,
                        Instant expiresAt, UUID session) {}

  private final PlateReader plates;
  private final DeviceService devices;
  private final ParkingService parking;
  private final Store store;
  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final AuditService audit;
  private final ApplicationEventPublisher events;

  BookingPassageService(PlateReader plates, DeviceService devices, ParkingService parking, Store store, JdbcTemplate jdbc,
      Clock clock, AuditService audit, ApplicationEventPublisher events) {
    this.plates = plates;
    this.devices = devices;
    this.parking = parking;
    this.store = store;
    this.jdbc = jdbc;
    this.clock = clock;
    this.audit = audit;
    this.events = events;
  }

  @Transactional
  public Result prepare(String code, String key, String ip, Entry request) {
    Device device = authenticate(code, key, ip, request.bootId());
    if (request.eventId() == null || request.eventId().version() != 4)
      throw Problem.bad("eventId phải là UUID v4");
    String uid = Util.uid(request.cardUid());
    Card card = store.one(Card.class, "where e.uid=?1", uid).orElseThrow(Problem::missing);
    Instant now = clock.instant();
    var previous = jdbc.query("select * from booking_entry_intents where device_id=? and event_id=?",
        (row, i) -> intent(row), device.id, request.eventId());
    if (!previous.isEmpty()) {
      Intent existing = previous.getFirst();
      if (!existing.boot().equals(request.bootId()) || !existing.card().equals(card.id))
        throw Problem.conflict("IDEMPOTENCY_CONFLICT");
      if (existing.session() == null && !Boolean.TRUE.equals(jdbc.queryForObject(
          "select status='CONFIRMED' from parking_bookings where id=?", Boolean.class, existing.booking())))
        return new Result(existing.id(), "EXPIRED", existing.expiresAt(), null);
      return result(existing, now);
    }
    User owner = store.lock(User.class, card.ownerId);
    card = store.lock(Card.class, card.id);
    availableCard(card, owner, now);
    var bookings = jdbc.query("""
        select b.id,b.owner_id,b.slot_id,b.expires_at from parking_bookings b
        join parking_slots s on s.id=b.slot_id
        where b.owner_id=? and s.lot_id=? and s.booking_enabled and b.status='CONFIRMED'
          and b.start_at<=? and b.expires_at>? and s.reported_state='FREE'
        order by b.start_at,b.id limit 1 for update of b
        """, (row, i) -> booking(row), owner.id, ParkingService.LOT, from(now), from(now));
    if (bookings.isEmpty()) throw Problem.conflict("BOOKING_NOT_READY");
    Booking booking = bookings.getFirst();
    if (Boolean.TRUE.equals(jdbc.queryForObject("""
        select exists(select 1 from booking_entry_intents i join parking_bookings b on b.id=i.booking_id
          where i.session_id is null and i.expires_at>? and b.status='CONFIRMED' and (b.owner_id=? or b.slot_id=?))
          or exists(select 1 from parking_sessions where status='OPEN' and slot_id=?)
        """, Boolean.class, from(now), owner.id, booking.slot(), booking.slot())))
      throw Problem.conflict("BOOKING_ENTRY_ALREADY_PENDING");
    var occupancy = parking.occupancy();
    if ((int) occupancy.get("unknownCount") > 0)
      throw Problem.conflict("OCCUPANCY_UNKNOWN");
    if (((Number) occupancy.get("admissionAvailable")).longValue() == 0)
      throw Problem.conflict("PARKING_FULL");

    String observed = plates.capture(request.eventId(), "IN");
    now = clock.instant();
    if (!now.isBefore(booking.expiresAt())) throw Problem.conflict("BOOKING_NOT_READY");
    UUID id = UUID.randomUUID();
    Instant expires = now.plusSeconds(30);
    if (booking.expiresAt().isBefore(expires)) expires = booking.expiresAt();
    jdbc.update("""
        insert into booking_entry_intents(id,device_id,boot_id,event_id,booking_id,card_id,expires_at,entry_plate)
        values (?,?,?,?,?,?,?,?)
        """, id, device.id, request.bootId(), request.eventId(), booking.id(), card.id, from(expires), observed);
    return new Result(id, "WAITING_FOR_PASSAGE", expires, null);
  }

  @Transactional
  public Result confirm(String code, String key, String ip, Passage request) {
    Device device = authenticate(code, key, ip, request.bootId());
    if (request.intentId() == null) throw Problem.bad("Thiếu intentId");
    var rows = jdbc.query("select * from booking_entry_intents where id=? and device_id=? and boot_id=?",
        (row, i) -> intent(row), request.intentId(), device.id, request.bootId());
    if (rows.isEmpty()) throw Problem.missing();
    Intent intent = rows.getFirst();
    Instant now = clock.instant();
    if (intent.session() != null) return result(intent, now);
    if (!now.isBefore(intent.expiresAt())) throw Problem.conflict("BOOKING_PASSAGE_EXPIRED");

    Card found = store.get(Card.class, intent.card());
    User owner = store.lock(User.class, found.ownerId);
    Card card = store.lock(Card.class, found.id);
    availableCard(card, owner, now);
    var booked = jdbc.query("""
        select id,owner_id,slot_id,expires_at from parking_bookings
        where id=? and owner_id=? and status='CONFIRMED' and expires_at>? for update
        """, (row, i) -> booking(row), intent.booking(), owner.id, from(now));
    if (booked.isEmpty()) throw Problem.conflict("BOOKING_NOT_READY");
    Booking booking = booked.getFirst();

    ParkingSession session = new ParkingSession();
    session.lotId = ParkingService.LOT;
    session.cardId = card.id;
    session.ownerIdSnapshot = owner.id;
    session.entryPlate = jdbc.queryForObject(
        "select entry_plate from booking_entry_intents where id=?", String.class, intent.id());
    if (plates.enabled() && session.entryPlate == null) throw Problem.conflict("PLATE_NO_ENTRY");
    session.bookingId = booking.id();
    session.slotId = booking.slot();
    session.status = "OPEN";
    session.entryAt = now;
    store.add(session);
    store.flush();

    jdbc.update("update parking_bookings set status='CHECKED_IN',updated_at=? where id=?",
        from(now), booking.id());
    jdbc.update("update booking_entry_intents set session_id=? where id=?", session.id, intent.id());
    audit.record(null, "BOOKING_PASSAGE_CONFIRMED", "PARKING_SESSION", session.id, null,
        Util.map("bookingId", booking.id(), "intentId", intent.id(), "deviceId", device.id), null);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.BOOKING_CHECKED_IN, owner.id));
    events.publishEvent(new OperationsChange(OperationsChange.Kind.SESSION_CREATED, owner.id));
    return new Result(intent.id(), "CHECKED_IN", intent.expiresAt(), session.id);
  }

  private Device authenticate(String code, String key, String ip, UUID boot) {
    Device device = devices.authenticate(code, key, ip);
    if (boot == null) throw Problem.bad("Thiếu bootId");
    store.lock(ParkingLot.class, ParkingService.LOT);
    device = store.lock(Device.class, device.id);
    if (!boot.equals(device.currentBootId)) throw Problem.conflict("DEVICE_BOOT_NOT_REGISTERED");
    return device;
  }

  private void availableCard(Card card, User owner, Instant now) {
    if (!owner.id.equals(card.ownerId)) throw Problem.conflict("BOOKING_CARD_OWNER_CHANGED");
    if (!"ENABLED".equals(card.status)) throw Problem.conflict("CARD_BLOCKED");
    if (!"ACTIVE".equals(owner.status)) throw Problem.conflict("USER_DISABLED");
    if (card.expiresAt == null || !now.isBefore(card.expiresAt)) throw Problem.conflict("CARD_EXPIRED");
    if (store.count(ParkingSession.class, "where e.ownerIdSnapshot=?1 and e.status='OPEN'", owner.id) > 0)
      throw Problem.conflict("ALREADY_INSIDE");
  }

  private static Booking booking(ResultSet row) throws SQLException {
    return new Booking(row.getObject("id", UUID.class), row.getObject("owner_id", UUID.class),
        row.getObject("slot_id", UUID.class), row.getTimestamp("expires_at").toInstant());
  }

  private static Intent intent(ResultSet row) throws SQLException {
    return new Intent(row.getObject("id", UUID.class), row.getObject("device_id", UUID.class),
        row.getObject("boot_id", UUID.class), row.getObject("booking_id", UUID.class),
        row.getObject("card_id", UUID.class), row.getTimestamp("expires_at").toInstant(),
        row.getObject("session_id", UUID.class));
  }

  private static Result result(Intent intent, Instant now) {
    String status = intent.session() != null ? "CHECKED_IN"
        : now.isBefore(intent.expiresAt()) ? "WAITING_FOR_PASSAGE" : "EXPIRED";
    return new Result(intent.id(), status, intent.expiresAt(), intent.session());
  }
}
