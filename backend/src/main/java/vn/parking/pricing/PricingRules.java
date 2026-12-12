package vn.parking.pricing;

import java.math.BigInteger;
import java.time.Duration;
import java.time.Instant;

final class PricingRules {
  private PricingRules() {}

  static long amount(Instant start, Instant end, long rate, int unit, int grace, long cap) {
    if (end.isBefore(start) || rate < 0 || unit < 0 || grace < 0 || cap < 0)
      throw new IllegalArgumentException("Invalid pricing inputs");
    Duration billable = Duration.between(start, end).minusMinutes(grace);
    if (billable.isZero() || billable.isNegative()) return 0;
    long blocks = 1;
    if (unit > 0) {
      long blockSeconds = unit * 60L;
      long seconds = billable.getSeconds();
      blocks = seconds / blockSeconds;
      if (seconds % blockSeconds != 0 || billable.getNano() > 0) blocks++;
    }
    BigInteger amount = BigInteger.valueOf(rate).multiply(BigInteger.valueOf(blocks));
    if (cap > 0) amount = amount.min(BigInteger.valueOf(cap));
    return amount.longValueExact();
  }
}
