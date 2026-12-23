package vn.parking.payments;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.parking.pricing.ParkingBilling;

@Component
public class PaymentJobs {
  private final PaymentService payments;
  private final ParkingBilling billing;

  public PaymentJobs(PaymentService payments, ParkingBilling billing) {
    this.payments = payments;
    this.billing = billing;
  }

  @Scheduled(fixedDelay = 30000, initialDelay = 30000)
  public void expiry() {
    payments.expire();
    billing.expireFeeOrders();
  }

  @Scheduled(fixedDelay = 60000, initialDelay = 60000)
  public void reconcile() {
    payments.scheduledReconcile();
    billing.scheduledReconcileFeeOrders();
  }
}
