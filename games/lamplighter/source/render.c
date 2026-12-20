// the top screen: the grove at night, lit only by flames and wisps; the sky above it in the reveal;
// the boss and its attacks; and the title's scene.
#include "render.h"

#include <math.h>

#include "draw.h"
#include "game.h"
#include "light.h"

#define LEVEL 256

/** the camera for this frame: world to screen, with the shake */
static int camX, camY;

static inline int sx(int wx) {
  return wx - camX;
}
static inline int sy(int wy) {
  return wy - camY;
}

/** sin over a 256-step turn, -127..127 */
static int sine8(int i) {
  static int8_t table[256];
  static bool ready;
  if (!ready) {
    for (int k = 0; k < 256; k++) table[k] = (int8_t)(127.0f * sinf((float)k * 6.2831853f / 256.0f));
    ready = true;
  }
  return table[i & 255];
}

static int wobble(int period, int amp, int phase) {
  return (int)(sinf((float)(game.frame + phase) * 6.2831853f / (float)period) * (float)amp);
}

// --- lights -------------------------------------------------------------------------------------

static int ambient(void) {
  if (game.state == STATE_DAWN) return ease(LEVEL, (LIGHT_FULL + 1) * LEVEL - 1, (int)game.stateTimer - 60, 240);
  return game.bossActive ? LEVEL / 2 : 0;
}

static void heroLight(void) {
  int hx, hy;
  heroPixel(&hx, &hy);
  int r = heroLightRadius();
  if (game.state == STATE_DYING && game.cause == CAUSE_DARK) r = ease(r, 0, (int)game.stateTimer, 60);
  // a low flame gutters
  if (game.oil < OIL_FULL / 4 && (game.frame & 6) == 0) r -= 3;
  lightAdd(sx(hx), sy(hy - 6), r, LEVEL * 11 / 2, true);
}

static void gatherLights(void) {
  lightBegin(ambient());
  bool grove = game.state != STATE_TITLE;
  if (grove && !(game.state == STATE_DYING && game.cause == CAUSE_DARK && game.stateTimer > 60)) heroLight();
  for (int i = 0; i < game.lampCount; i++) {
    const Lamp *l = &game.lamps[i];
    int r = lampRadius(l);
    if (!r) continue;
    // the last of the oil flickers
    if (l->burn * 4 < l->burnMax && ((game.frame + i * 7) & 12) == 0) r -= 6;
    lightAdd(sx(tileCentreX(l->x)), sy(tileCentreY(l->y) + 4), r, LEVEL * 11 / 2, true);
  }
  for (int i = 0; i < game.lineLength; i++) {
    int x, y;
    wispPixel(i, &x, &y);
    lightAdd(sx(x), sy(y - 4), 22, LEVEL * 5 / 2, false);
  }
  if (!game.bossActive && grove)
    lightAdd(sx(tileCentreX(game.shrineX)), sy(tileCentreY(game.shrineY)), 34 + (game.shrineFlare ? 24 : 0) + wobble(120, 4, 0), LEVEL * 7 / 2, false);
  for (int i = 0; i < MAX_SPARKS; i++) {
    const Spark *s = &game.sparks[i];
    if (s->kind == SPARK_SOUL || s->kind == SPARK_BEAM || s->kind == SPARK_SCATTER)
      lightAdd(sx(s->x / 16), sy(s->y / 16), 10, LEVEL * 3 / 2, false);
  }
  if (game.bossActive && game.state != STATE_DAWN) {
    const Boss *b = &game.boss;
    // the boss's own cold glow, along its lower edge
    for (int k = 0; k < 5; k++) lightAdd(sx(40 + k * 80), sy(40 + bossOffsetY()), 70, LEVEL * 3, false);
    for (int i = 0; i < MAX_EMBERS; i++) {
      const Ember *e = &b->embers[i];
      if (e->active && e->timer >= EMBER_FALL) lightAdd(sx(tileCentreX(e->x)), sy(tileCentreY(e->y)), 22, LEVEL * 3, false);
    }
    for (int i = 0; i < MAX_SHED; i++) {
      const Shed *s = &b->shed[i];
      if (s->active && s->age >= SHED_ARC) lightAdd(sx(tileCentreX(s->x)), sy(tileCentreY(s->y)), 18, LEVEL * 2, false);
    }
    if (b->armActive && b->armTimer >= ARM_WARN) {
      int reach = bossArmReach();
      for (int k = 0; k < reach; k += 2) {
        int x, y;
        if (b->armRow) {
          x = tileCentreX(b->armFromStart ? k : GRID_W - 1 - k);
          y = tileCentreY(b->armLane);
        } else {
          x = tileCentreX(b->armLane);
          y = tileCentreY(ARENA_TOP + k);
        }
        lightAdd(sx(x), sy(y), 30, LEVEL * 3, false);
      }
    }
    if (b->gazeTimer > 20) lightCone(sx(GAZE_X), sy(GAZE_Y), bossGazeAngle(), GAZE_HALF, GAZE_REACH, LEVEL * 3);
  }
}

