// sweet slasher: fixed-point maths, in place of what a console sdk would give.
// angles are 32768 units per turn (y down: 0 right, 8192 down); sin and cos
// are 4.12 fixed point (4096 = 1).
#pragma once

#include <stdint.h>

extern int16_t fixSinTable[4096];

/** fills the sine table; call once before anything uses fixSin or fixCos */
void fixInit(void);

static inline int32_t fixSin(int16_t angle) {
  return fixSinTable[(uint16_t)angle >> 3 & 4095];
}

static inline int32_t fixCos(int16_t angle) {
  return fixSinTable[((uint16_t)angle + 8192) >> 3 & 4095];
}

static inline uint32_t isqrt(uint32_t v) {
  uint32_t root = 0;
  uint32_t bit = 1u << 30;
  while (bit > v) bit >>= 2;
  while (bit) {
    if (v >= root + bit) {
      v -= root + bit;
      root = (root >> 1) + bit;
    } else {
      root >>= 1;
    }
    bit >>= 2;
  }
  return root;
}
