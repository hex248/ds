#include "maze.h"

#include <string.h>

#include "game.h"

uint32_t rngNext(uint32_t *s) {
  uint32_t x = *s ? *s : 0x9e3779b9u;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  *s = x;
  return x;
}

int rngBelow(uint32_t *s, int n) {
  return n > 0 ? (int)(rngNext(s) % (uint32_t)n) : 0;
}

static const int DX[4] = { 1, -1, 0, 0 };
static const int DY[4] = { 0, 0, 1, -1 };

void mazeCarve(Maze *m, int x0, int y0, int w, int h, uint32_t *rng, int extraLoops) {
  for (int y = y0; y < y0 + h; y++)
    for (int x = x0; x < x0 + w; x++) m->cell[y][x] = CELL_WALL;
  int cw = (w - 1) / 2, ch = (h - 1) / 2;
  // a perfect maze by depth-first carving, cells on the odd tiles
  static uint8_t seen[GRID_H][GRID_W];
  static int16_t stack[GRID_W * GRID_H][2];
  memset(seen, 0, sizeof(seen));
  int sp = 0;
  int sx = rngBelow(rng, cw), sy = rngBelow(rng, ch);
  stack[sp][0] = (int16_t)sx;
  stack[sp][1] = (int16_t)sy;
  sp++;
  seen[sy][sx] = 1;
  m->cell[y0 + 1 + sy * 2][x0 + 1 + sx * 2] = CELL_PATH;
  while (sp > 0) {
    int cx = stack[sp - 1][0], cy = stack[sp - 1][1];
    int options[4], n = 0;
    for (int d = 0; d < 4; d++) {
      int nx = cx + DX[d], ny = cy + DY[d];
      if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny][nx]) options[n++] = d;
    }
    if (!n) {
      sp--;
      continue;
    }
    int d = options[rngBelow(rng, n)];
    int nx = cx + DX[d], ny = cy + DY[d];
    seen[ny][nx] = 1;
    m->cell[y0 + 1 + cy * 2 + DY[d]][x0 + 1 + cx * 2 + DX[d]] = CELL_PATH;
    m->cell[y0 + 1 + ny * 2][x0 + 1 + nx * 2] = CELL_PATH;
    stack[sp][0] = (int16_t)nx;
    stack[sp][1] = (int16_t)ny;
    sp++;
  }
  // braid: every dead end knocks through to a neighbour, preferring one that's a dead end too
  for (int cy = 0; cy < ch; cy++)
    for (int cx = 0; cx < cw; cx++) {
      int x = x0 + 1 + cx * 2, y = y0 + 1 + cy * 2;
      int exits = 0;
      for (int d = 0; d < 4; d++) exits += m->cell[y + DY[d]][x + DX[d]] == CELL_PATH;
      if (exits != 1) continue;
      int options[4], n = 0;
      for (int d = 0; d < 4; d++) {
        int wx = x + DX[d], wy = y + DY[d];
        int nx = cx + DX[d], ny = cy + DY[d];
        if (m->cell[wy][wx] == CELL_PATH || nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        options[n++] = d;
      }
      if (n) {
        int d = options[rngBelow(rng, n)];
        m->cell[y + DY[d]][x + DX[d]] = CELL_PATH;
      }
    }
  // and a few more loops, through walls that join two paths
  for (int k = 0, tries = 0; k < extraLoops && tries < 400; tries++) {
    int x = x0 + 1 + rngBelow(rng, w - 2), y = y0 + 1 + rngBelow(rng, h - 2);
    if (m->cell[y][x] != CELL_WALL) continue;
    bool across = m->cell[y][x - 1] == CELL_PATH && m->cell[y][x + 1] == CELL_PATH && m->cell[y - 1][x] == CELL_WALL &&
                  m->cell[y + 1][x] == CELL_WALL;
    bool down = m->cell[y - 1][x] == CELL_PATH && m->cell[y + 1][x] == CELL_PATH && m->cell[y][x - 1] == CELL_WALL &&
                m->cell[y][x + 1] == CELL_WALL;
    if (!across && !down) continue;
    m->cell[y][x] = CELL_PATH;
    k++;
  }
  for (int y = y0; y < y0 + h; y++)
    for (int x = x0; x < x0 + w; x++) m->variant[y][x] = (uint8_t)(rngNext(rng) & 0xff);
}

void mazeGrove(Maze *m, uint32_t *rng) {
  mazeCarve(m, 0, 0, GRID_W, GRID_H, rng, 6);
}

void mazeArena(Maze *m, uint32_t *rng) {
  for (int y = 0; y < ARENA_TOP; y++)
    for (int x = 0; x < GRID_W; x++) m->cell[y][x] = CELL_SKY;
  mazeCarve(m, 0, ARENA_TOP, GRID_W, GRID_H - ARENA_TOP, rng, 14);
}

void mazeDistances(const Maze *m, int x, int y, uint8_t out[GRID_H][GRID_W]) {
  memset(out, 255, GRID_W * GRID_H);
  static int16_t queue[GRID_W * GRID_H][2];
  int head = 0, tail = 0;
  if (!mazeOpen(m, x, y)) return;
  out[y][x] = 0;
  queue[tail][0] = (int16_t)x;
  queue[tail][1] = (int16_t)y;
  tail++;
  while (head < tail) {
    int cx = queue[head][0], cy = queue[head][1];
    head++;
    for (int d = 0; d < 4; d++) {
      int nx = cx + DX[d], ny = cy + DY[d];
      if (!mazeOpen(m, nx, ny) || out[ny][nx] != 255) continue;
      out[ny][nx] = (uint8_t)(out[cy][cx] + 1 < 254 ? out[cy][cx] + 1 : 254);
      queue[tail][0] = (int16_t)nx;
      queue[tail][1] = (int16_t)ny;
      tail++;
    }
  }
}
