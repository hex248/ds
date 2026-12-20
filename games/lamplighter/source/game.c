#include "game.h"

#include <stdlib.h>
#include <string.h>

#include "audio.h"
#include "cart.h"
#include "light.h"

Game game;

static const int DX[4] = { 1, -1, 0, 0 };
static const int DY[4] = { 0, 0, 1, -1 };

/** frames the dying takes before the next life */
#define DYING_FRAMES 100
/** frames a turn pressed early is remembered */
#define WANT_FRAMES 14
/** how fast a gap in the line closes, in fine units a frame */
#define LAG_CLOSE 24

static inline int opposite(int d) {
  return d < 0 ? d : d ^ 1;
}

static int rnd(int n) {
  return rngBelow(&game.rng, n);
}

float gameRamp(void) {
  int g = game.guided > WISPS_TO_BOSS ? WISPS_TO_BOSS : game.guided;
  return (float)g / (float)WISPS_TO_BOSS;
}

/** fine units a frame: 4 tiles a second, up to 6.6 by the boss */
static int heroSpeed(void) {
  if (game.bossActive) return 24;
  return 17 + (int)(11.0f * gameRamp());
}

static int lampBurnFrames(void) {
  if (game.bossActive) return 40 * FPS;
  return (int)((22.0f - 11.0f * gameRamp()) * FPS);
}

static int oilDrainPerFrame(void) {
  float seconds = game.bossActive ? 26.0f : 30.0f - 12.0f * gameRamp();
  return (int)((float)OIL_FULL / (seconds * FPS));
}

int heroLightRadius(void) {
  return 28 + (int)((int64_t)44 * game.oil / OIL_FULL);
}

int lampRadius(const Lamp *lamp) {
  if (lamp->state != LAMP_LIT || !lamp->burnMax) return 0;
  return 30 + 34 * lamp->burn / lamp->burnMax;
}

