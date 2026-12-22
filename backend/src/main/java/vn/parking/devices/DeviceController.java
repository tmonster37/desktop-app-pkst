package vn.parking.devices;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
import vn.parking.realtime.ParkingRealtime;

@RestController
@RequestMapping("/api/v1/device")
public class DeviceController {
  private final DeviceService service;
  private final PlateReader plates;
  private final java.util.concurrent.atomic.AtomicBoolean scanning = new java.util.concurrent.atomic.AtomicBoolean();

  // Reserve before taking database locks. A queued scan could capture the next vehicle.
  private <T> T withCamera(java.util.function.Supplier<T> scan) {
    if (!plates.enabled()) return scan.get();
    if (!scanning.compareAndSet(false, true)) throw vn.parking.common.Problem.conflict("CAMERA_BUSY");
    try {
      return scan.get();
    } finally {
      scanning.set(false);
    }
  }

  private final ParkingRealtime realtime;
  private final BookingPassageService passage;

  public DeviceController(PlateReader plates, DeviceService service, ParkingRealtime realtime, BookingPassageService passage) {
    this.plates = plates;
    this.service = service;
    this.realtime = realtime;
    this.passage = passage;
  }

  @PostMapping("/heartbeats")
  Object heartbeat(
      @RequestHeader(value = "X-Device-Id", defaultValue = "") String id,
      @RequestHeader(value = "X-Device-Key", defaultValue = "") String key,
      @RequestBody DeviceService.Heartbeat h,
      HttpServletRequest req) {
    Object result = service.heartbeat(id, key, req.getRemoteAddr(), h);
    // The transactional service call has committed before returning.
    if (result instanceof Map<?, ?> response && Boolean.TRUE.equals(response.get("accepted"))) {
      realtime.occupancyChanged();
    }
    return result;
  }

  @PostMapping("/booking-entry-intents")
  BookingPassageService.Result bookingEntry(
      @RequestHeader(value = "X-Device-Id", defaultValue = "") String id,
      @RequestHeader(value = "X-Device-Key", defaultValue = "") String key,
      @RequestBody BookingPassageService.Entry entry, HttpServletRequest req) {
    return withCamera(() -> passage.prepare(id, key, req.getRemoteAddr(), entry));
  }

  @PostMapping("/booking-entry-passages")
  BookingPassageService.Result bookingPassage(
      @RequestHeader(value = "X-Device-Id", defaultValue = "") String id,
      @RequestHeader(value = "X-Device-Key", defaultValue = "") String key,
      @RequestBody BookingPassageService.Passage confirmation, HttpServletRequest req) {
    return passage.confirm(id, key, req.getRemoteAddr(), confirmation);
  }

  @PostMapping("/access-events")
  Object scan(
      @RequestHeader(value = "X-Device-Id", defaultValue = "") String id,
      @RequestHeader(value = "X-Device-Key", defaultValue = "") String key,
      @RequestBody DeviceService.Scan s,
      HttpServletRequest req) {
    return withCamera(() -> service.scan(id, key, req.getRemoteAddr(), s));
  }
}
