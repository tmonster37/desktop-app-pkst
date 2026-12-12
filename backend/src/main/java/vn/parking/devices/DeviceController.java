package vn.parking.devices;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
import vn.parking.realtime.ParkingRealtime;

@RestController
@RequestMapping("/api/v1/device")
public class DeviceController {
  private final DeviceService service;

  private final ParkingRealtime realtime;

  public DeviceController(DeviceService service, ParkingRealtime realtime) {
    this.service = service;
    this.realtime = realtime;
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

  @PostMapping("/access-events")
  Object scan(
      @RequestHeader(value = "X-Device-Id", defaultValue = "") String id,
      @RequestHeader(value = "X-Device-Key", defaultValue = "") String key,
      @RequestBody DeviceService.Scan s,
      HttpServletRequest req) {
    return service.scan(id, key, req.getRemoteAddr(), s);
  }
}
