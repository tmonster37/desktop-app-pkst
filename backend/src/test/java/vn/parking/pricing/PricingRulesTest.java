package vn.parking.pricing;

import static org.assertj.core.api.Assertions.*;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class PricingRulesTest {
  private final Instant start = Instant.parse("2026-12-31T16:59:00Z");

  @Test
  void billsStartedBlocksAfterGraceAcrossMidnightAndCapsTheTotal() {
    assertThat(PricingRules.amount(start, start.plusSeconds(600), 12000, 60, 10, 20000)).isZero();
    assertThat(PricingRules.amount(start, start.plusSeconds(600).plusNanos(1), 12000, 60, 10, 20000)).isEqualTo(12000);
    assertThat(PricingRules.amount(start, start.plusSeconds(4201), 12000, 60, 10, 20000)).isEqualTo(20000);
    assertThat(PricingRules.amount(start, start.plusSeconds(100000), 12000, 0, 10, 0)).isEqualTo(12000);
  }

  @Test
  void rejectsInvalidDurationsAndPrices() {
    assertThatThrownBy(() -> PricingRules.amount(start, start.minusSeconds(1), 100, 60, 0, 0))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> PricingRules.amount(start, start.plusSeconds(1), -1, 60, 0, 0))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