// --- the grove ---------------------------------------------------------------------------------

static bool solid(int x, int y) {
  return x < 0 || y < 0 || x >= GRID_W || y >= GRID_H || game.maze.cell[y][x] == CELL_WALL;
}

/** each tile's image for the frame, or null for sky */
static const uint8_t *tileImage(int x, int y) {
  const Maze *m = &game.maze;
  uint8_t v = m->variant[y][x];
  switch (m->cell[y][x]) {
    case CELL_WALL: {
      int sides = (mazeOpen(m, x, y - 1) ? SIDE_N : 0) | (mazeOpen(m, x + 1, y) ? SIDE_E : 0) |
                  (mazeOpen(m, x, y + 1) ? SIDE_S : 0) | (mazeOpen(m, x - 1, y) ? SIDE_W : 0);
      return wall_tiles[sides * WALL_VARIANTS + v % WALL_VARIANTS];
    }
    case CELL_PATH: {
      // the plain gravel mostly; moss and stepping stones now and then
      int variant = v < 150 ? (v & 1) : v < 215 ? 2 : 3;
      return floor_tiles[(solid(x, y - 1) ? FLOOR_VARIANTS : 0) + variant];
    }
    default: return 0;
  }
}

/** 0..16: how far the sunrise has spread over the sky */
static int sunrise;

/** the sky behind a pixel, for the sky above the grove and the burned rows over the arena */
static uint8_t skyAt(int x, int wy) {
  int y = wy < 0 ? wy + TOP_H : TOP_H - ARENA_TOP * TILE + wy;
  if (y < 0) y = 0;
  if (y >= TOP_H) y = TOP_H - 1;
  int xx = x < 0 ? 0 : x >= TOP_W ? TOP_W - 1 : x;
  if (sunrise > bayer(x, wy)) {
    // dawn over the burned grove: red high up, warming to flame at the horizon
    static const uint8_t bands[4] = { COL_RED, COL_GLOW, COL_FLAME, COL_PAPER };
    int t = (wy + ARENA_TOP * TILE) * 4 * 16 / (ARENA_TOP * TILE * 2) + bayer(x + 2, wy + 1);
    int band = t / 16 - 1;
    return bands[band < 0 ? 0 : band > 3 ? 3 : band];
  }
  return img_sky.pixels[y * TOP_W + xx];
}

