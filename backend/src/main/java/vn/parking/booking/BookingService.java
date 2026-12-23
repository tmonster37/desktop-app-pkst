package vn.parking.booking;

import org.springframework.context.ApplicationEventPublisher;
import vn.parking.realtime.OperationsChange;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.parking.auth.Actor;
import vn.parking.common.Problem;

@Service
public class BookingService {
  public record Booking(UUID id, UUID ownerId, UUID slotId, String vehicleType, Instant startAt,
                        Instant endAt, Instant expiresAt, String status) {}
  public record Slot(UUID id, String code, boolean available) {}

  private static final String SELECT = """
      select id,owner_id,slot_id,vehicle_type,start_at,end_at,expires_at,
      case when status in ('PENDING','CONFIRMED') and expires_at <= ? then 'EXPIRED'
           else status end as effective_status
      from parking_bookings
      """;
  private static final String OVERLAP = """
      b.status in ('PENDING','CONFIRMED') and b.expires_at > ?
      and b.start_at < ? and b.end_at > ?
      """;
  private final JdbcTemplate jdbc;
  private final Clock clock;
  private final ApplicationEventPublisher events;
  private final Duration hold;
  private final Duration grace;

  BookingService(JdbcTemplate jdbc, Clock clock, ApplicationEventPublisher events,
                 @Value("${parking.booking.hold:PT10M}") Duration hold,
                 @Value("${parking.booking.grace:PT15M}") Duration grace) {
    if (hold.isZero() || hold.isNegative() || grace.isZero() || grace.isNegative())
      throw new IllegalArgumentException("Booking hold and grace must be positive");
    this.jdbc = jdbc;
    this.clock = clock;
    this.events = events;
    this.hold = hold;
    this.grace = grace;
  }

  public List<Slot> availability(String lotCode, Instant start, Instant end) {
    Instant now = clock.instant();
    validate(start, end, now);
    return jdbc.query("""
        select s.id, s.code, s.booking_enabled and not exists (
          select 1 from parking_bookings b where b.slot_id=s.id and
        """ + OVERLAP + """
        ) as available from parking_slots s join parking_lots l on l.id=s.lot_id
        where l.code=? order by length(s.code), s.code
        """, (r, i) -> new Slot(r.getObject("id", UUID.class), r.getString("code"),
            r.getBoolean("available")), ts(now), ts(end), ts(start), lotCode);
  }

  @Transactional
  public Booking create(Actor actor, UUID slot, String type, Instant start, Instant end, UUID key) {
    if (slot == null || key == null || type == null) throw Problem.bad("Thiếu dữ liệu đặt chỗ");
    type = type.strip().toUpperCase(Locale.ROOT);
    if (!List.of("CAR", "MOTORCYCLE").contains(type)) throw Problem.bad("Loại xe không hợp lệ");
    if (start != null) start = start.truncatedTo(ChronoUnit.MICROS);
    if (end != null) end = end.truncatedTo(ChronoUnit.MICROS);

    // Serialize retries by customer and reservations by physical slot across server instances.
    jdbc.queryForList("select id from users where id=? for update", UUID.class, actor.id());
    Instant now = clock.instant();
    var prior = read("where owner_id=? and request_key=?", now, actor.id(), key);
    if (!prior.isEmpty()) {
      Booking saved = prior.getFirst();
      if (saved.slotId().equals(slot) && saved.vehicleType().equals(type)
          && saved.startAt().equals(start) && saved.endAt().equals(end)) return saved;
      throw Problem.conflict("BOOKING_REQUEST_REUSED");
    }

    var slots = jdbc.queryForList("select booking_enabled from parking_slots where id=? for update",
        Boolean.class, slot);
    if (slots.isEmpty()) throw Problem.missing();
    now = clock.instant();
    validate(start, end, now);
    if (!slots.getFirst()) throw Problem.conflict("BOOKING_SLOT_UNAVAILABLE");
    if (Boolean.TRUE.equals(jdbc.queryForObject("""
        select exists(select 1 from parking_bookings b where (b.slot_id=? or b.owner_id=?) and
        """ + OVERLAP + ")", Boolean.class, slot, actor.id(), ts(now), ts(end), ts(start))))
      throw Problem.conflict("BOOKING_WINDOW_TAKEN");

    UUID id = UUID.randomUUID();
    Instant expires = min(start, now.plus(hold));
    jdbc.update("""
        insert into parking_bookings(id,owner_id,slot_id,vehicle_type,start_at,end_at,expires_at,status,request_key)
        values (?,?,?,?,?,?,?,'PENDING',?)
        """, id, actor.id(), slot, type, ts(start), ts(end), ts(expires), key);
    events.publishEvent(new OperationsChange(OperationsChange.Kind.BOOKING_CREATED, actor.id()));
    return detail(actor, id);
  }

