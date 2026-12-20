#include "draw.h"

#include <string.h>

#include "light.h"

uint32_t screens[SCREENS_STRIDE * SCREENS_H];

static uint8_t topPx[TOP_W * TOP_H];
static uint8_t bottomPx[BOTTOM_W * BOTTOM_H];

const Target TOP = { topPx, TOP_W, TOP_H };
const Target BOTTOM = { bottomPx, BOTTOM_W, BOTTOM_H };

const uint8_t IDENTITY[PALETTE_SIZE] = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 };
_Static_assert(PALETTE_SIZE == 13, "IDENTITY lists every palette index");

static inline void put(const Target *t, int x, int y, uint8_t c) {
  if ((unsigned)x < (unsigned)t->w && (unsigned)y < (unsigned)t->h) t->px[y * t->w + x] = c;
}

void plot(const Target *t, int x, int y, uint8_t colour) {
  put(t, x, y, colour);
}

void drawImage(const Target *t, const Image8 *img, int x, int y, int flags, uint8_t colour) {
  bool lit = (flags & DRAW_LIT) && t->px == TOP.px;
  for (int j = 0; j < img->height; j++) {
    int sy = y + j;
    if ((unsigned)sy >= (unsigned)t->h) continue;
    const uint8_t *row = img->pixels + j * img->width;
    uint8_t *out = t->px + sy * t->w;
    for (int i = 0; i < img->width; i++) {
      uint8_t p = row[(flags & DRAW_FLIP) ? img->width - 1 - i : i];
      if (!p) continue;
      int sx = x + i;
      if ((unsigned)sx >= (unsigned)t->w) continue;
      if (flags & DRAW_SOLID) p = colour;
      else if (lit) p = shade[lightLevel[sy * TOP_W + sx]][p];
      out[sx] = p;
    }
  }
}

void drawImageMapped(const Target *t, const Image8 *img, int x, int y, bool flip, const uint8_t *map) {
  for (int j = 0; j < img->height; j++) {
    int sy = y + j;
    if ((unsigned)sy >= (unsigned)t->h) continue;
    const uint8_t *row = img->pixels + j * img->width;
    uint8_t *out = t->px + sy * t->w;
    for (int i = 0; i < img->width; i++) {
      uint8_t p = row[flip ? img->width - 1 - i : i];
      int sx = x + i;
      if (!p || (unsigned)sx >= (unsigned)t->w) continue;
      out[sx] = map[p];
    }
  }
}

void fillRect(const Target *t, int x, int y, int w, int h, uint8_t colour) {
  for (int j = y; j < y + h; j++)
    for (int i = x; i < x + w; i++) put(t, i, j, colour);
}

void ditherRect(const Target *t, int x, int y, int w, int h, uint8_t colour, int phase) {
  for (int j = y; j < y + h; j++)
    for (int i = x; i < x + w; i++)
      if (((i + j + phase) & 1) == 0) put(t, i, j, colour);
}

void frameRect(const Target *t, int x, int y, int w, int h, uint8_t colour) {
  fillRect(t, x, y, w, 1, colour);
  fillRect(t, x, y + h - 1, w, 1, colour);
  fillRect(t, x, y, 1, h, colour);
  fillRect(t, x + w - 1, y, 1, h, colour);
}

void line(const Target *t, int x0, int y0, int x1, int y1, uint8_t colour) {
  int dx = x1 > x0 ? x1 - x0 : x0 - x1, sx = x0 < x1 ? 1 : -1;
  int dy = y1 > y0 ? y0 - y1 : y1 - y0, sy = y0 < y1 ? 1 : -1;
  int err = dx + dy;
  for (;;) {
    put(t, x0, y0, colour);
    if (x0 == x1 && y0 == y1) break;
    int e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

void disc(const Target *t, int cx, int cy, int r, uint8_t colour) {
  for (int y = -r; y <= r; y++)
    for (int x = -r; x <= r; x++)
      if (x * x + y * y <= r * r + r) put(t, cx + x, cy + y, colour);
}

void ellipse(const Target *t, int cx, int cy, int rx, int ry, uint8_t colour, int density) {
  if (rx <= 0 || ry <= 0) return;
  for (int y = -ry; y <= ry; y++)
    for (int x = -rx; x <= rx; x++) {
      if (x * x * ry * ry + y * y * rx * rx > rx * rx * ry * ry) continue;
      if (density < 16 && bayer(cx + x, cy + y) >= density) continue;
      put(t, cx + x, cy + y, colour);
    }
}

int textWidth(const char *s, int scale) {
  int n = (int)strlen(s);
  return n ? (n * 6 - 1) * scale : 0;
}

int text(const Target *t, int x, int y, const char *s, uint8_t colour, int scale) {
  int cx = x;
  for (; *s; s++) {
    int c = (unsigned char)*s;
    if (c < 32 || c > 127) c = '?';
    const uint8_t *g = font5x7 + (c - 32) * 7;
    for (int row = 0; row < 7; row++)
      for (int col = 0; col < 5; col++)
        if (g[row] & (0x10 >> col)) fillRect(t, cx + col * scale, y + row * scale, scale, scale, colour);
    cx += 6 * scale;
  }
  return cx - x;
}

void textCentred(const Target *t, int x, int y, const char *s, uint8_t colour, int scale) {
  text(t, x - textWidth(s, scale) / 2, y, s, colour, scale);
}

void textShadowed(const Target *t, int x, int y, const char *s, uint8_t colour, int scale) {
  text(t, x + scale, y + scale, s, COL_INK, scale);
  text(t, x, y, s, colour, scale);
}

void drawPresent(const uint8_t *topMap, const uint8_t *bottomMap) {
  for (int y = 0; y < TOP_H; y++) {
    const uint8_t *in = topPx + y * TOP_W;
    uint32_t *out = screens + y * SCREENS_STRIDE;
    for (int x = 0; x < TOP_W; x++) out[x] = palette_rgba[topMap[in[x]]];
  }
  for (int y = 0; y < BOTTOM_H; y++) {
    const uint8_t *in = bottomPx + y * BOTTOM_W;
    uint32_t *out = screens + (TOP_H + y) * SCREENS_STRIDE;
    for (int x = 0; x < BOTTOM_W; x++) out[x] = palette_rgba[bottomMap[in[x]]];
  }
}