bool heroInLanternLight(void) {
  int hx, hy;
  heroPixel(&hx, &hy);
  for (int i = 0; i < game.lampCount; i++) {
    const Lamp *l = &game.lamps[i];
    int r = lampRadius(l) * 7 / 10;
    int dx = hx - tileCentreX(l->x), dy = hy - (tileCentreY(l->y) + 4);
    if (r && dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

// --- sparks ---------------------------------------------------------------------------------

static Spark *spark(SparkKind kind, int x, int y, int life) {
  Spark *s = &game.sparks[0];
  for (int i = 0; i < MAX_SPARKS; i++) {
    if (game.sparks[i].kind == SPARK_NONE) {
      s = &game.sparks[i];
      break;
    }
    if (game.sparks[i].age > s->age) s = &game.sparks[i];
  }
  memset(s, 0, sizeof(*s));
  s->kind = (uint8_t)kind;
  s->x = (int16_t)(x * 16);
  s->y = (int16_t)(y * 16);
  s->life = (uint8_t)life;
  return s;
}

static void motes(int x, int y, int n) {
  for (int i = 0; i < n; i++) {
    Spark *s = spark(SPARK_MOTE, x + rnd(9) - 4, y + rnd(7) - 3, 24 + rnd(24));
    s->vx = (int16_t)(rnd(13) - 6);
    s->vy = (int16_t)(-6 - rnd(10));
  }
}

static void updateSparks(void) {
  int mx, my;
  bossMouth(&mx, &my);
  for (int i = 0; i < MAX_SPARKS; i++) {
    Spark *s = &game.sparks[i];
    if (s->kind == SPARK_NONE) continue;
    s->age++;
    switch (s->kind) {
      case SPARK_SOUL:
        // to the shrine, then up and away
        if (s->age < 26) {
          s->x += (int16_t)((s->tx * 16 - s->x) / 6);
          s->y += (int16_t)((s->ty * 16 - s->y) / 6);
        } else {
          s->vy -= 2;
          s->y += s->vy;
          s->x += (int16_t)((s->age & 8) ? 3 : -3);
        }
        break;
      case SPARK_BEAM:
        s->x += (int16_t)((s->tx * 16 - s->x) / 4);
        s->y += (int16_t)((s->ty * 16 - s->y) / 4);
        break;
      case SPARK_WIND:
        s->x += (int16_t)((mx * 16 - s->x) / 10);
        s->y += (int16_t)((my * 16 - s->y) / 10);
        break;
      case SPARK_SCATTER:
        s->x += s->vx;
        s->y += s->vy;
        s->vx = (int16_t)(s->vx * 15 / 16);
        s->vy = (int16_t)(s->vy * 15 / 16 - 1);
        break;
      default:
        s->x += s->vx;
        s->y += s->vy;
        break;
    }
    if (s->age >= s->life) s->kind = SPARK_NONE;
  }
}

// --- the line -------------------------------------------------------------------------------------

void heroPixel(int *x, int *y) {
  const Hero *h = &game.hero;
  int px = tileCentreX(h->tx) * FINE, py = tileCentreY(h->ty) * FINE;
  if (h->dir >= 0) {
    px += DX[h->dir] * h->progress;
    py += DY[h->dir] * h->progress;
  }
  *x = px / FINE;
  *y = py / FINE;
}

/** a point along the path behind the hero, `back` fine units from him */
static void trailPoint(int back, int *x, int *y) {
  const Hero *h = &game.hero;
  int hx, hy;
  heroPixel(&hx, &hy);
  int fx = hx * FINE, fy = hy * FINE;
  // first back to the centre of the tile he's leaving
  int cx = tileCentreX(h->tx) * FINE, cy = tileCentreY(h->ty) * FINE;
  int first = h->dir >= 0 ? h->progress : 0;
  if (back <= first) {
    *x = (fx + (cx - fx) * back / (first ? first : 1)) / FINE;
    *y = (fy + (cy - fy) * back / (first ? first : 1)) / FINE;
    return;
  }
  back -= first;
  int k = back / TILE_FINE, f = back % TILE_FINE;
  if (k >= MAX_LINE + 1) {
    k = MAX_LINE;
    f = TILE_FINE;
  }
  int ax = k == 0 ? h->tx : game.trail[k - 1][0], ay = k == 0 ? h->ty : game.trail[k - 1][1];
  int bx = game.trail[k][0], by = game.trail[k][1];
  int px = tileCentreX(ax) * FINE + (tileCentreX(bx) - tileCentreX(ax)) * f * FINE / TILE_FINE;
  int py = tileCentreY(ay) * FINE + (tileCentreY(by) - tileCentreY(ay)) * f * FINE / TILE_FINE;
  *x = px / FINE;
  *y = py / FINE;
}

void wispPixel(int i, int *x, int *y) {
  const Wisp *w = &game.line[i];
  trailPoint((i + 1) * TILE_FINE + w->lag, x, y);
  // a wisp that's just woken flies to its place
  const int fly = 24;
  if (w->age < fly) {
    int t = w->age * 256 / fly;
    t = t * (512 - t) / 256;
    *x = w->fromX + (*x - w->fromX) * t / 256;
    *y = w->fromY + (*y - w->fromY) * t / 256;
  }
}

static void addWisp(int lamp, int fromX, int fromY) {
  if (game.lineLength >= MAX_LINE) return;
  Wisp *w = &game.line[game.lineLength++];
  memset(w, 0, sizeof(*w));
  w->lamp = (int8_t)lamp;
  w->fromX = (int16_t)fromX;
  w->fromY = (int16_t)fromY;
  sfxPluck(game.lineLength);
}

/** a wisp leaves the line where it is; those behind close the gap */
static void removeWisp(int i, SparkKind kind) {
  int x, y;
  wispPixel(i, &x, &y);
  spark(kind, x, y, 34);
  for (int j = i; j + 1 < game.lineLength; j++) {
    game.line[j] = game.line[j + 1];
    game.line[j].lag += TILE_FINE;
  }
  game.lineLength--;
}

static void pushTrail(int x, int y) {
  memmove(game.trail[1], game.trail[0], sizeof(game.trail) - sizeof(game.trail[0]));
  game.trail[0][0] = (int8_t)x;
  game.trail[0][1] = (int8_t)y;
}

static void resetTrail(void) {
  for (int i = 0; i < MAX_LINE + 2; i++) {
    game.trail[i][0] = game.hero.tx;
    game.trail[i][1] = game.hero.ty;
  }
}

/** true if stepping onto x, y runs into the line, once it has moved up behind him */
static bool lineAt(int x, int y) {
  for (int i = 0; i + 1 < game.lineLength; i++)
    if (game.trail[i][0] == x && game.trail[i][1] == y) return true;
  return false;
}

// --- placing things --------------------------------------------------------------------------

static bool lampFront(int x, int y) {
  for (int i = 0; i < game.lampCount; i++)
    if (game.lamps[i].x == x && game.lamps[i].y + 1 == y) return true;
  return false;
}

static void placeLamps(int want, int top) {
  int8_t cand[GRID_W * GRID_H][2];
  int n = 0;
  for (int y = top; y < GRID_H - 1; y++)
    for (int x = 1; x < GRID_W - 1; x++)
      if (game.maze.cell[y][x] == CELL_WALL && mazeOpen(&game.maze, x, y + 1)) {
        cand[n][0] = (int8_t)x;
        cand[n][1] = (int8_t)y;
        n++;
      }
  // shuffled, then taken greedily while they keep their distance; closer if there aren't enough
  for (int i = n - 1; i > 0; i--) {
    int j = rnd(i + 1);
    int8_t tx = cand[i][0], ty = cand[i][1];
    cand[i][0] = cand[j][0];
    cand[i][1] = cand[j][1];
    cand[j][0] = tx;
    cand[j][1] = ty;
  }
  game.lampCount = 0;
  for (int spacing = 7; spacing >= 2 && game.lampCount < want; spacing--)
    for (int i = 0; i < n && game.lampCount < want; i++) {
      bool ok = true;
      for (int k = 0; k < game.lampCount && ok; k++)
        if (abs(game.lamps[k].x - cand[i][0]) + abs(game.lamps[k].y - cand[i][1]) < spacing) ok = false;
      if (!ok) continue;
      Lamp *l = &game.lamps[game.lampCount++];
      memset(l, 0, sizeof(*l));
      l->x = cand[i][0];
      l->y = cand[i][1];
    }
}

/** the shrine moves somewhere well away from him */
static void moveShrine(void) {
  static uint8_t dist[GRID_H][GRID_W];
  mazeDistances(&game.maze, game.hero.tx, game.hero.ty, dist);
  int far = 0;
  for (int y = 0; y < GRID_H; y++)
    for (int x = 0; x < GRID_W; x++)
      if (dist[y][x] != 255 && dist[y][x] > far) far = dist[y][x];
  int8_t cand[GRID_W * GRID_H][2];
  int n = 0;
  for (int y = 0; y < GRID_H; y++)
    for (int x = 0; x < GRID_W; x++)
      if (dist[y][x] != 255 && dist[y][x] * 10 >= far * 7 && !lampFront(x, y)) {
        cand[n][0] = (int8_t)x;
        cand[n][1] = (int8_t)y;
        n++;
      }
  if (!n) return;
  int pick = rnd(n);
  game.shrineX = cand[pick][0];
  game.shrineY = cand[pick][1];
}

static void placeHero(int x, int y) {
  Hero *h = &game.hero;
  memset(h, 0, sizeof(*h));
  h->tx = (int8_t)x;
  h->ty = (int8_t)y;
  h->dir = DIR_NONE;
  h->want = DIR_NONE;
  h->facing = DIR_DOWN;
  resetTrail();
}

/** a path tile near the bottom middle, to start or come back on */
static void bottomMiddle(int *x, int *y) {
  for (int r = 0; r < GRID_W; r++)
    for (int yy = GRID_H - 2; yy > 0; yy--)
      for (int s = -1; s <= 1; s += 2) {
        int xx = GRID_W / 2 + s * r;
        if (mazeOpen(&game.maze, xx, yy)) {
          *x = xx;
          *y = yy;
          return;
        }
      }
  *x = 1;
  *y = GRID_H - 2;
}

// --- a run ------------------------------------------------------------------------------------

void gameReset(GameState state) {
  uint32_t best = game.best, fastest = game.fastestDawn, frame = game.frame, rng = game.rng;
  bool dawnSeen = game.dawnSeen;
  memset(&game, 0, sizeof(game));
  game.best = best;
  game.fastestDawn = fastest;
  game.dawnSeen = dawnSeen;
  game.frame = frame;
  game.rng = rng ? rng : 0x1a2b3c4du;
  game.state = state;
}

void gameStart(void) {
  gameReset(STATE_PLAY);
  game.seed = rngNext(&game.rng) ^ game.frame * 2654435761u;
  game.rng = game.seed;
  mazeGrove(&game.maze, &game.rng);
  placeLamps(12, 0);
  int x, y;
  bottomMiddle(&x, &y);
  placeHero(x, y);
  moveShrine();
  game.oil = OIL_FULL;
  game.lives = LIVES;
  musicPlay(MUSIC_NIGHT);
  musicVolume(60);
  sfxPlay(SFX_START);
}

static void die(Cause cause) {
  if (game.state != STATE_PLAY) return;
  game.state = STATE_DYING;
  game.stateTimer = 0;
  game.cause = (uint8_t)cause;
  for (int i = game.lineLength - 1; i >= 0; i--) {
    int x, y;
    wispPixel(i, &x, &y);
    Spark *s = spark(SPARK_SCATTER, x, y, 50);
    s->vx = (int16_t)(rnd(41) - 20);
    s->vy = (int16_t)(rnd(41) - 26);
    if (game.line[i].lamp >= 0) game.lamps[game.line[i].lamp].state = LAMP_UNLIT;
  }
  game.lineLength = 0;
  game.shake = cause == CAUSE_DARK ? 0 : 10;
  sfxPlay(cause == CAUSE_DARK ? SFX_DARK : cause == CAUSE_LINE ? SFX_BUMP : SFX_HURT);
  musicVolume(25);
}

static void respawn(void) {
  int x, y;
  if (game.bossActive) bottomMiddle(&x, &y);
  else {
    x = game.shrineX;
    y = game.shrineY;
  }
  placeHero(x, y);
  game.hero.safe = game.bossActive ? 2 * FPS : 0;
  game.oil = OIL_FULL;
  game.state = STATE_PLAY;
  musicVolume(60);
}

static void startReveal(void) {
  game.state = STATE_REVEAL;
  game.stateTimer = 0;
  game.shake = 30;
  musicStop();
  sfxPlay(SFX_RUMBLE);
}

void refillOil(int wisps) {
  game.oil += OIL_FULL * 2 / 5 + OIL_FULL * 6 / 100 * wisps;
  if (game.oil > OIL_FULL) game.oil = OIL_FULL;
}

/** he walks into the shrine with his line: the souls go home */
static void cashIn(void) {
  int n = game.lineLength;
  for (int i = n - 1; i >= 0; i--) {
    int x, y;
    wispPixel(i, &x, &y);
    Spark *s = spark(SPARK_SOUL, x, y, 70 + i * 2);
    s->tx = (int16_t)tileCentreX(game.shrineX);
    s->ty = (int16_t)(tileCentreY(game.shrineY) - 4);
    if (game.line[i].lamp >= 0) {
      Lamp *l = &game.lamps[game.line[i].lamp];
      l->state = LAMP_UNLIT;
      l->burn = 0;
    }
  }
  game.lineLength = 0;
  game.score += 10u * (uint32_t)(n * n);
  game.guided = (uint16_t)(game.guided + n);
  if (n > game.longestLine) game.longestLine = (uint8_t)n;
  refillOil(n);
  game.shrineFlare = 1;
  sfxPlay(SFX_CASH);
  if (game.guided >= WISPS_TO_BOSS) startReveal();
  else moveShrine();
}

/** he's reached the middle of a tile */
static void arrive(void) {
  Hero *h = &game.hero;
  game.seen[h->ty][h->tx] = SEEN_FULL;
  for (int i = 0; i < game.lampCount; i++) {
    Lamp *l = &game.lamps[i];
    if (l->x != h->tx || l->y + 1 != h->ty) continue;
    if (l->state == LAMP_UNLIT) {
      l->state = LAMP_LIT;
      l->burn = l->burnMax = (uint16_t)lampBurnFrames();
      sfxPlay(SFX_LIGHT);
      motes(tileCentreX(l->x), tileCentreY(l->y), 6);
      if (!game.bossActive) addWisp(i, tileCentreX(l->x), tileCentreY(l->y) + 2);
    } else if (game.bossActive && game.lineLength > 0) {
      bossStrike(i, game.lineLength);
    }
  }
  if (game.bossActive) {
    for (int i = 0; i < MAX_SHED; i++) {
      Shed *s = &game.boss.shed[i];
      if (!s->active || s->x != h->tx || s->y != h->ty || s->age < 30) continue;
      s->active = false;
      addWisp(-1, tileCentreX(s->x), tileCentreY(s->y));
    }
  } else if (h->tx == game.shrineX && h->ty == game.shrineY && game.lineLength > 0) {
    cashIn();
  }
}

static bool canGo(int d) {
  const Hero *h = &game.hero;
  if (d < 0) return false;
  if (game.lineLength > 0 && h->moving && d == opposite(h->dir)) return false;
  int x = h->tx + DX[d], y = h->ty + DY[d];
  if (game.bossActive && bossBurning(x, y)) return false;
  return mazeOpen(&game.maze, x, y);
}

/** at the middle of a tile: the turn he asked for, or on the way he was going, or stop */
static void choose(void) {
  Hero *h = &game.hero;
  int d = DIR_NONE;
  if (h->wantTimer && canGo(h->want)) d = h->want;
  else if (h->moving && canGo(h->dir)) d = h->dir;
  // standing still with a line, he can't walk back into it either
  if (!h->moving && d >= 0 && game.lineLength > 0 && game.trail[0][0] == h->tx + DX[d] &&
      game.trail[0][1] == h->ty + DY[d])
    d = DIR_NONE;
  if (d < 0) {
    h->moving = false;
    return;
  }
  h->dir = (int8_t)d;
  h->facing = (int8_t)d;
  h->moving = true;
  h->doomed = lineAt(h->tx + DX[d], h->ty + DY[d]);
}

static void readInput(uint32_t held, uint32_t pressed) {
  Hero *h = &game.hero;
  static const uint32_t keys[4] = { CART_KEY_RIGHT, CART_KEY_LEFT, CART_KEY_DOWN, CART_KEY_UP };
  for (int d = 0; d < 4; d++)
    if (pressed & keys[d]) {
      h->want = (int8_t)d;
      h->wantTimer = WANT_FRAMES;
    }
  if (h->want >= 0 && (held & keys[h->want])) {
    if (h->wantTimer < 2) h->wantTimer = 2;
  } else if (h->wantTimer) {
    h->wantTimer--;
  }
}

static void moveHero(void) {
  Hero *h = &game.hero;
  if (h->safe) h->safe--;
  if (!h->moving) {
    choose();
    if (!h->moving) return;
  }
  // with no line behind him he can turn straight round, mid-step
  if (game.lineLength == 0 && h->wantTimer && h->want == opposite(h->dir) && h->progress > 0) {
    h->tx = (int8_t)(h->tx + DX[h->dir]);
    h->ty = (int8_t)(h->ty + DY[h->dir]);
    h->progress = (int16_t)(TILE_FINE - h->progress);
    h->dir = h->want;
    h->facing = h->want;
    resetTrail();
  }
  int speed = heroSpeed();
  if (game.bossActive && game.boss.inhaleTimer > 0) {
    // the boss breathes in: walking towards it is easy, away hard
    if (h->dir == DIR_UP) speed = speed * 3 / 2;
    else if (h->dir == DIR_DOWN) speed = speed * 3 / 5;
  }
  h->walk++;
  while (speed > 0 && game.state == STATE_PLAY) {
    if (h->progress + speed < TILE_FINE) {
      h->progress = (int16_t)(h->progress + speed);
      if (h->doomed && h->progress >= TILE_FINE / 2) die(CAUSE_LINE);
      return;
    }
    speed -= TILE_FINE - h->progress;
    pushTrail(h->tx, h->ty);
    h->tx = (int8_t)(h->tx + DX[h->dir]);
    h->ty = (int8_t)(h->ty + DY[h->dir]);
    h->progress = 0;
    h->doomed = false;
    arrive();
    if (game.state != STATE_PLAY) return;
    choose();
    if (!h->moving) return;
  }
}

static void burnLamps(void) {
  for (int i = 0; i < game.lampCount; i++) {
    Lamp *l = &game.lamps[i];
    if (l->state != LAMP_LIT) continue;
    if (l->burn > 0) l->burn--;
    if ((game.frame & 15) == 0 && rnd(3) == 0) motes(tileCentreX(l->x), tileCentreY(l->y) - 2, 1);
    if (l->burn > 0) continue;
    l->state = LAMP_UNLIT;
    for (int w = 0; w < game.lineLength; w++)
      if (game.line[w].lamp == i) {
        removeWisp(w, SPARK_FADE);
        sfxPlay(SFX_FADE);
        break;
      }
  }
}

static void ageLine(void) {
  for (int i = 0; i < game.lineLength; i++) {
    Wisp *w = &game.line[i];
    if (w->age < 255) w->age++;
    if (w->lag > 0) w->lag = (int16_t)(w->lag > LAG_CLOSE ? w->lag - LAG_CLOSE : 0);
  }
}

static void burnOil(void) {
  int drain = oilDrainPerFrame();
  if (game.bossActive) {
    int x, y;
    heroPixel(&x, &y);
    if (bossGazes(x, y)) drain *= 5;
  }
  int before = game.oil;
  game.oil -= drain;
  if (before > OIL_FULL / 4 && game.oil <= OIL_FULL / 4) sfxPlay(SFX_LOW);
  if (game.oil <= 0) {
    game.oil = 0;
    die(CAUSE_DARK);
  }
}

/** lit tiles are remembered; the rest fade from memory, so the map can't be walked by alone */
static void see(void) {
  bool fade = game.frame % SEEN_STEP == 0;
  for (int y = 0; y < GRID_H; y++)
    for (int x = 0; x < GRID_W; x++) {
      if (lightAt(tileCentreX(x), tileCentreY(y) - game.cameraY) >= 2) game.seen[y][x] = SEEN_FULL;
      else if (fade && game.seen[y][x]) game.seen[y][x]--;
    }
}

static void updatePlay(uint32_t held, uint32_t pressed) {
  game.runFrames++;
  readInput(held, pressed);
  moveHero();
  if (game.state != STATE_PLAY) return;
  ageLine();
  burnLamps();
  burnOil();
  if (game.state != STATE_PLAY) return;
  if (game.bossActive) {
    bossUpdate();
    if (game.state == STATE_PLAY && !game.hero.safe) {
      int x, y;
      heroPixel(&x, &y);
      if (bossHits(x / 16, y / 16)) die(CAUSE_BOSS);
    }
  }
  if (game.shrineFlare) game.shrineFlare++;
  if (game.shrineFlare > 60) game.shrineFlare = 0;
  see();
}

// --- the reveal: the thirtieth wisp, and what the shrine had been feeding ----------------------

int ease(int from, int to, int t, int span) {
  if (t <= 0) return from;
  if (t >= span) return to;
  int u = t * 256 / span;
  int e = u < 128 ? 2 * u * u / 256 : 256 - (2 * (256 - u) * (256 - u)) / 256;
  return from + (to - from) * e / 256;
}

/** the bamboo burns back to an arena under the boss */
static void enterArena(void) {
  mazeArena(&game.maze, &game.rng);
  memset(game.seen, 0, sizeof(game.seen));
  placeLamps(6, ARENA_TOP);
  int x, y;
  bottomMiddle(&x, &y);
  placeHero(x, y);
  game.lineLength = 0;
  game.oil = OIL_FULL;
  game.bossActive = true;
  bossBegin();
}

static void updateReveal(void) {
  uint32_t t = game.stateTimer;
  if (t == REVEAL_RISE) {
    // the souls the shrine was keeping, all of them, go up
    for (int i = 0; i < 40; i++) {
      Spark *s = spark(SPARK_SCATTER, tileCentreX(game.shrineX) + rnd(9) - 4, tileCentreY(game.shrineY) - 6, 90);
      s->vx = (int16_t)(rnd(25) - 12);
      s->vy = (int16_t)(-30 - rnd(30));
    }
    game.shake = 20;
  }
  if (t >= REVEAL_RISE && t < REVEAL_UP) game.cameraY = (int16_t)ease(0, -TOP_H, (int)t - REVEAL_RISE, REVEAL_UP - REVEAL_RISE);
  if (t == REVEAL_UP + 90) {
    sfxPlay(SFX_ROAR);
    game.shake = 40;
  }
  if (t == REVEAL_FORMED) {
    enterArena();
    musicPlay(MUSIC_BOSS);
    musicVolume(60);
  }
  if (t > REVEAL_FORMED) game.cameraY = (int16_t)ease(-TOP_H, 0, (int)t - REVEAL_FORMED, REVEAL_DOWN - REVEAL_FORMED);
  if (t >= REVEAL_DOWN) {
    game.cameraY = 0;
    game.state = STATE_PLAY;
  }
}

// --- dawn ---------------------------------------------------------------------------------------

void gameSkipToDawn(void) {
  if (game.state == STATE_DAWN) return;
  if (game.state == STATE_TITLE || game.state == STATE_GAMEOVER) gameStart();
  if (!game.bossActive) enterArena();
  game.state = STATE_DAWN;
  game.stateTimer = 0;
  game.cameraY = 0;
  game.hero.moving = false;
  game.hero.facing = DIR_UP;
  musicPlay(MUSIC_DAWN);
}

/** the boss is beaten: the record, then the morning */
void gameDawn(void) {
  game.score += 5000u + 2500u * game.lives;
  uint32_t seconds = game.runFrames / FPS;
  if (!game.fastestDawn || seconds < game.fastestDawn) game.fastestDawn = seconds;
  game.dawnSeen = true;
  gameRunEnded();
  game.state = STATE_DAWN;
  game.stateTimer = 0;
  game.lineLength = 0;
  game.hero.moving = false;
  game.hero.facing = DIR_UP;
  sfxPlay(SFX_DAWN);
  musicPlay(MUSIC_DAWN);
}

static void updateDawn(void) {
  int mx, my;
  bossMouth(&mx, &my);
  // the boss comes apart into wisps, at rest at last, rising into the morning
  if (game.stateTimer < 200 && (game.stateTimer & 1) == 0) {
    Spark *s = spark(SPARK_SCATTER, mx + rnd(161) - 80, my + rnd(41) - 30, 90);
    s->vx = (int16_t)(rnd(17) - 8);
    s->vy = (int16_t)(-10 - rnd(20));
  }
}

// --- each frame -----------------------------------------------------------------------------------

void gameUpdate(uint32_t held, uint32_t pressed) {
  game.frame++;
  game.stateTimer++;
  if (game.shake) game.shake--;
  switch (game.state) {
    case STATE_PLAY:
      updatePlay(held, pressed);
      break;
    case STATE_DYING:
      ageLine();
      burnLamps();
      if (game.stateTimer >= DYING_FRAMES) {
        game.lives--;
        if (game.lives == 0) {
          game.state = STATE_GAMEOVER;
          game.stateTimer = 0;
          gameRunEnded();
          musicPlay(MUSIC_GAMEOVER);
          musicVolume(60);
        } else {
          respawn();
        }
      }
      break;
    case STATE_REVEAL:
      updateReveal();
      break;
    case STATE_DAWN:
      updateDawn();
      break;
    default:
      break;
  }
  updateSparks();
}