  public Booking detail(Actor actor, UUID id) {
    var results = read("where id=?", clock.instant(), id);
    if (results.isEmpty()) throw Problem.missing();
    Booking booking = results.getFirst();
    actor.owner(booking.ownerId());
    return booking;
  }

  public List<Booking> list(Actor actor, boolean all, int page, int size) {
    if (all && !actor.admin()) throw new Problem(403, "FORBIDDEN", "Không có quyền");
    if (page < 0 || page > 10_000 || size < 1 || size > 100)
      throw Problem.bad("Phân trang không hợp lệ");
    String paging = " order by created_at desc,id desc limit ? offset ?";
    return all ? read(paging, clock.instant(), size, page * size)
        : read("where owner_id=?" + paging, clock.instant(), actor.id(), size, page * size);
  }

  @Transactional
  public Booking setState(Actor actor, UUID id, boolean confirm) {
    jdbc.queryForList("select id from parking_bookings where id=? for update", UUID.class, id);
    Booking booking = detail(actor, id);
    String target = confirm ? "CONFIRMED" : "CANCELLED";
    if (booking.status().equals(target)) return booking;
    if (!booking.status().equals("PENDING")
        && (confirm || !booking.status().equals("CONFIRMED")))
      throw Problem.conflict("BOOKING_STATE_CONFLICT");
    Instant now = clock.instant();
    if (!confirm && Boolean.TRUE.equals(jdbc.queryForObject("""
        select exists(select 1 from booking_entry_intents
          where booking_id=? and session_id is null and expires_at>?)
        """, Boolean.class, id, ts(now)))) throw Problem.conflict("BOOKING_ENTRY_ALREADY_PENDING");
    Instant deadline = confirm ? min(booking.endAt(), booking.startAt().plus(grace)) : booking.expiresAt();
    if (jdbc.update("""
        update parking_bookings set status=?,expires_at=?,updated_at=?
        where id=? and expires_at > ?
        """, target, ts(deadline), ts(now), id, ts(now)) != 1)
      throw Problem.conflict("BOOKING_STATE_CONFLICT");
    events.publishEvent(new OperationsChange(confirm ? OperationsChange.Kind.BOOKING_CONFIRMED
        : OperationsChange.Kind.BOOKING_CANCELLED, booking.ownerId()));
    return detail(actor, id);
  }

  @Scheduled(fixedDelayString = "${parking.booking.expiration-interval-ms:30000}")
  @Transactional
  public void expire() {
    Timestamp now = ts(clock.instant());
    jdbc.queryForList("""
        update parking_bookings set status='EXPIRED',updated_at=?
        where status in ('PENDING','CONFIRMED') and expires_at <= ?
        returning owner_id
        """, UUID.class, now, now).stream().distinct().forEach(owner ->
          events.publishEvent(new OperationsChange(OperationsChange.Kind.BOOKING_EXPIRED, owner)));
  }

  private List<Booking> read(String clause, Instant now, Object... args) {
    Object[] values = new Object[args.length + 1];
    values[0] = ts(now);
    System.arraycopy(args, 0, values, 1, args.length);
    return jdbc.query(SELECT + clause, (r, i) -> new Booking(r.getObject("id", UUID.class),
        r.getObject("owner_id", UUID.class), r.getObject("slot_id", UUID.class), r.getString("vehicle_type"),
        r.getTimestamp("start_at").toInstant(), r.getTimestamp("end_at").toInstant(),
        r.getTimestamp("expires_at").toInstant(), r.getString("effective_status")), values);
  }

  private static void validate(Instant start, Instant end, Instant now) {
    if (start == null || end == null || !start.isAfter(now) || !end.isAfter(start)
        || end.isAfter(now.plus(90, ChronoUnit.DAYS)))
      throw Problem.bad("Khoảng đặt chỗ phải ở tương lai, trong 90 ngày");
  }

  private static Timestamp ts(Instant instant) {
    return Timestamp.from(instant);
  }

  private static Instant min(Instant a, Instant b) {
    return a.isBefore(b) ? a : b;
  }
}
