// the grove: a maze of bamboo on a 16px grid that fills the top screen. generated braided (no dead
// ends, since a long line can't turn round in one) and asymmetric.
#pragma once

#include <stdbool.h>
#include <stdint.h>

#define GRID_W 25
#define GRID_H 15

typedef enum {
  CELL_WALL,
  CELL_PATH,
  /** above the boss's arena, where the bamboo burned away: neither walked nor drawn as grove */
  CELL_SKY,
} Cell;

typedef struct {
  uint8_t cell[GRID_H][GRID_W];
  /** each tile's drawn variety, fixed when the maze is made */
  uint8_t variant[GRID_H][GRID_W];
} Maze;

/** carves a braided maze into the rectangle x0, y0, w, h (both odd), walled round its edge; `rng` is the game's */
void mazeCarve(Maze *m, int x0, int y0, int w, int h, uint32_t *rng, int extraLoops);
/** the whole grove, for a run */
void mazeGrove(Maze *m, uint32_t *rng);
/** the boss's arena: sky over the top rows, a more open maze below */
void mazeArena(Maze *m, uint32_t *rng);

static inline bool mazeOpen(const Maze *m, int x, int y) {
  return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H && m->cell[y][x] == CELL_PATH;
}

/** each path tile's distance in steps from x, y (255 unreachable) */
void mazeDistances(const Maze *m, int x, int y, uint8_t out[GRID_H][GRID_W]);

/** the game's random numbers: xorshift, so a save state can carry them */
uint32_t rngNext(uint32_t *state);
/** 0 .. n-1 */
int rngBelow(uint32_t *state, int n);
