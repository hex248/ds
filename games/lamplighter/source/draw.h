// lamplighter's drawing: palette indices into one buffer per screen, with the top screen's light
// levels (light.h) applied where asked. drawPresent turns both into the cart's rgba screens, each
// through a remap of the palette (for dawn, or a flash).
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "assets.h"
#include "cart.h"

/** a screen's palette indices, row by row */
typedef struct {
  uint8_t *px;
  int w, h;
} Target;

extern const Target TOP, BOTTOM;

/** both screens as the cart contract wants them (cart.h SCREENS_STRIDE) */
extern uint32_t screens[SCREENS_STRIDE * SCREENS_H];

/** a remap that leaves every colour as it is */
extern const uint8_t IDENTITY[PALETTE_SIZE];

enum {
  /** drawn at the light where it lands (the top screen's light levels), rather than as it is */
  DRAW_LIT = 1,
  DRAW_FLIP = 2,
  /** every opaque pixel in one colour (the `colour` argument) */
  DRAW_SOLID = 4,
};

/** an image with its top left at x, y; `colour` is for DRAW_SOLID */
void drawImage(const Target *t, const Image8 *img, int x, int y, int flags, uint8_t colour);
/** an image through a remap of palette indices */
void drawImageMapped(const Target *t, const Image8 *img, int x, int y, bool flip, const uint8_t *map);
void fillRect(const Target *t, int x, int y, int w, int h, uint8_t colour);
/** every other pixel of a rectangle, in a checker, for a see-through veil */
void ditherRect(const Target *t, int x, int y, int w, int h, uint8_t colour, int phase);
void frameRect(const Target *t, int x, int y, int w, int h, uint8_t colour);
void plot(const Target *t, int x, int y, uint8_t colour);
void line(const Target *t, int x0, int y0, int x1, int y1, uint8_t colour);
void disc(const Target *t, int cx, int cy, int r, uint8_t colour);
/** an ellipse's inside, every pixel or (dithered) a share of them out of 16 */
void ellipse(const Target *t, int cx, int cy, int rx, int ry, uint8_t colour, int density);

/** text in the 5x7 font, `scale` times; returns the width drawn */
int text(const Target *t, int x, int y, const char *s, uint8_t colour, int scale);
int textWidth(const char *s, int scale);
void textCentred(const Target *t, int x, int y, const char *s, uint8_t colour, int scale);
/** text with an ink shadow below and right, for reading over the scene */
void textShadowed(const Target *t, int x, int y, const char *s, uint8_t colour, int scale);

/** both screens into `screens`, each through its remap */
void drawPresent(const uint8_t *topMap, const uint8_t *bottomMap);

/** 4x4 ordered dither threshold, 0..15 */
static inline int bayer(int x, int y) {
  static const uint8_t m[16] = { 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 };
  return m[((y & 3) << 2) | (x & 3)];
}
