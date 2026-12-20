// the thing the wisps became: it hangs over the arena and attacks while dawn comes on. dawn comes
// by itself, slowly; a line of wisps walked into a lit lamp fires its light at the boss and brings
// dawn on faster. its attacks unlock as dawn nears: the sweep and the embers, then the snuff and the
// gaze, then the breath in.
#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "assets.h"
#include "audio.h"
#include "cart.h"
#include "game.h"

#define BOSS (game.boss)

/** dawn from waiting alone takes four minutes */
#define DAWN_PER_FRAME (DAWN_FULL / (240 * FPS))
/** a delivery of n wisps brings dawn on by n² of these */
#define DAWN_PER_SQUARE 4000

/** a shed wisp waits this long to be picked up */
enum { SHED_LIFE = 11 * FPS };

static int rnd(int n) {
  return rngBelow(&game.rng, n);
}

int bossPhase(void) {
  return BOSS.dawn < DAWN_FULL / 3 ? 0 : BOSS.dawn < DAWN_FULL * 2 / 3 ? 1 : 2;
}

int bossOffsetY(void) {
  if (game.state != STATE_REVEAL) return 0;
  int t = (int)game.stateTimer;
  // it comes down out of the top of the sky while the camera is up there, then settles over the arena
  if (t < REVEAL_FORMED) return ease(-TOP_H - 90, -TOP_H + 70, t - REVEAL_UP, REVEAL_DESCEND);
  return ease(-TOP_H + 70, 0, t - REVEAL_FORMED, REVEAL_DOWN - REVEAL_FORMED);
}

void bossMouth(int *x, int *y) {
  *x = 200;
  *y = 46 + bossOffsetY();
}

void bossBegin(void) {
  memset(&BOSS, 0, sizeof(BOSS));
  // a grace period to find his feet before the first attack
  BOSS.nextAttack = 6 * FPS;
  BOSS.nextShed = 40;
  for (int i = 0; i < MAX_EYES; i++) BOSS.blink[i] = (uint8_t)rnd(200);
}

static bool emberAt(int x, int y) {
  for (int i = 0; i < MAX_EMBERS; i++)
    if (BOSS.embers[i].active && BOSS.embers[i].x == x && BOSS.embers[i].y == y) return true;
  return false;
}

static bool lampFrontAt(int x, int y) {
  for (int i = 0; i < game.lampCount; i++)
    if (game.lamps[i].x == x && game.lamps[i].y + 1 == y) return true;
  return false;
}

// --- attacks ----------------------------------------------------------------------------------

static void startArm(void) {
  BOSS.armActive = true;
  BOSS.armTimer = 0;
  // mostly the lane he's in
  BOSS.armRow = rnd(2) == 0;
  bool his = rnd(100) < 70;
  if (BOSS.armRow) {
    BOSS.armLane = (int8_t)(his ? game.hero.ty : ARENA_TOP + 1 + rnd(GRID_H - ARENA_TOP - 2));
    BOSS.armFromStart = rnd(2) == 0;
  } else {
    BOSS.armLane = (int8_t)(his ? game.hero.tx : 1 + rnd(GRID_W - 2));
    BOSS.armFromStart = true;
  }
  sfxPlay(SFX_WARN);
}

/** how many tiles of the lane the arm covers now, from its start */
static int armReach(void) {
  int t = BOSS.armTimer - ARM_WARN;
  if (t < 0) return 0;
  int length = BOSS.armRow ? GRID_W : GRID_H - ARENA_TOP;
  if (t >= ARM_PASS) return length;
  return length * t / ARM_PASS + 1;
}

static void startEmbers(void) {
  int want = 5 + 2 * bossPhase();
  // the first volley is a warning shot: nothing lands on him or beside him
  bool first = BOSS.volleys++ == 0;
  for (int k = 0, tries = 0; k < want && tries < 200; tries++) {
    // around him, and after the first volley one right where he is
    int x = game.hero.tx + rnd(9) - 4, y = game.hero.ty + rnd(7) - 3;
    if (k == 0 && !first) {
      x = game.hero.tx;
      y = game.hero.ty;
    }
    if (first && abs(x - game.hero.tx) + abs(y - game.hero.ty) < 2) continue;
    if (!mazeOpen(&game.maze, x, y) || emberAt(x, y)) continue;
    for (int i = 0; i < MAX_EMBERS; i++) {
      Ember *e = &BOSS.embers[i];
      if (e->active) continue;
      e->active = true;
      e->x = (int8_t)x;
      e->y = (int8_t)y;
      e->timer = (uint8_t)rnd(16);
      k++;
      break;
    }
  }
  sfxPlay(SFX_WARN);
}

static void startSnuff(void) {
  int left = 0, right = 0;
  for (int i = 0; i < game.lampCount; i++)
    if (game.lamps[i].state == LAMP_LIT) *(game.lamps[i].x < GRID_W / 2 ? &left : &right) += 1;
  BOSS.snuffLeft = left >= right;
  BOSS.snuffTimer = 1;
}

static void startGaze(void) {
  BOSS.gazeTimer = 1;
  sfxPlay(SFX_GAZE);
}

