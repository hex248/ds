#include "light.h"

#include <math.h>
#include <string.h>

#include "assets.h"
#include "draw.h"

/** the coarse grid: a cell every CELL pixels, one extra each way to read between */
#define CELL 4
#define GX (TOP_W / CELL + 1)
#define GY (TOP_H / CELL + 1)
#define LEVEL 256
/** how wide the dithered strip is where one level meets the next, out of a level */
#define STRIP 90

uint8_t lightLevel[TOP_W * TOP_H];

static int base;
static int cold[GY][GX], warm[GY][GX];
/** each cell's light, in levels * 256, after warm and cold are put together */
static int value[GY][GX];

void lightBegin(int ambient) {
  base = ambient;
  memset(cold, 0, sizeof(cold));
  memset(warm, 0, sizeof(warm));
}

void lightAdd(int x, int y, int radius, int strength, bool warmLight) {
  if (radius <= 0) return;
  int (*sum)[GX] = warmLight ? warm : cold;
  int r2 = radius * radius;
  int cx0 = (x - radius) / CELL, cx1 = (x + radius) / CELL + 1;
  int cy0 = (y - radius) / CELL, cy1 = (y + radius) / CELL + 1;
  if (cx0 < 0) cx0 = 0;
  if (cy0 < 0) cy0 = 0;
  if (cx1 >= GX) cx1 = GX - 1;
  if (cy1 >= GY) cy1 = GY - 1;
  for (int cy = cy0; cy <= cy1; cy++) {
    int dy = cy * CELL - y;
    for (int cx = cx0; cx <= cx1; cx++) {
      int dx = cx * CELL - x;
      int d2 = dx * dx + dy * dy;
      if (d2 >= r2) continue;
      // (1 - d²/r²)², in 1/256ths: soft at the rim, flat at the heart
      int q = 256 - (d2 << 8) / r2;
      sum[cy][cx] += (strength * ((q * q) >> 8)) >> 8;
    }
  }
}

void lightCone(int x, int y, float angle, float half, int reach, int strength) {
  for (int cy = 0; cy < GY; cy++)
    for (int cx = 0; cx < GX; cx++) {
      float dx = (float)(cx * CELL - x), dy = (float)(cy * CELL - y);
      float d = sqrtf(dx * dx + dy * dy);
      if (d > (float)reach || d < 1.0f) continue;
      float off = atan2f(dy, dx) - angle;
      while (off > 3.14159265f) off -= 6.2831853f;
      while (off < -3.14159265f) off += 6.2831853f;
      off = fabsf(off);
      if (off > half) continue;
      float edge = 1.0f - off / half;
      float k = (edge < 0.3f ? edge / 0.3f : 1.0f) * (1.0f - 0.5f * d / (float)reach);
      cold[cy][cx] += (int)((float)strength * k);
    }
}

static void settle(void) {
  const int full = (LIGHT_FULL + 1) * LEVEL - 1;
  const int hottest = LIGHT_LEVELS * LEVEL - 1;
  for (int cy = 0; cy < GY; cy++)
    for (int cx = 0; cx < GX; cx++) {
      int v = base + cold[cy][cx] + warm[cy][cx];
      int w = warm[cy][cx];
      // only a flame's own heat goes past full, into the warm level
      int cap = w > LIGHT_FULL * LEVEL + LEVEL / 2 ? hottest : full;
      if (v > cap) v = cap;
      value[cy][cx] = v;
    }
}

void lightResolve(int y0, int y1) {
  settle();
  if (y0 < 0) y0 = 0;
  if (y1 > TOP_H) y1 = TOP_H;
  for (int y = y0; y < y1; y++) {
    int cy = y / CELL, fy = y % CELL;
    uint8_t *out = lightLevel + y * TOP_W;
    for (int x = 0; x < TOP_W; x++) {
      int cx = x / CELL, fx = x % CELL;
      int a = value[cy][cx], b = value[cy][cx + 1], c = value[cy + 1][cx], d = value[cy + 1][cx + 1];
      int top = a * (CELL - fx) + b * fx, bottom = c * (CELL - fx) + d * fx;
      int v = (top * (CELL - fy) + bottom * fy) / (CELL * CELL);
      int level = v / LEVEL, f = v % LEVEL;
      // dither only across the strip where this level gives way to the next
      if (f > LEVEL - STRIP && (f - (LEVEL - STRIP)) * 16 / STRIP > bayer(x, y)) level++;
      if (level >= LIGHT_LEVELS) level = LIGHT_LEVELS - 1;
      out[x] = (uint8_t)level;
    }
  }
}

int lightAt(int x, int y) {
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x >= TOP_W) x = TOP_W - 1;
  if (y >= TOP_H) y = TOP_H - 1;
  return value[y / CELL][x / CELL] / LEVEL;
}
