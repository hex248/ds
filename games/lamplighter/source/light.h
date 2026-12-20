// the night: what can be seen on the top screen. each frame the game lists its lights, they're
// summed on a coarse grid, and every pixel gets a light level (assets.h LIGHT_*), dithered only
// where one level gives way to the next.
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "cart.h"

/** each top screen pixel's light level, as of the last lightResolve */
extern uint8_t lightLevel[TOP_W * TOP_H];

/** starts a frame's lights; `ambient` is the moonlight everywhere, in levels (256 a level) */
void lightBegin(int ambient);
/**
 * a pool of light at a screen point: `radius` in pixels, `strength` in levels (256 a level) at
 * its heart. warm lights (flames) can push past full into the warm level; cold ones can't.
 */
void lightAdd(int x, int y, int radius, int strength, bool warm);
/** a cone of cold light from a point, `angle` and `half` its direction and half width in radians */
void lightCone(int x, int y, float angle, float half, int reach, int strength);
/** turns the frame's lights into lightLevel, for rows y0..y1 of the top screen */
void lightResolve(int y0, int y1);
/** the light level at a screen point, undithered: for asking whether a tile can be seen */
int lightAt(int x, int y);