static void startInhale(void) {
  BOSS.inhaleTimer = 1;
  sfxPlay(SFX_INHALE);
}

static bool attacking(Attack a) {
  switch (a) {
    case ATTACK_ARM: return BOSS.armActive;
    case ATTACK_EMBERS:
      for (int i = 0; i < MAX_EMBERS; i++)
        if (BOSS.embers[i].active) return true;
      return false;
    case ATTACK_SNUFF: return BOSS.snuffTimer > 0;
    case ATTACK_GAZE: return BOSS.gazeTimer > 0;
    case ATTACK_INHALE: return BOSS.inhaleTimer > 0;
    default: return false;
  }
}

static void attack(void) {
  static const uint8_t unlocked[3] = { 2, 4, 5 };
  int n = unlocked[bossPhase()];
  Attack options[ATTACK_COUNT];
  int count = 0;
  for (int a = 0; a < n; a++)
    if (!attacking((Attack)a)) options[count++] = (Attack)a;
  if (!count) return;
  switch (options[rnd(count)]) {
    case ATTACK_ARM: startArm(); break;
    case ATTACK_EMBERS: startEmbers(); break;
    case ATTACK_SNUFF: startSnuff(); break;
    case ATTACK_GAZE: startGaze(); break;
    case ATTACK_INHALE: startInhale(); break;
    default: break;
  }
}

static void shed(void) {
  int hx = game.hero.tx, hy = game.hero.ty;
  for (int tries = 0; tries < 60; tries++) {
    int x = 1 + rnd(GRID_W - 2), y = ARENA_TOP + 1 + rnd(GRID_H - ARENA_TOP - 2);
    if (!mazeOpen(&game.maze, x, y) || abs(x - hx) + abs(y - hy) < 4 || lampFrontAt(x, y)) continue;
    for (int i = 0; i < MAX_SHED; i++) {
      Shed *s = &BOSS.shed[i];
      if (s->active) continue;
      int mx, my;
      bossMouth(&mx, &my);
      s->active = true;
      s->x = (int8_t)x;
      s->y = (int8_t)y;
      s->age = 0;
      s->life = SHED_LIFE;
      s->fromX = (int16_t)mx;
      s->fromY = (int16_t)my;
      sfxPlay(SFX_SHED);
      return;
    }
    return;
  }
}

// --- each frame -----------------------------------------------------------------------------------

static void updateAttacks(void) {
  if (BOSS.armActive) {
    BOSS.armTimer++;
    if (BOSS.armTimer == ARM_WARN) {
      sfxPlay(SFX_SWEEP);
      game.shake = 6;
    }
    if (BOSS.armTimer >= ARM_WARN + ARM_PASS + ARM_LINGER) BOSS.armActive = false;
  }
  bool landed = false;
  for (int i = 0; i < MAX_EMBERS; i++) {
    Ember *e = &BOSS.embers[i];
    if (!e->active) continue;
    e->timer++;
    if (e->timer == EMBER_FALL) landed = true;
    if (e->timer >= EMBER_FALL + EMBER_BURN) e->active = false;
  }
  if (landed) {
    sfxPlay(SFX_EMBER);
    game.shake = 4;
  }
  if (BOSS.snuffTimer > 0) {
    BOSS.snuffTimer++;
    if (BOSS.snuffTimer == SNUFF_WARN) {
      sfxPlay(SFX_GUST);
      game.shake = 8;
      for (int i = 0; i < game.lampCount; i++) {
        Lamp *l = &game.lamps[i];
        if ((l->x < GRID_W / 2) == BOSS.snuffLeft) l->state = LAMP_UNLIT;
      }
    }
    if (BOSS.snuffTimer >= SNUFF_END) BOSS.snuffTimer = 0;
  }
  if (BOSS.gazeTimer > 0 && ++BOSS.gazeTimer >= GAZE_FRAMES) BOSS.gazeTimer = 0;
  if (BOSS.inhaleTimer > 0 && ++BOSS.inhaleTimer >= INHALE_FRAMES) BOSS.inhaleTimer = 0;
  if (BOSS.inhaleTimer > 0 && (BOSS.clock & 1)) {
    // the draught towards it
    for (int k = 0; k < 3; k++) {
      int x = rnd(TOP_W), y = ARENA_TOP * TILE + rnd((GRID_H - ARENA_TOP) * TILE);
      for (int j = 0; j < MAX_SPARKS; j++)
        if (game.sparks[j].kind == SPARK_NONE) {
          Spark *s = &game.sparks[j];
          memset(s, 0, sizeof(*s));
          s->kind = SPARK_WIND;
          s->x = (int16_t)(x * 16);
          s->y = (int16_t)(y * 16);
          s->life = 40;
          break;
        }
    }
  }
}