static void drawGround(void) {
  static const uint8_t *tiles[GRID_H][GRID_W];
  for (int y = 0; y < GRID_H; y++)
    for (int x = 0; x < GRID_W; x++) tiles[y][x] = tileImage(x, y);
  for (int y = 0; y < TOP_H; y++) {
    int wy = y + camY;
    uint8_t *out = TOP.px + y * TOP_W;
    const uint8_t *levels = lightLevel + y * TOP_W;
    for (int x = 0; x < TOP_W; x++) {
      int wx = x + camX;
      if (wy < 0 || wy >= GRID_H * TILE || wx < 0 || wx >= GRID_W * TILE) {
        out[x] = skyAt(wx, wy);
        continue;
      }
      const uint8_t *tile = tiles[wy / TILE][wx / TILE];
      if (!tile) {
        out[x] = skyAt(wx, wy);
        continue;
      }
      out[x] = shade[levels[x]][tile[(wy % TILE) * TILE + wx % TILE]];
    }
  }
}

static void drawLamps(void) {
  for (int i = 0; i < game.lampCount; i++) {
    const Lamp *l = &game.lamps[i];
    int x = sx(l->x * TILE + 2), y = sy(l->y * TILE + 2);
    if (l->state == LAMP_LIT) {
      int heat = l->burn * 3 > l->burnMax * 2 ? 0 : l->burn * 3 > l->burnMax ? 1 : 2;
      // a lamp near its end gutters between its last two heats
      if (heat == 2 && ((game.frame + i * 5) & 8)) heat = 1;
      drawImage(&TOP, lantern_lit[heat], x, y + (wobble(90, 1, i * 30) > 0), 0, 0);
    } else {
      drawImage(&TOP, lantern_unlit[0], x, y, DRAW_LIT, 0);
    }
  }
}

static void drawShrine(void) {
  int x = sx(game.shrineX * TILE - 1), y = sy(game.shrineY * TILE - 5);
  bool flare = game.shrineFlare || game.state == STATE_REVEAL || (game.lineLength && (game.frame & 16));
  drawImage(&TOP, shrine[flare ? 1 : 0], x, y, DRAW_LIT, 0);
}

static void drawWisp(int x, int y, int i, bool solid) {
  const Image8 *img = wisp[((game.frame / 6) + i) % WISP_FRAMES];
  int bob = wobble(48, 1, i * 11);
  drawImage(&TOP, img, sx(x) - img->width / 2, sy(y) - img->height + 4 + bob, solid ? DRAW_SOLID : 0, COL_PAPER);
}

static void drawLine(void) {
  for (int i = game.lineLength - 1; i >= 0; i--) {
    int x, y;
    wispPixel(i, &x, &y);
    // a wisp whose lamp is nearly out flickers
    bool fading = false;
    if (game.line[i].lamp >= 0) {
      const Lamp *l = &game.lamps[game.line[i].lamp];
      fading = l->burn * 5 < l->burnMax && ((game.frame + i * 3) & 4);
    }
    if (fading && (game.frame & 2)) continue;
    drawWisp(x, y, i, false);
  }
}

static void drawHero(void) {
  const Hero *h = &game.hero;
  int hx, hy;
  heroPixel(&hx, &hy);
  if (game.state == STATE_DYING && game.cause != CAUSE_DARK && (game.stateTimer & 4)) return;
  if (h->safe && (game.frame & 4)) return;
  int facing = h->facing;
  bool flip = facing == DIR_LEFT;
  const Image8 *const *frames = facing == DIR_UP ? hero_up : facing == DIR_DOWN ? hero_down : hero_side;
  int step = h->moving ? (h->walk / 7) % 4 : 0;
  const Image8 *img = frames[step];
  int tremble = 0;
  if ((game.bossActive && game.state != STATE_DAWN) || game.state == STATE_REVEAL) {
    tremble = (game.frame & 2) ? 1 : 0;
    if (game.state == STATE_REVEAL) img = hero_scared[0];
  }
  int x = sx(hx) - 7 + tremble, y = sy(hy) - 13;
  // his pole: from his hand up past his hat, the flame at its tip
  int side = facing == DIR_LEFT ? -1 : facing == DIR_UP ? -1 : 1;
  int handX = sx(hx) + 5 * side + tremble, handY = sy(hy) - 2;
  int tipX = handX + side * 2 + wobble(70, 1, 0), tipY = sy(hy) - 20;
  bool behind = facing == DIR_UP;
  // taken by the dark, he's only a shape against it
  bool dark = game.state == STATE_DYING && game.cause == CAUSE_DARK && game.stateTimer > 40;
  int flags = dark ? DRAW_SOLID : 0;
  if (!behind) drawImage(&TOP, img, x, y, (flip ? DRAW_FLIP : 0) | flags, COL_NIGHT);
  line(&TOP, handX, handY, tipX, tipY, dark ? COL_NIGHT : COL_BARK);
  bool lit = !(game.state == STATE_DYING && game.cause == CAUSE_DARK && game.stateTimer > 40);
  if (lit) {
    const Image8 *f = pole_flame[(game.frame / 5) % POLE_FLAME_FRAMES];
    drawImage(&TOP, f, tipX - f->width / 2, tipY - f->height + 2, 0, 0);
  }
  if (behind) drawImage(&TOP, img, x, y, (flip ? DRAW_FLIP : 0) | flags, COL_NIGHT);
}

