package vn.parking.cards;

import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.parking.auth.Actor;

@RestController
@RequestMapping("/api/v1")
public class CardRequestController {
  private final CardRequestService service;

  public CardRequestController(CardRequestService service) {
    this.service = service;
  }

  public record CreateCardRequest(List<String> licensePlates, UUID packageId) {}

  public record PayCardRequest(String scenario) {}

  @GetMapping("/card-requests")
  Object list() {
    return service.list(Actor.current());
  }

  @GetMapping("/card-requests/{id}")
  Object get(@PathVariable UUID id) {
    return service.get(id, Actor.current());
  }

  @PostMapping("/card-requests")
  ResponseEntity<?> create(
      @RequestHeader("Idempotency-Key") UUID key, @RequestBody CreateCardRequest r) {
    var result =
        service.create(r == null ? null : r.licensePlates, r == null ? null : r.packageId, key, Actor.current());
    return ResponseEntity.status(result.fresh() ? 201 : 200).body(result.request());
  }

  @PostMapping("/card-requests/{id}/reconcile")
  Object reconcile(@PathVariable UUID id) {
    return service.reconcile(id, Actor.current());
  }

  @PostMapping("/card-requests/{id}/pay")
  Object pay(@PathVariable UUID id, @RequestBody PayCardRequest r) {
    return service.pay(id, r == null ? null : r.scenario, Actor.current());
  }
}
