package vn.parking.booking;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.parking.auth.Actor;

@RestController
@RequestMapping("/api/v1")
public class BookingController {
  record Create(UUID slotId, String vehicleType, Instant startAt, Instant endAt, UUID requestKey) {}
  record BookingPage(List<BookingService.Booking> items, int page, int size) {}

  private final BookingService service;

  public BookingController(BookingService service) {
    this.service = service;
  }

  @GetMapping("/parking/availability")
  List<BookingService.Slot> availability(@RequestParam(defaultValue = "MAIN") String lot,
      @RequestParam Instant startAt, @RequestParam Instant endAt) {
    return service.availability(lot, startAt, endAt);
  }

  @PostMapping("/bookings")
  ResponseEntity<BookingService.Booking> create(@RequestBody Create request) {
    return ResponseEntity.status(201).body(service.create(Actor.current(), request.slotId(),
        request.vehicleType(), request.startAt(), request.endAt(), request.requestKey()));
  }

  @GetMapping("/bookings/me")
  BookingPage mine(@RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return new BookingPage(service.list(Actor.current(), false, page, size), page, size);
  }

  @GetMapping("/admin/bookings")
  BookingPage all(@RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return new BookingPage(service.list(Actor.current(), true, page, size), page, size);
  }

  @GetMapping("/bookings/{id}")
  BookingService.Booking detail(@PathVariable UUID id) {
    return service.detail(Actor.current(), id);
  }

  @PostMapping("/bookings/{id}/confirm")
  BookingService.Booking confirm(@PathVariable UUID id) {
    return service.setState(Actor.current(), id, true);
  }

  @PostMapping("/bookings/{id}/cancel")
  BookingService.Booking cancel(@PathVariable UUID id) {
    return service.setState(Actor.current(), id, false);
  }
}