static void drawSparks(void) {
  for (int i = 0; i < MAX_SPARKS; i++) {
    const Spark *s = &game.sparks[i];
    if (s->kind == SPARK_NONE) continue;
    int x = sx(s->x / 16), y = sy(s->y / 16);
    int left = s->life - s->age;
    switch (s->kind) {
      case SPARK_SOUL:
      case SPARK_SCATTER:
      case SPARK_BEAM:
        if (left < 10 && (game.frame & 1)) break;
        fillRect(&TOP, x - 1, y - 1, 3, 3, COL_TEAL);
        plot(&TOP, x, y, COL_PAPER);
        plot(&TOP, x, y - 2, COL_TEAL);
        break;
      case SPARK_FADE:
        ellipse(&TOP, x, y - 3 - s->age / 3, 4, 5, COL_TEAL, 16 - s->age * 16 / s->life);
        break;
      case SPARK_MOTE: plot(&TOP, x, y, left > 12 ? COL_FLAME : COL_GLOW); break;
      case SPARK_WIND: plot(&TOP, x, y, COL_MIST); break;
      default: break;
    }
  }
}

// --- the boss ------------------------------------------------------------------------------------

/** the eyes, about the mass: the great one in the middle (the gaze), smaller ones out to each side */
static const int16_t EYE_X[MAX_EYES] = { 200, 150, 252, 104, 298, 60, 342, 176, 226, 24, 378 };
static const int8_t EYE_Y[MAX_EYES] = { GAZE_Y, 26, 28, 34, 31, 24, 27, 12, 14, 18, 16 };
static const int8_t EYE_W[MAX_EYES] = { 13, 8, 8, 7, 7, 6, 6, 4, 4, 4, 4 };

/** how much of the boss is there, 0..256, as it forms in the reveal or comes apart at dawn */
static int bossGrown(void) {
  // in the reveal it comes down whole, from above the screen (bossOffsetY)
  if (game.state == STATE_REVEAL) return (int)game.stateTimer >= REVEAL_UP ? 256 : 0;
  if (game.state == STATE_DAWN) return ease(256, 0, (int)game.stateTimer, 220);
  return 256;
}

/** the mass's lower edge at column x, in pixels below its top, for how grown it is */
static int bossEdge(int x, int grown) {
  float f = (float)game.frame;
  float wave = 9.0f * sinf((float)x * 0.031f + f * 0.05f) + 5.0f * sinf((float)x * 0.083f - f * 0.09f) +
               3.0f * sinf((float)x * 0.17f + f * 0.13f);
  // the ends curl up into the sky
  float u = ((float)x - 200.0f) / 230.0f;
  float taper = 1.0f - u * u * u * u;
  return (int)((58.0f + wave) * taper * (float)grown / 256.0f);
}

