package vn.parking.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "card_requests")
public class CardRequest extends BaseEntity {
  @Column(name = "user_id", nullable = false)
  public UUID userId;

  @Column(name = "package_id", nullable = false)
  public UUID packageId;

  @Column(name = "package_code_snapshot", nullable = false)
  public String packageCodeSnapshot;

  @Column(name = "amount_vnd", nullable = false, precision = 12, scale = 0)
  public BigDecimal amountVnd;

  @Column(name = "currency", nullable = false)
  public String currency;

  @Column(name = "payment_mode", nullable = false)
  public String paymentMode;

  @Column(name = "license_plates_json", nullable = false)
  public String licensePlatesJson;

  @Column(name = "status", nullable = false)
  public String status;

  @Column(name = "qr_payload", nullable = true)
  public String qrPayload;

  @Column(name = "provider_order_code", nullable = true)
  public Long providerOrderCode;

  @Column(name = "provider_payment_id", nullable = true)
  public String providerPaymentId;

  @Column(name = "checkout_url", nullable = true)
  public String checkoutUrl;

  @Column(name = "expires_at", nullable = false)
  public Instant expiresAt;

  @Column(name = "paid_at", nullable = true)
  public Instant paidAt;

  @Column(name = "assigned_card_id", nullable = true)
  public UUID assignedCardId;

  @Column(name = "fulfilled_at", nullable = true)
  public Instant fulfilledAt;

  @Column(name = "idempotency_key", nullable = false)
  public UUID idempotencyKey;
}
