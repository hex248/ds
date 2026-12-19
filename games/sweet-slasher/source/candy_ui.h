// the interface's candy look, shared by both screens: rounded shapes, and bars like filled
// candy tubes. everything draws straight into an rgba screen, clipped to its size.
#pragma once
#include <stdint.h>

typedef struct {
  uint32_t *pixels;
  int stride, width, height;
} UiScreen;

/** the colours a bar is drawn in, already resolved from the palette */
typedef struct {
  uint32_t fill, light, trough, ink, white;
} UiBarColours;

/** a and b blended, t of 256 towards b */
uint32_t uiMix(uint32_t a, uint32_t b, int t);
void uiFill(const UiScreen *s, int x, int y, int w, int h, uint32_t c);
/** a box with its corners cut by `cut` pixels (0 to 2) */
void uiRounded(const UiScreen *s, int x, int y, int w, int h, int cut, uint32_t c);
/** a candy tube filled to value / max: glossy, striped, its ends rounded */
void uiBar(const UiScreen *s, int x, int y, int w, int h, int32_t value, int32_t max, const UiBarColours *c);
