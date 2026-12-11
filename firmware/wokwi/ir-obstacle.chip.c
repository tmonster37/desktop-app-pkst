#include "wokwi-api.h"
#include <stdlib.h>
#include <stdint.h>

typedef struct {

  pin_t outPin;

  uint32_t obstacleAttr;

  timer_t timer;

} chip_state_t;

static void update_sensor(void *user_data) {

  chip_state_t *chip =
    (chip_state_t *)user_data;

  uint32_t obstacle =
    attr_read(chip->obstacleAttr);

  pin_write(
    chip->outPin,
    obstacle ? LOW : HIGH
  );
}

void chip_init(void) {

  chip_state_t *chip =
    calloc(1, sizeof(chip_state_t));

  pin_init("VCC", INPUT);
  pin_init("GND", INPUT);

  chip->outPin =
    pin_init("OUT", OUTPUT_HIGH);

  chip->obstacleAttr =
    attr_init("obstacle", 0);

  const timer_config_t config = {

    .callback = update_sensor,

    .user_data = chip
  };

  chip->timer = timer_init(&config);

  timer_start(
    chip->timer,
    10000,
    true
  );

  update_sensor(chip);
}