static void drawEye(int cx, int cy, int rx, int lid, int lookX, int lookY, bool glare) {
  int ry = rx / 2 + 1;
  if (lid == 1) ry = ry / 2 + 1;
  if (lid == 2) {
    line(&TOP, cx - rx, cy, cx + rx, cy, COL_INK);
    return;
  }
  for (int y = -ry - 1; y <= ry + 1; y++) {
    float k = 1.0f - fabsf((float)y) / (float)(ry + 1);
    int hw = (int)((float)(rx + 1) * sqrtf(k > 0 ? k : 0));
    for (int x = -hw; x <= hw; x++) {
      bool rim = y == -ry - 1 || y == ry + 1 || x == -hw || x == hw;
      plot(&TOP, cx + x, cy + y, rim ? COL_INK : COL_PAPER);
    }
  }
  int ir = ry > 1 ? ry - 1 : 1;
  int ix = cx + lookX * (rx - ir - 1) / 2, iy = cy + lookY;
  disc(&TOP, ix, iy, ir, glare ? COL_TEAL : COL_RED);
  fillRect(&TOP, ix - (ir > 2), iy - (ir > 2), 1 + (ir > 2) * 2 - (ir > 2), 1 + (ir > 2), COL_INK);
  plot(&TOP, ix - ir / 2, iy - ir / 2, COL_PAPER);
}

static void drawBoss(void) {
  const Boss *b = &game.boss;
  int grown = bossGrown();
  if (grown <= 0) return;
  int oy = bossOffsetY();
  bool flash = b->hurt > 24 && (game.frame & 2);
  int top = sy(oy - TOP_H), f = (int)game.frame;
  for (int x = 0; x < TOP_W; x++) {
    int wx = x + camX;
    int edge = sy(oy) + bossEdge(wx, grown);
    for (int y = top < 0 ? 0 : top; y < edge && y < TOP_H; y++) {
      int d = edge - y;
      uint8_t c;
      if (d < 2) c = flash ? COL_FLAME : COL_PAPER;
      else if (d < 5) c = flash ? COL_GLOW : COL_TEAL;
      else {
        // tongues of flame rising from the bright base, swaying as they go, thinning with height
        int wy = y + camY;
        int sway = sine8((wy * 3 + f * 3) & 255) * 24 / 127;
        int tongue = sine8((wx * 5 + sway * 8 + f) & 255) + 140 - d * 3;
        int heat = tongue + bayer(x, y) * 6;
        c = heat > 230 ? COL_TEAL : heat > 160 ? COL_MIST : COL_NIGHT;
      }
      plot(&TOP, x, y, c);
    }
  }
  if (grown < 200) return;
  int hx, hy;
  heroPixel(&hx, &hy);
  for (int i = 0; i < MAX_EYES; i++) {
    // they open one by one as it forms, and close as dawn takes it
    int lid = b->blink[i] < 6 ? 2 : b->blink[i] < 10 ? 1 : 0;
    if (game.state == STATE_REVEAL) {
      int t = (int)game.stateTimer - REVEAL_UP - 100 - i * 9;
      lid = t < 0 ? 2 : t < 8 ? 1 : lid;
    }
    if (game.state == STATE_DAWN) lid = 2;
    int ex = EYE_X[i] + wobble(140, 2, i * 40), ey = oy + EYE_Y[i] + wobble(110, 1, i * 25);
    int dx = hx - ex, dy = hy - ey;
    int lookX = dx > 40 ? 1 : dx < -40 ? -1 : 0, lookY = dy > 60 ? 1 : 0;
    drawEye(sx(ex), sy(ey), EYE_W[i], lid, lookX, lookY, i == 0 && b->gazeTimer > 0);
  }
  // its mouth, open to breathe in or to blow
  int open = 0;
  if (b->snuffTimer > 0) open = b->snuffTimer < SNUFF_WARN ? b->snuffTimer / 6 : (SNUFF_END - b->snuffTimer) / 3;
  if (b->inhaleTimer > 0) open = b->inhaleTimer < 20 ? b->inhaleTimer / 3 : b->inhaleTimer > INHALE_FRAMES - 20 ? (INHALE_FRAMES - b->inhaleTimer) / 3 : 7;
  if (open > 0) {
    int mx, my;
    bossMouth(&mx, &my);
    ellipse(&TOP, sx(mx), sy(my), open * 2 + 4, open + 2, COL_RED, 16);
    ellipse(&TOP, sx(mx), sy(my), open * 2 + 2, open, COL_INK, 16);
  }
}

