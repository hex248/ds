#include "candy_ui.h"

uint32_t uiMix(uint32_t a, uint32_t b, int t) {
  uint32_t out = a & 0xff000000;
  for (int shift = 0; shift < 24; shift += 8) {
    int ca = (a >> shift) & 255;
    int cb = (b >> shift) & 255;
    out |= (uint32_t)(ca + (cb - ca) * t / 256) << shift;
  }
  return out;
}

void uiFill(const UiScreen *s, int x, int y, int w, int h, uint32_t c) {
  for (int yy = y < 0 ? 0 : y; yy < y + h && yy < s->height; yy++)
    for (int xx = x < 0 ? 0 : x; xx < x + w && xx < s->width; xx++) s->pixels[yy * s->stride + xx] = c;
}

void uiRounded(const UiScreen *s, int x, int y, int w, int h, int cut, uint32_t c) {
  for (int row = 0; row < h; row++) {
    int edge = row < cut ? row : h - 1 - row < cut ? h - 1 - row : cut;
    int inset = cut - edge;
    uiFill(s, x + inset, y + row, w - 2 * inset, 1, c);
  }
}

void uiBar(const UiScreen *s, int x, int y, int w, int h, int32_t value, int32_t max, const UiBarColours *c) {
  uiRounded(s, x, y, w, h, h > 6 ? 2 : 1, c->ink);
  uiRounded(s, x + 1, y + 1, w - 2, h - 2, h > 6 ? 1 : 0, c->trough);
  // the empty tube's inside, shadowed under its rim
  uiFill(s, x + 2, y + 1, w - 4, 1, uiMix(c->trough, c->ink, 48));
  int inner = max > 0 ? (int)((int64_t)(w - 2) * value / max) : 0;
  if (inner > w - 2) inner = w - 2;
  if (inner <= 0) return;
  int rows = h - 2;
  uint32_t stripe = uiMix(c->fill, c->light, 96);
  uint32_t gloss = uiMix(c->light, c->white, 150);
  uint32_t shade = uiMix(c->fill, c->ink, 64);
  for (int row = 0; row < rows; row++) {
    for (int col = 0; col < inner; col++) {
      uint32_t p;
      if (row == 0) p = c->light;
      else if (row == rows - 1 && rows > 3) p = shade;
      else if (row == 1 && rows > 4 && col > 1 && col < inner - 2) p = gloss;
      else p = ((col + rows - row) % 8) < 3 ? stripe : c->fill;
      // the filled end is rounded off, darker
      if (col == inner - 1 && inner > 2) p = uiMix(p, c->ink, 40);
      uiFill(s, x + 1 + col, y + 1 + row, 1, 1, p);
    }
  }
  // the trough's corners stay round where the fill starts
  if (h > 6) uiFill(s, x + 1, y + 1, 1, 1, c->ink), uiFill(s, x + 1, y + h - 2, 1, 1, c->ink);
}