void bossUpdate(void) {
  BOSS.clock++;
  BOSS.dawn += DAWN_PER_FRAME;
  if (BOSS.dawn >= DAWN_FULL) {
    BOSS.dawn = DAWN_FULL;
    gameDawn();
    return;
  }
  if (BOSS.hurt) BOSS.hurt--;
  for (int i = 0; i < MAX_EYES; i++)
    if (BOSS.blink[i]) BOSS.blink[i]--;
    else BOSS.blink[i] = (uint8_t)(120 + rnd(200));

  if (--BOSS.nextShed <= 0) {
    shed();
    BOSS.nextShed = (int16_t)(170 - 30 * bossPhase() + rnd(60));
  }
  for (int i = 0; i < MAX_SHED; i++) {
    Shed *s = &BOSS.shed[i];
    if (!s->active) continue;
    if (s->age < 255) s->age++;
    // the breath in drags them back up sooner
    int age = BOSS.inhaleTimer > 0 ? 3 : 1;
    s->life = (uint16_t)(s->life > age ? s->life - age : 0);
    if (!s->life) s->active = false;
  }

  if (--BOSS.nextAttack <= 0) {
    attack();
    static const int16_t gap[3] = { 200, 160, 120 };
    BOSS.nextAttack = (int16_t)(gap[bossPhase()] + rnd(60));
  }
  updateAttacks();
}

bool bossHits(int tx, int ty) {
  if (BOSS.armActive && BOSS.armTimer >= ARM_WARN) {
    int reach = armReach();
    if (BOSS.armRow && ty == BOSS.armLane) {
      int along = BOSS.armFromStart ? tx : GRID_W - 1 - tx;
      if (along < reach) return true;
    } else if (!BOSS.armRow && tx == BOSS.armLane) {
      if (ty - ARENA_TOP < reach) return true;
    }
  }
  // an ember only hurts as it lands; burning, it blocks the way (bossBurning)
  for (int i = 0; i < MAX_EMBERS; i++) {
    const Ember *e = &BOSS.embers[i];
    if (e->active && e->timer >= EMBER_FALL && e->timer < EMBER_FALL + EMBER_LAND && e->x == tx && e->y == ty) return true;
  }
  return false;
}

bool bossBurning(int tx, int ty) {
  for (int i = 0; i < MAX_EMBERS; i++) {
    const Ember *e = &BOSS.embers[i];
    if (e->active && e->timer >= EMBER_FALL && e->x == tx && e->y == ty) return true;
  }
  return false;
}

/** the gaze's direction now: it swings from his right across to his left */
float bossGazeAngle(void) {
  float t = (float)BOSS.gazeTimer / (float)GAZE_FRAMES;
  return 3.14159265f * (0.18f + 0.64f * t);
}

bool bossGazes(int x, int y) {
  if (BOSS.gazeTimer <= 20) return false;
  float dx = (float)(x - GAZE_X), dy = (float)(y - GAZE_Y);
  if (dx * dx + dy * dy > (float)(GAZE_REACH * GAZE_REACH)) return false;
  float a = bossGazeAngle();
  // the angle from the eye to the point, against the gaze's
  float px = dx, py = dy;
  float ca = cosf(a), sa = sinf(a);
  float along = px * ca + py * sa, across = -px * sa + py * ca;
  return along > 0 && (across < 0 ? -across : across) < along * GAZE_HALF * 1.05f;
}

void bossStrike(int lampIndex, int count) {
  const Lamp *l = &game.lamps[lampIndex];
  int mx, my;
  bossMouth(&mx, &my);
  // the line goes up into the light, and the light into the boss
  for (int i = count - 1; i >= 0; i--) {
    int x, y;
    wispPixel(i, &x, &y);
    for (int k = 0; k < MAX_SPARKS; k++) {
      Spark *s = &game.sparks[k];
      if (s->kind != SPARK_NONE) continue;
      memset(s, 0, sizeof(*s));
      s->kind = SPARK_BEAM;
      s->x = (int16_t)(x * 16);
      s->y = (int16_t)(y * 16);
      s->tx = (int16_t)(mx + rnd(81) - 40);
      s->ty = (int16_t)(my + rnd(21) - 10);
      s->life = (uint8_t)(24 + i);
      break;
    }
  }
  for (int k = 0; k < 6; k++)
    for (int j = 0; j < MAX_SPARKS; j++) {
      Spark *s = &game.sparks[j];
      if (s->kind != SPARK_NONE) continue;
      memset(s, 0, sizeof(*s));
      s->kind = SPARK_BEAM;
      s->x = (int16_t)(tileCentreX(l->x) * 16);
      s->y = (int16_t)(tileCentreY(l->y) * 16);
      s->tx = (int16_t)(mx + rnd(61) - 30);
      s->ty = (int16_t)my;
      s->life = (uint8_t)(20 + k * 3);
      break;
    }
  game.score += 20u * (uint32_t)(count * count);
  if (count > game.longestLine) game.longestLine = (uint8_t)count;
  game.guided = (uint16_t)(game.guided + count);
  BOSS.dawn += DAWN_PER_SQUARE * count * count;
  refillOil(count);
  BOSS.hurt = 40;
  BOSS.strikes++;
  BOSS.struckAt = BOSS.clock;
  game.lineLength = 0;
  game.shake = 12;
  sfxPlay(SFX_STRIKE);
}

/** the arm's reach now, in tiles from its start, for drawing */
int bossArmReach(void) {
  return armReach();
}
