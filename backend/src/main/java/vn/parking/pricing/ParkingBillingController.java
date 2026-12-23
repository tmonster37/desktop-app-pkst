package vn.parking.pricing;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;
import vn.parking.auth.Actor;
import vn.parking.common.Problem;

@RestController
@RequestMapping("/api/v1/admin")
public class ParkingBillingController {
  record Policy(UUID lotId, String vehicleType, Instant effectiveAt, Long rateVnd,
                Integer unitMinutes, Integer graceMinutes, Long capVnd, String reason) {}
  record Assessment(String vehicleType) {}
  record Cash(String reason) {}
  private final ParkingBilling billing;

  ParkingBillingController(ParkingBilling billing) {
    this.billing = billing;
  }

  @GetMapping("/parking/tariffs")
  ParkingBilling.TariffList listTariffs(@RequestParam(required = false) String lot) {
    return billing.listTariffs(Actor.current(), lot);
  }

  @PostMapping("/parking/tariffs")
  ParkingBilling.Tariff tariff(@RequestBody Policy request) {
    if (request.rateVnd() == null || request.unitMinutes() == null
        || request.graceMinutes() == null || request.capVnd() == null) throw Problem.bad("Thiếu biểu giá");
    return billing.addTariff(Actor.current(), request.lotId(), request.vehicleType(),
        request.effectiveAt(), request.rateVnd(), request.unitMinutes(), request.graceMinutes(),
        request.capVnd(), request.reason());
  }

  @PostMapping("/parking/sessions/{id}/fee")
  ParkingBilling.Fee assess(@PathVariable UUID id, @RequestBody Assessment request) {
    return billing.assess(Actor.current(), id, request.vehicleType());
  }

  @GetMapping("/parking/sessions/{id}/fee")
  ParkingBilling.Fee details(@PathVariable UUID id) {
    return billing.details(Actor.current(), id);
  }

  @GetMapping("/parking/fee")
  ParkingBilling.Fee detailsByQuery(@RequestParam UUID sessionId) {
    return billing.details(Actor.current(), sessionId);
  }

  @PostMapping("/parking/sessions/{id}/cash")
  ParkingBilling.Fee recordCash(@PathVariable UUID id, @RequestBody Cash request) {
    return billing.recordCash(Actor.current(), id, request.reason());
  }

  @PostMapping("/parking/sessions/{id}/qr")
  ParkingBilling.Fee createQr(@PathVariable UUID id) {
    return billing.createQrPayment(Actor.current(), id);
  }

  @PostMapping("/parking/sessions/{id}/qr/reconcile")
  ParkingBilling.Fee reconcileQr(@PathVariable UUID id) {
    return billing.reconcileQrPayment(Actor.current(), id);
  }

  @GetMapping("/reports/parking")
  ParkingBilling.Report report(@RequestParam LocalDate from, @RequestParam LocalDate to) {
    return billing.report(Actor.current(), from, to);
  }
}