static void drawAttacks(void) {
  const Boss *b = &game.boss;
  if (b->armActive) {
    int lane = b->armLane;
    if (b->armTimer < ARM_WARN) {
      // the warning: the lane smoulders, quicker as it comes
      int beat = b->armTimer < ARM_WARN / 2 ? 16 : 8;
      if ((b->armTimer / (beat / 2)) & 1) {
        if (b->armRow) ditherRect(&TOP, sx(0), sy(lane * TILE), TOP_W, TILE, COL_RED, game.frame & 1);
        else ditherRect(&TOP, sx(lane * TILE), sy(ARENA_TOP * TILE), TILE, (GRID_H - ARENA_TOP) * TILE, COL_RED, game.frame & 1);
      }
    } else {
      int reach = bossArmReach();
      for (int k = 0; k < reach; k++) {
        int x, y;
        if (b->armRow) {
          x = tileCentreX(b->armFromStart ? k : GRID_W - 1 - k);
          y = tileCentreY(lane);
        } else {
          x = tileCentreX(lane);
          y = tileCentreY(ARENA_TOP + k);
        }
        const Image8 *img = ember[(game.frame / 4 + k) % EMBER_FRAMES];
        drawImage(&TOP, img, sx(x) - 4 + wobble(20, 2, k * 7), sy(y) - 6, 0, 0);
        drawImage(&TOP, img, sx(x) - 3 - wobble(24, 2, k * 5), sy(y) - 1, 0, 0);
      }
    }
  }
  for (int i = 0; i < MAX_EMBERS; i++) {
    const Ember *e = &b->embers[i];
    if (!e->active) continue;
    int x = sx(tileCentreX(e->x)), y = sy(tileCentreY(e->y));
    if (e->timer < EMBER_FALL) {
      // its shadow grows as it falls
      int r = 2 + e->timer * 5 / EMBER_FALL;
      ellipse(&TOP, x, y + 3, r + 1, r / 2 + 1, COL_RED, 6 + e->timer * 8 / EMBER_FALL);
      int drop = (EMBER_FALL - e->timer) * 4;
      if (drop < 140) drawImage(&TOP, ember[e->timer / 4 % EMBER_FRAMES], x - 4, y - 9 - drop, 0, 0);
    } else {
      drawImage(&TOP, ember[(game.frame / 3 + i) % EMBER_FRAMES], x - 4, y - 8 + wobble(16, 1, i * 3), 0, 0);
    }
  }
  for (int i = 0; i < MAX_SHED; i++) {
    const Shed *s = &b->shed[i];
    if (!s->active) continue;
    int tx = tileCentreX(s->x), ty = tileCentreY(s->y);
    if (s->age < SHED_ARC) {
      // an arc down from the mouth
      int x = s->fromX + (tx - s->fromX) * s->age / SHED_ARC;
      int y = s->fromY + (ty - s->fromY) * s->age / SHED_ARC - (s->age * (SHED_ARC - s->age)) / 6;
      drawWisp(x, y, i, false);
    } else if (s->life > 2 * FPS || (game.frame & 4)) {
      drawWisp(tx, ty, i, false);
    }
  }
}

// --- frames ------------------------------------------------------------------------------------

static void setCamera(void) {
  camX = 0;
  camY = game.cameraY;
  if (game.shake) {
    // jitter from the frame number, so drawing never touches the game's random numbers
    uint32_t h = game.frame * 2654435761u;
    camX = (int)((h >> 8) % 5) - 2;
    camY += (int)((h >> 16) % 5) - 2;
  }
}

void renderTop(void) {
  setCamera();
  sunrise = game.state == STATE_DAWN ? ease(0, 17, (int)game.stateTimer - 30, 200) : 0;
  gatherLights();
  lightResolve(0, TOP_H);
  drawGround();
  if (game.bossActive || game.state == STATE_REVEAL || game.state == STATE_DAWN) drawBoss();
  drawLamps();
  if (!game.bossActive) drawShrine();
  if (game.bossActive && game.state != STATE_DAWN) drawAttacks();
  bool upFacing = game.hero.facing == DIR_UP;
  if (upFacing) drawHero();
  drawLine();
  if (!upFacing) drawHero();
  drawSparks();
}

/** title timings: the old man crosses the screen with his wisps, again and again */
#define TITLE_WALK 520

void renderTitle(void) {
  camX = camY = 0;
  sunrise = 0;
  lightBegin(LEVEL / 2);
  int t = (int)(game.frame % TITLE_WALK);
  int hx = -30 + t * (TOP_W + 140) / TITLE_WALK, hy = 206;
  lightAdd(hx, hy - 6, 54, LEVEL * 47 / 10, true);
  for (int i = 0; i < 4; i++) lightAdd(hx - 20 - i * 18, hy - 4, 18, LEVEL * 2, false);
  lightAdd(330, 186, 40, LEVEL * 46 / 10, true);
  lightResolve(0, TOP_H);
  // the sky, and the path along the bottom with the grove's edge behind it
  for (int y = 0; y < TOP_H; y++) {
    uint8_t *out = TOP.px + y * TOP_W;
    const uint8_t *levels = lightLevel + y * TOP_W;
    for (int x = 0; x < TOP_W; x++) {
      // the bottom of the sky, so the bamboo's crowns stand along the path
      if (y < 176) out[x] = img_sky.pixels[(y + TOP_H - 176) * TOP_W + x];
      else if (y < 192) out[x] = shade[levels[x]][wall_tiles[SIDE_S * WALL_VARIANTS + ((x >> 4) & 1)][(y - 176) * TILE + (x & 15)]];
      else out[x] = shade[levels[x]][floor_tiles[(y < 208 ? FLOOR_VARIANTS : 0) + ((x >> 4) + (y >> 4)) % 3][((y - 192) & 15) * TILE + (x & 15)]];
    }
  }
  drawImage(&TOP, lantern_lit[(game.frame / 20) % 2], 324, 179, 0, 0);
  drawImage(&TOP, &img_logo, (TOP_W - img_logo.width) / 2, 46 + wobble(240, 2, 0), 0, 0);
  for (int i = 3; i >= 0; i--) {
    int x = hx - 20 - i * 18, y = hy + 2 + wobble(48, 1, i * 11);
    const Image8 *img = wisp[((game.frame / 6) + i) % WISP_FRAMES];
    drawImage(&TOP, img, x - img->width / 2, y - img->height + 4, 0, 0);
  }
  const Image8 *img = hero_side[(game.frame / 7) % 4];
  drawImage(&TOP, img, hx - 7, hy - 13, 0, 0);
  line(&TOP, hx + 5, hy - 2, hx + 7, hy - 20, COL_BARK);
  const Image8 *f = pole_flame[(game.frame / 5) % POLE_FLAME_FRAMES];
  drawImage(&TOP, f, hx + 7 - f->width / 2, hy - 20 - f->height + 2, 0, 0);
  // once dawn has been seen, a wisp rests on the moon's edge, and the horizon is warmer
  if (game.dawnSeen) {
    const Image8 *w = wisp[(game.frame / 8) % WISP_FRAMES];
    drawImage(&TOP, w, 324, 18 + wobble(90, 1, 0), 0, 0);
    for (int x = 0; x < TOP_W; x++)
      if (bayer(x, 140) < 4) plot(&TOP, x, 140 + (x & 1), COL_GLOW);
  }
}
