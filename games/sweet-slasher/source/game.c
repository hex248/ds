// sweet slasher: the simulation. no drawing happens here.
#include "game.h"

#include <math.h>
#include <string.h>

#include "audio.h"
#include "core.h"
#include "fixed.h"

Game game;
Registry registry;

const EnemyKind DEX_ORDER[DEX_SIZE] = {
  ENEMY_GUMMY,  ENEMY_JELLY,   ENEMY_BONBON, ENEMY_FIZZ,       ENEMY_GUMBALL,  ENEMY_CORN,   ENEMY_SPRINKLE,
  ENEMY_MACARON, ENEMY_CAKE,   ENEMY_KING,   ENEMY_FLOSS,      ENEMY_JAWBREAKER, ENEMY_LICORICE, ENEMY_BLOWER,
};

int dexSeenCount(void) {
  int n = 0;
  for (int i = 0; i < DEX_SIZE; i++) n += (registry.seen >> DEX_ORDER[i]) & 1;
  return n;
}

/** the candydex entry a kind is filed under */
static EnemyKind dexKind(EnemyKind kind) {
  return kind == ENEMY_LICORICE_BODY ? ENEMY_LICORICE : kind;
}

/** notes a kind as seen; only real runs count, not the title's attract mode */
static void markSeen(EnemyKind kind) {
  if (game.state != STATE_PLAY) return;
  uint32_t bit = 1u << dexKind(kind);
  if (registry.seen & bit) return;
  registry.seen |= bit;
  if (game.newSeen < 255) game.newSeen++;
}

// --- small helpers ----------------------------------------------------------------

static uint32_t rngState = 0x2f6b1c3d;

uint32_t gameRngState(void) {
  return rngState;
}

void gameSetRngState(uint32_t state) {
  rngState = state ? state : 0x2f6b1c3d;
}

static uint32_t rng(void) {
  rngState ^= rngState << 13;
  rngState ^= rngState >> 17;
  rngState ^= rngState << 5;
  return rngState;
}

static int rngRange(int n) {
  return (int)(rng() % (uint32_t)n);
}

static int32_t absi(int32_t v) {
  return v < 0 ? -v : v;
}

static int mini(int a, int b) {
  return a < b ? a : b;
}

/** distance in whole pixels between two fixed-point offsets */
static int32_t lengthPx(int32_t dx, int32_t dy) {
  int32_t x = FROM_FIX(dx);
  int32_t y = FROM_FIX(dy);
  return (int32_t)isqrt((uint32_t)(x * x + y * y));
}

uint32_t seconds(void) {
  return game.frames / 60;
}

static int minutes(void) {
  return (int)seconds() / 60;
}

// --- enemy stats ------------------------------------------------------------------

typedef struct {
  /** hit points at the start, and added each minute */
  int16_t hp, hpPerMinute;
  /** chase speed, fixed point pixels per frame */
  int16_t speed;
  /** damage on touching pip, before armour and the per-minute rise */
  uint8_t bite;
  /** body radius in pixels, for hits and touches */
  uint8_t radius;
  /** xp dropped when popped */
  uint8_t gem;
} EnemyStats;

static const EnemyStats stats[ENEMY_KINDS] = {
  [ENEMY_GUMMY] = { 8, 6, 108, 6, 5, 1 },
  [ENEMY_JELLY] = { 26, 12, 158, 10, 5, 4 },
  [ENEMY_BONBON] = { 22, 9, 92, 12, 5, 3 },
  // slow, so a crowd of them can still be caught
  [ENEMY_CORN] = { 14, 6, 70, 6, 5, 3 },
  [ENEMY_GUMBALL] = { 34, 12, 84, 8, 6, 2 },
  [ENEMY_FIZZ] = { 12, 6, 125, 4, 5, 2 },
  [ENEMY_MACARON] = { 20, 9, 0, 8, 5, 3 },
  [ENEMY_FLOSS] = { 16, 7, 45, 4, 6, 3 },
  [ENEMY_JAWBREAKER] = { 30, 12, 60, 12, 6, 5 },
  [ENEMY_LICORICE] = { 40, 16, 115, 10, 5, 6 },
  [ENEMY_LICORICE_BODY] = { 1, 0, 0, 8, 5, 1 },
  [ENEMY_BLOWER] = { 18, 8, 60, 6, 5, 3 },
  [ENEMY_SPRINKLE] = { 6, 3, 0, 8, 5, 1 },
  [ENEMY_CAKE] = { 320, 160, 70, 20, 14, 10 },
  [ENEMY_KING] = { 600, 200, 105, 25, 14, 10 },
};

/** heavy enemies: no knockback, and the crowd parts around them */
static bool heavy(const Enemy *e) {
  return e->kind == ENEMY_CAKE || e->kind == ENEMY_KING;
}

static bool airborne(const Enemy *e) {
  return e->kind == ENEMY_MACARON && e->mode == MACARON_AIR;
}

/** enemies that move on rails of their own: never pushed, knocked or crowded aside */
static bool onRails(const Enemy *e) {
  return heavy(e) || airborne(e) || e->kind == ENEMY_LICORICE_BODY || e->kind == ENEMY_SPRINKLE ||
         (e->kind == ENEMY_BONBON && e->mode == BONBON_DASH);
}

/** how far a bonbon dashes per frame, and for how long */
#define DASH_SPEED 680
#define DASH_FRAMES 26
#define WINDUP_FRAMES 36
/** corn keeps between these distances from pip, in pixels */
#define CORN_NEAR 64
#define CORN_FAR 104
#define SHOT_SPEED 400
#define SHOT_LIFE 200
#define SHOT_BITE 8
/** half the top screen, which is centred on pip */
#define VIEW_HALF_W (TOP_W / 2)
#define VIEW_HALF_H (TOP_H / 2)
/** past these distances from pip an enemy counts as left behind */
#define STRAGGLER_X (VIEW_HALF_W + 90)
#define STRAGGLER_Y (VIEW_HALF_H + 70)
/** the boss alternates a ring of pellets and a call for gummies, this often */
#define KING_ATTACK_FRAMES 200
#define KING_RING 14
/** frames of each boost from a pickup, and how long pickups lie on the floor */
#define SODA_FRAMES 600
#define FIREBALL_FRAMES 600
#define FREEZE_FRAMES 240
#define STAR_FRAMES 360
#define PICKUP_LIFE 1800
/** one turns up on the floor this often, besides what enemies drop */
#define PICKUP_INTERVAL 1800
#define HEART_HEAL_PICKUP 30
/** frames pip can't be hurt after being hit */
#define HURT_GRACE 40
/** health back from extra sweet; a full heal made every late level-up a free reset */
#define HEART_HEAL 30
/** enemies get this many percent faster each minute */
#define SPEEDUP 5
/** after this many minutes the run turns up the pressure: hit points climb faster, bites hurt more */
#define OVERTIME 12
/** a fizz bomb arms this close to pip, then goes off this much later, this wide */
#define FIZZ_ARM 36
#define FIZZ_FUSE 90
#define FIZZ_RADIUS 34
#define FIZZ_BITE 14
/** a macaron hops this far, taking this long, and its landing shakes this wide */
#define HOP_REACH 72
#define HOP_FRAMES 40
#define HOP_REST 70
#define HOP_RADIUS 18
/** floss drops a sticky patch this often; patches last this long and slow pip this much */
#define FLOSS_DROP 40
#define STICKY_LIFE 360
#define STICKY_RADIUS 9
#define STICKY_LINGER 30
#define JAWBREAKER_SHELLS 3
/** licorice segments trail this far apart */
#define LICORICE_GAP 8
/** gum bubbles: speed, how hard they steer after pip, life, and the pop */
#define BUBBLE_SPEED 150
#define BUBBLE_TURN 8
#define BUBBLE_LIFE 180
#define BUBBLE_RADIUS 22
#define BUBBLE_BITE 10
/** a stampede: first at 2:15, then this often; it crosses at this speed after this much warning */
#define STAMPEDE_FIRST 135
#define STAMPEDE_EVERY 150
#define STAMPEDE_WARNING 70
#define STAMPEDE_SPEED 430
#define STAMPEDE_LIFE 255

// --- upgrades ---------------------------------------------------------------------

static const uint8_t maxLevels[UP_COUNT] = {
  [UP_DAMAGE] = 8, [UP_SPEED] = 6, [UP_SIZE] = 4,     [UP_TWIN] = 2,     [UP_FEET] = 5, [UP_HEART] = 255,
  [UP_MAGNET] = 4, [UP_ARMOR] = 3, [UP_COCOA] = 3,    [UP_ORBIT] = 3,    [UP_POPROCKS] = 3, [UP_SUGAR] = 3,
};

uint8_t upgradeMax(Upgrade up) {
  return maxLevels[up];
}

int swirlCount(void) {
  return game.upgrades[UP_TWIN] == 0 ? 1 : game.upgrades[UP_TWIN] == 1 ? 2 : 4;
}

int32_t swirlScale(void) {
  // 1.3x to start, up to 2.1x; past that the arc would leave its 64x64 sprite box
  return 333 + game.upgrades[UP_SIZE] * 51;
}

int16_t swirlDamage(void) {
  // +40% per level, compounding; doubled by a fireball
  int32_t damage = TO_FIX(10);
  for (int i = 0; i < game.upgrades[UP_DAMAGE]; i++) damage = damage * 358 >> 8;
  if (game.boosts[BOOST_FIREBALL]) damage *= 2;
  return (int16_t)FROM_FIX(damage);
}

static uint16_t swirlCooldown(void) {
  int32_t frames = TO_FIX(64);
  for (int i = 0; i < game.upgrades[UP_SPEED]; i++) frames = frames * 218 >> 8;
  frames = FROM_FIX(frames);
  return frames < 20 ? 20 : (uint16_t)frames;
}

static int32_t heroSpeed(void) {
  int32_t speed = 294 + game.upgrades[UP_FEET] * 35;
  // soda: +40%; sticky floss: -40%
  if (game.boosts[BOOST_SODA]) speed = speed * 7 / 5;
  if (game.sticky) speed = speed * 3 / 5;
  return speed;
}

static int32_t magnetRadius(void) {
  return 28 + game.upgrades[UP_MAGNET] * 12;
}

int lollyCount(void) {
  return game.upgrades[UP_ORBIT];
}

/** lollipops circle just outside the swirl's reach */
#define LOLLY_RADIUS 38
#define LOLLY_TURN 300
#define LOLLY_COOLDOWN 18

void lollyPosition(int i, int32_t *x, int32_t *y) {
  int16_t a = (int16_t)(game.orbitAngle + i * 32768 / lollyCount());
  *x = game.hero.x + fixCos(a) * LOLLY_RADIUS / 16;
  *y = game.hero.y + fixSin(a) * LOLLY_RADIUS / 16;
}

static int16_t lollyDamage(void) {
  return swirlDamage() * 3 / 2;
}

/** frames between each point of healing from hot cocoa */
static uint16_t cocoaInterval(void) {
  static const uint16_t intervals[] = { 0, 150, 90, 50 };
  return intervals[game.upgrades[UP_COCOA]];
}

void gameApplyUpgrade(Upgrade up) {
  game.upgrades[up]++;
  if (up == UP_HEART) {
    game.hero.maxHp += 20;
    game.hero.hp += HEART_HEAL;
    if (game.hero.hp > game.hero.maxHp) game.hero.hp = game.hero.maxHp;
  }
  game.hudDirty = true;
}

void gameRollChoices(void) {
  Upgrade pool[UP_COUNT];
  int count = 0;
  for (int i = 0; i < UP_COUNT; i++)
    if (game.upgrades[i] < maxLevels[i]) pool[count++] = (Upgrade)i;
  // shuffle, then take three (the heart is never maxed, so there are always enough)
  for (int i = count - 1; i > 0; i--) {
    int j = rngRange(i + 1);
    Upgrade t = pool[i];
    pool[i] = pool[j];
    pool[j] = t;
  }
  for (int i = 0; i < 3; i++) game.choices[i] = pool[i % count];
  game.choice = 1;
}

// --- spawning ---------------------------------------------------------------------

/** minutes into the run, with the fraction, so growth is smooth rather than a step each minute */
static float runMinutes(void) {
  return (float)game.frames / 3600.0f;
}

/**
 * hit points grow with the square of the time, to keep up with upgrades that
 * compound, then 20% a minute on top in overtime. elites and the boss are
 * scaled by how quickly the last one fell (see heavyBeaten).
 */
static int32_t enemyHp(EnemyKind kind) {
  float t = runMinutes();
  float hp = (stats[kind].hp + stats[kind].hpPerMinute * t) * (1.0f + t * t / 4.0f);
  if (t > OVERTIME) hp *= powf(1.2f, t - OVERTIME);
  if (kind == ENEMY_CAKE || kind == ENEMY_KING) hp = hp * game.heavyScale / 256.0f;
  return hp > 1e9f ? 1000000000 : (int32_t)hp;
}

/**
 * an elite or the boss fell after `seconds`: the next one gets tougher if that
 * was quick and softer if it was a slog, aiming at a 20 to 40 second fight.
 * the square root and the limits keep it from swinging about.
 */
static void heavyBeaten(float seconds) {
  if (seconds < 1.0f) seconds = 1.0f;
  float factor = sqrtf(30.0f / seconds);
  if (factor < 0.6f) factor = 0.6f;
  if (factor > 1.6f) factor = 1.6f;
  float scale = game.heavyScale * factor;
  if (scale < 128.0f) scale = 128.0f;
  if (scale > 512.0f) scale = 512.0f;
  game.heavyScale = (uint16_t)scale;
}

/** extra bite as the run goes on: a point every two minutes, then every 30 seconds in overtime */
static int biteBonus(void) {
  float t = runMinutes();
  int bonus = minutes() / 2;
  if (t > OVERTIME) bonus += (int)((t - OVERTIME) * 2.0f);
  return bonus;
}

/**
 * a free enemy slot. when the field is full, heavy enemies (cakes, the boss)
 * take the slot of the ordinary enemy farthest from pip: they're events, and
 * must never be skipped for want of room.
 */
static Enemy *freeSlot(EnemyKind kind) {
  for (int i = 0; i < MAX_ENEMIES; i++)
    if (!game.enemies[i].alive) return &game.enemies[i];
  if (kind != ENEMY_CAKE && kind != ENEMY_KING && kind != ENEMY_SPRINKLE) return NULL;
  Enemy *farthest = NULL;
  int32_t farthestDistance = -1;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (heavy(e) || e->kind == ENEMY_LICORICE || e->kind == ENEMY_LICORICE_BODY || e->kind == ENEMY_SPRINKLE) continue;
    int32_t d = absi(e->x - game.hero.x) + absi(e->y - game.hero.y);
    if (d > farthestDistance) {
      farthestDistance = d;
      farthest = e;
    }
  }
  return farthest;
}

static Enemy *spawnEnemyAt(EnemyKind kind, int32_t x, int32_t y) {
  Enemy *e = freeSlot(kind);
  if (!e) return NULL;
  memset(e, 0, sizeof(*e));
  e->alive = true;
  e->kind = kind;
  e->flavour = rngRange(4);
  e->x = x;
  e->y = y;
  e->hp = enemyHp(kind);
  e->born = game.frames;
  // stagger the first shot, charge or hop, so a crowd doesn't act in unison
  if (kind == ENEMY_CORN) e->timer = 90 + rngRange(90);
  if (kind == ENEMY_BONBON) e->timer = 30 + rngRange(60);
  if (kind == ENEMY_MACARON) e->timer = 20 + rngRange(40);
  if (kind == ENEMY_FLOSS) e->timer = FLOSS_DROP;
  if (kind == ENEMY_BLOWER) e->timer = 120 + rngRange(80);
  if (kind == ENEMY_JAWBREAKER) e->aux = JAWBREAKER_SHELLS;
  return e;
}

/**
 * spawns an enemy off screen in the direction `angle`, `beyond` pixels past
 * the point where it would first be hidden: the screen's edge, pushed out by
 * half the sprite and a little more.
 */
static int freeSlots(void) {
  int n = 0;
  for (int i = 0; i < MAX_ENEMIES; i++) n += !game.enemies[i].alive;
  return n;
}

/** a licorice rope: its head at (x, y), the segments trailing out away from pip */
static void spawnLicorice(int32_t x, int32_t y, int32_t c, int32_t s) {
  if (freeSlots() < LICORICE_SEGMENTS + 1) {
    spawnEnemyAt(ENEMY_GUMMY, x, y);
    return;
  }
  Enemy *head = spawnEnemyAt(ENEMY_LICORICE, x, y);
  uint8_t headIndex = (uint8_t)(head - game.enemies);
  uint8_t leader = headIndex;
  for (int i = 1; i <= LICORICE_SEGMENTS; i++) {
    Enemy *segment = spawnEnemyAt(ENEMY_LICORICE_BODY, x + c * LICORICE_GAP * i / 16, y + s * LICORICE_GAP * i / 16);
    segment->head = headIndex;
    segment->aux = leader;
    leader = (uint8_t)(segment - game.enemies);
  }
}

static void spawnEnemy(EnemyKind kind, int16_t angle, int32_t beyond) {
  int32_t margin = (kind == ENEMY_CAKE ? 16 : 8) + 4;
  int32_t c = fixCos(angle);
  int32_t s = fixSin(angle);
  // distance along the ray to the hidden rectangle's edge, whichever side it crosses first
  int32_t distance = 0x7fffffff;
  if (c != 0) distance = (VIEW_HALF_W + margin) * 4096 / absi(c);
  if (s != 0 && (VIEW_HALF_H + margin) * 4096 / absi(s) < distance) distance = (VIEW_HALF_H + margin) * 4096 / absi(s);
  distance += beyond;
  int32_t x = game.hero.x + c * distance / 16;
  int32_t y = game.hero.y + s * distance / 16;
  if (kind == ENEMY_LICORICE) spawnLicorice(x, y, c, s);
  else spawnEnemyAt(kind, x, y);
}

/**
 * the stampede itself: a line of sprinkles just off one side, running
 * straight across. two gaps in the line let pip slip through.
 */
static void launchStampede(void) {
  int side = game.stampedeSide;
  bool across = side < 2;
  int count = across ? 16 : 24;
  int spacing = across ? 14 : 16;
  int gap = 2 + rngRange(count - 6);
  int dir = side == 0 || side == 2 ? 1 : -1;
  for (int i = 0; i < count; i++) {
    if (i == gap || i == gap + 1 || i == gap + 2) continue;
    int32_t along = TO_FIX((i - (count - 1) / 2.0f) * spacing);
    int32_t x = across ? game.hero.x - dir * TO_FIX(VIEW_HALF_W + 14) : game.hero.x + along;
    int32_t y = across ? game.hero.y + along : game.hero.y - dir * TO_FIX(VIEW_HALF_H + 14);
    Enemy *e = spawnEnemyAt(ENEMY_SPRINKLE, x, y);
    if (!e) return;
    e->vx = (int16_t)(across ? dir * STAMPEDE_SPEED : 0);
    e->vy = (int16_t)(across ? 0 : dir * STAMPEDE_SPEED);
    e->timer = STAMPEDE_LIFE;
  }
}

static int aliveEnemies(EnemyKind kind) {
  int n = 0;
  for (int i = 0; i < MAX_ENEMIES; i++) n += game.enemies[i].alive && (kind == ENEMY_KINDS || game.enemies[i].kind == kind);
  return n;
}

/** how often each kind turns up at a given time, out of the total of all weights */
static int spawnWeight(EnemyKind kind, int s) {
  switch (kind) {
    case ENEMY_GUMMY: return 100;
    case ENEMY_JELLY: return s < 40 ? 0 : mini(40, 20 + (s - 40) / 6);
    case ENEMY_BONBON: return s < 60 ? 0 : mini(30, 10 + (s - 60) / 8);
    case ENEMY_GUMBALL: return s < 90 ? 0 : mini(25, 8 + (s - 90) / 10);
    // a few shooters go a long way
    case ENEMY_CORN: return s < 120 || aliveEnemies(ENEMY_CORN) >= 4 + s / 120 ? 0 : mini(22, 8 + (s - 120) / 10);
    // the new kinds arrive one at a time, a minute or so apart, so each can be learnt
    case ENEMY_FIZZ: return s < 75 || aliveEnemies(ENEMY_FIZZ) >= 6 ? 0 : mini(20, 8 + (s - 75) / 10);
    case ENEMY_MACARON: return s < 150 ? 0 : mini(18, 6 + (s - 150) / 12);
    case ENEMY_FLOSS: return s < 210 || aliveEnemies(ENEMY_FLOSS) >= 3 ? 0 : 10;
    case ENEMY_JAWBREAKER: return s < 270 ? 0 : mini(14, 5 + (s - 270) / 15);
    case ENEMY_LICORICE: return s < 330 || aliveEnemies(ENEMY_LICORICE) >= 2 ? 0 : 6;
    case ENEMY_BLOWER: return s < 390 || aliveEnemies(ENEMY_BLOWER) >= 3 ? 0 : 10;
    default: return 0;
  }
}

static EnemyKind pickKind(int s) {
  int weights[ENEMY_KINDS] = { 0 };
  int total = 0;
  for (int k = 0; k < ENEMY_KINDS; k++) total += weights[k] = spawnWeight((EnemyKind)k, s);
  int roll = rngRange(total);
  for (int k = 0; k < ENEMY_KINDS; k++) {
    if (roll < weights[k]) return (EnemyKind)k;
    roll -= weights[k];
  }
  return ENEMY_GUMMY;
}

static void spawnTick(void) {
  int s = (int)seconds();
  if (game.spawnTimer > 0) {
    game.spawnTimer--;
  } else {
    int interval = 48 - s / 5;
    int floor = s >= OVERTIME * 60 ? 6 : 9;
    game.spawnTimer = interval < floor ? floor : interval;
    int count = 1 + s / 45;
    for (int i = 0; i < count && aliveEnemies(ENEMY_KINDS) < MAX_ENEMIES; i++) {
      int16_t angle = (int16_t)rngRange(32768);
      // running away only runs into more of them: most spawns land ahead of pip
      if (game.hero.moving && rngRange(100) < 60) angle = (int16_t)(game.hero.facing - 4500 + rngRange(9000));
      spawnEnemy(pickKind(s), angle, rngRange(24));
    }
  }
  if (game.state != STATE_PLAY || s == 0 || game.frames % 60 != 0) return;
  // every minute a ring closes in, denser each time, with jellies in it from three minutes
  if (s % 60 == 0) {
    int ring = 18 + s / 30;
    for (int i = 0; i < ring; i++) spawnEnemy(i % 3 == 0 && s >= 180 ? ENEMY_JELLY : ENEMY_GUMMY, i * 32768 / ring, 0);
  }
  // a cake at 1:30 and every two minutes after, with more of them as the run goes on
  if (s >= 90 && (s - 90) % 120 == 0) {
    sfxPlay(SFX_WARN);
    for (int i = 0; i < s / 240 + 1; i++) spawnEnemy(ENEMY_CAKE, rngRange(32768), 8);
  }
  // a stampede: a warning arrow, then a line of sprinkles charges across
  if (s >= STAMPEDE_FIRST && (s - STAMPEDE_FIRST) % STAMPEDE_EVERY == 0) {
    game.stampedeWarning = STAMPEDE_WARNING;
    game.stampedeSide = (uint8_t)rngRange(4);
    sfxPlay(SFX_STAMPEDE);
  }
  // the gumdrop king every three minutes, unless the last one is still about
  if (s % 180 == 0 && !gameBoss()) {
    sfxPlay(SFX_WARN);
    game.bossWarning = 150;
    Enemy *king = spawnEnemyAt(ENEMY_KING, game.hero.x, game.hero.y);
    if (king) {
      // in from above, just off screen
      king->y = game.hero.y - TO_FIX(VIEW_HALF_H + 30);
      king->timer = 120;
      game.bossMaxHp = king->hp;
    }
  }
}

static void dropGem(int32_t x, int32_t y, int16_t value) {
  for (int i = 0; i < MAX_GEMS; i++) {
    Gem *g = &game.gems[i];
    if (g->alive) continue;
    g->alive = true;
    g->x = x;
    g->y = y;
    g->value = value;
    g->size = value >= 10 ? 2 : value >= 4 ? 1 : 0;
    g->pulled = false;
    return;
  }
  // pool full: fold the value into the nearest gem, which grows
  int best = -1;
  int32_t bestDistance = 0x7fffffff;
  for (int i = 0; i < MAX_GEMS; i++) {
    int32_t d = absi(game.gems[i].x - x) + absi(game.gems[i].y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  Gem *g = &game.gems[best];
  g->value += value;
  g->size = g->value >= 10 ? 2 : g->value >= 4 ? 1 : 0;
}

const Enemy *gameBoss(void) {
  for (int i = 0; i < MAX_ENEMIES; i++)
    if (game.enemies[i].alive && game.enemies[i].kind == ENEMY_KING) return &game.enemies[i];
  return NULL;
}

int32_t gameBossMaxHp(void) {
  return game.bossMaxHp;
}

static void dropPickup(PickupKind kind, int32_t x, int32_t y) {
  for (int i = 0; i < MAX_PICKUPS; i++) {
    Pickup *p = &game.pickups[i];
    if (p->alive) continue;
    *p = (Pickup){ .alive = true, .kind = kind, .life = PICKUP_LIFE, .x = x, .y = y };
    return;
  }
}

static PickupKind randomPickup(void) {
  // hearts are likelier when pip is hurt
  int heart = game.hero.hp < game.hero.maxHp / 2 ? 40 : 15;
  static const uint8_t weights[PICKUP_KINDS] = { 0, 16, 16, 14, 10, 10, 10 };
  int total = heart;
  for (int k = 1; k < PICKUP_KINDS; k++) total += weights[k];
  int roll = rngRange(total);
  if (roll < heart) return PICKUP_HEART;
  roll -= heart;
  for (int k = 1; k < PICKUP_KINDS; k++) {
    if (roll < weights[k]) return (PickupKind)k;
    roll -= weights[k];
  }
  return PICKUP_HEART;
}

static void addPop(int32_t x, int32_t y) {
  for (int i = 0; i < MAX_POPS; i++) {
    Pop *p = &game.pops[i];
    if (p->alive) continue;
    p->alive = true;
    p->frame = 0;
    p->x = x;
    p->y = y;
    return;
  }
}

/** a pellet from an enemy in a fixed direction */
static void fireShotAngle(const Enemy *from, int16_t angle) {
  for (int i = 0; i < MAX_SHOTS; i++) {
    Shot *s = &game.shots[i];
    if (s->alive) continue;
    s->alive = true;
    s->kind = SHOT_PELLET;
    s->life = SHOT_LIFE;
    s->x = from->x;
    s->y = from->y;
    s->vx = (int16_t)(fixCos(angle) * SHOT_SPEED / 4096);
    s->vy = (int16_t)(fixSin(angle) * SHOT_SPEED / 4096);
    return;
  }
}

static void fireShot(const Enemy *from) {
  int32_t dx = game.hero.x - from->x;
  int32_t dy = game.hero.y - from->y;
  int32_t d = lengthPx(dx, dy);
  if (d == 0) return;
  for (int i = 0; i < MAX_SHOTS; i++) {
    Shot *s = &game.shots[i];
    if (s->alive) continue;
    s->alive = true;
    s->kind = SHOT_PELLET;
    s->life = SHOT_LIFE;
    s->x = from->x;
    s->y = from->y;
    s->vx = (int16_t)(FROM_FIX(dx) * SHOT_SPEED / d);
    s->vy = (int16_t)(FROM_FIX(dy) * SHOT_SPEED / d);
    if (game.state == STATE_PLAY) sfxPlay(SFX_SHOOT);
    return;
  }
}

/** a gum bubble: slow, and it steers after pip until it pops */
static void blowBubble(const Enemy *from, int32_t dx, int32_t dy, int32_t d) {
  for (int i = 0; i < MAX_SHOTS; i++) {
    Shot *s = &game.shots[i];
    if (s->alive) continue;
    *s = (Shot){
      .alive = true,
      .kind = SHOT_BUBBLE,
      .life = BUBBLE_LIFE,
      .x = from->x,
      .y = from->y,
      .vx = (int16_t)(FROM_FIX(dx) * BUBBLE_SPEED / d),
      .vy = (int16_t)(FROM_FIX(dy) * BUBBLE_SPEED / d),
    };
    if (game.state == STATE_PLAY) sfxPlay(SFX_SHOOT);
    return;
  }
}

// --- state ------------------------------------------------------------------------

void gameReset(GameState state) {
  uint32_t best = game.best;
  memset(&game, 0, sizeof(game));
  game.best = best;
  game.state = state;
  game.level = 1;
  game.xpNext = 7;
  game.hero.hp = game.hero.maxHp = 100;
  game.hero.facing = 0;
  game.swirlCooldown = 30;
  game.spawnTimer = 30;
  game.heavyScale = 256;
  game.hudDirty = true;
}

static void levelCheck(void) {
  while (game.xp >= game.xpNext) {
    game.xp -= game.xpNext;
    game.level++;
    game.xpNext = 4 + game.level * 3;
    game.pendingLevels++;
  }
}

static void die(void) {
  addPop(game.hero.x, game.hero.y);
  game.state = STATE_GAMEOVER;
  game.stateTimer = 0;
  game.newBest = seconds() > game.best;
  if (game.newBest) game.best = seconds();
  gameRunEnded();
  musicStop();
  sfxPlay(SFX_CRASH);
  game.hudDirty = true;
}

/** hurts pip, after armour; false once pip has crashed */
static bool hurtHero(int damage) {
  if (game.hero.invincible || game.boosts[BOOST_STAR] || game.state != STATE_PLAY) return true;
  damage -= game.upgrades[UP_ARMOR];
  if (damage < 1) damage = 1;
  game.hero.hp -= damage;
  game.hero.invincible = HURT_GRACE;
  game.hudDirty = true;
  sfxPlay(SFX_HURT);
  if (game.hero.hp > 0) return true;
  game.hero.hp = 0;
  die();
  return false;
}

// --- damage -----------------------------------------------------------------------

/** pop rocks bursts only chain this deep, so one pop can't take the whole screen */
#define BURST_DEPTH 3
#define BURST_RADIUS 24

static void hitEnemy(Enemy *e, int16_t damage, int depth);

static void popEnemy(Enemy *e, int depth) {
  e->alive = false;
  if (game.state == STATE_PLAY && e->kind != ENEMY_LICORICE_BODY) {
    markSeen((EnemyKind)e->kind);
    registry.popped[e->kind]++;
  }
  if (heavy(e)) heavyBeaten((game.frames - e->born) / 60.0f);
  // a licorice rope goes with its head
  if (e->kind == ENEMY_LICORICE) {
    uint8_t headIndex = (uint8_t)(e - game.enemies);
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *segment = &game.enemies[i];
      if (!segment->alive || segment->kind != ENEMY_LICORICE_BODY || segment->head != headIndex) continue;
      segment->alive = false;
      addPop(segment->x, segment->y);
      dropGem(segment->x, segment->y, stats[ENEMY_LICORICE_BODY].gem);
    }
  }
  game.kills++;
  game.hudDirty = true;
  addPop(e->x, e->y);
  sfxPlay(SFX_POP);
  if (heavy(e)) {
    // a ring of big gems, and always a pickup or two
    int ring = e->kind == ENEMY_KING ? 12 : 6;
    for (int i = 0; i < ring; i++) {
      int16_t a = (int16_t)(i * 32768 / ring);
      dropGem(e->x + fixCos(a) * 18 / 16, e->y + fixSin(a) * 18 / 16, stats[e->kind].gem);
    }
    if (e->kind == ENEMY_KING) {
      dropPickup(PICKUP_STAR, e->x - TO_FIX(10), e->y);
      dropPickup(PICKUP_HEART, e->x + TO_FIX(10), e->y);
    } else {
      dropPickup(randomPickup(), e->x, e->y);
    }
  } else {
    dropGem(e->x, e->y, stats[e->kind].gem);
    // now and then a pickup: rarely from gummies, which come in crowds
    if (rngRange(1000) < (e->kind == ENEMY_GUMMY ? 6 : 25)) dropPickup(randomPickup(), e->x, e->y);
  }
  if (e->kind == ENEMY_GUMBALL) {
    for (int i = 0; i < 3; i++) {
      int16_t a = (int16_t)(rngRange(32768));
      Enemy *g = spawnEnemyAt(ENEMY_GUMMY, e->x + fixCos(a) * 6 / 16, e->y + fixSin(a) * 6 / 16);
      // they scatter rather than land on pip at once
      if (g) g->flash = 10;
    }
  }
  // pop rocks: a third of pops burst for each level
  if (depth < BURST_DEPTH && game.upgrades[UP_POPROCKS] && rngRange(3) < game.upgrades[UP_POPROCKS]) {
    sfxPlay(SFX_BURST);
    int16_t damage = swirlDamage() / 2;
    if (damage < 1) damage = 1;
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *n = &game.enemies[i];
      if (!n->alive) continue;
      int32_t dx = n->x - e->x;
      int32_t dy = n->y - e->y;
      int32_t reach = BURST_RADIUS + stats[n->kind].radius;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      hitEnemy(n, damage, depth + 1);
    }
  }
}

static void hitEnemy(Enemy *e, int16_t damage, int depth) {
  // a macaron in the air can't be reached
  if (airborne(e)) return;
  e->flash = 6;
  sfxPlay(SFX_HIT);
  // an elite's fight is timed from its first hit, not from when it turned up
  if (heavy(e) && !e->aux) {
    e->aux = 1;
    e->born = game.frames;
  }
  // licorice segments shrug hits off: only the head can be hurt
  if (e->kind == ENEMY_LICORICE_BODY) return;
  // a jawbreaker's shells crack one per hit before it can be hurt
  if (e->kind == ENEMY_JAWBREAKER && e->aux > 0) {
    e->aux--;
    return;
  }
  e->hp -= damage;
  if (e->hp <= 0) popEnemy(e, depth);
}

/** knocks an enemy away from pip, unless it's heavy or moving on rails */
static void knockBack(Enemy *e, int32_t dx, int32_t dy, int32_t d) {
  if (d <= 0 || onRails(e)) return;
  e->x += dx * 6 / d;
  e->y += dy * 6 / d;
}

// --- update -----------------------------------------------------------------------

static void moveHero(uint32_t held) {
  Hero *h = &game.hero;
  int dx = 0;
  int dy = 0;
  if (game.state == STATE_TITLE) {
    // attract mode: pip wanders a slow loop
    int16_t a = (int16_t)(game.frames * 40);
    dx = fixCos(a) > 1500 ? 1 : fixCos(a) < -1500 ? -1 : 0;
    dy = fixSin(a) > 1500 ? 1 : fixSin(a) < -1500 ? -1 : 0;
  } else {
    if (held & SS_KEY_LEFT) dx--;
    if (held & SS_KEY_RIGHT) dx++;
    if (held & SS_KEY_UP) dy--;
    if (held & SS_KEY_DOWN) dy++;
  }
  h->moving = dx || dy;
  if (!h->moving) return;
  int32_t speed = heroSpeed();
  if (game.state == STATE_TITLE) speed /= 2;
  if (dx && dy) speed = speed * 181 >> 8;
  h->x += dx * speed;
  h->y += dy * speed;
  h->walk++;
  // angles with y down: right 0, down 8192, left 16384, up 24576
  static const int16_t facings[3][3] = {
    { 20480, 24576, 28672 },
    { 16384, 0, 0 },
    { 12288, 8192, 4096 },
  };
  h->facing = facings[dy + 1][dx + 1];
  if (dx) h->facingLeft = dx < 0;
}

static void updateSwirl(void) {
  if (game.swirlTime > 0) {
    game.swirlTime--;
    // the arc connects for most of its sweep
    int elapsed = SLASH_FRAMES - game.swirlTime;
    if (elapsed < 2 || elapsed > 10) return;
    int32_t reach = (18 * swirlScale() >> 8) + 7;
    int16_t damage = swirlDamage();
    int count = swirlCount();
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || e->hitBy == game.swirlSerial) continue;
      int32_t dx = e->x - game.hero.x;
      int32_t dy = e->y - game.hero.y;
      // big bodies are hit at their edge, not their middle
      int32_t bodyReach = reach + stats[e->kind].radius - 5;
      if (absi(dx) > TO_FIX(bodyReach) || absi(dy) > TO_FIX(bodyReach)) continue;
      int32_t d = lengthPx(dx, dy);
      if (d > bodyReach) continue;
      bool hit = d < 6 + stats[e->kind].radius - 5;
      for (int s = 0; s < count && !hit; s++) {
        int16_t a = (int16_t)(game.hero.facing + s * 32768 / count);
        // inside +-85 degrees of this swirl's direction
        int32_t dot = FROM_FIX(dx) * fixCos(a) + FROM_FIX(dy) * fixSin(a);
        hit = dot > d * 357;
      }
      if (!hit) continue;
      e->hitBy = game.swirlSerial;
      knockBack(e, dx, dy, d);
      hitEnemy(e, damage, 0);
    }
    // the swirl swats pellets out of the air, all the way round
    for (int i = 0; i < MAX_SHOTS; i++) {
      Shot *s = &game.shots[i];
      if (!s->alive) continue;
      int32_t dx = s->x - game.hero.x;
      int32_t dy = s->y - game.hero.y;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      s->alive = false;
      addPop(s->x, s->y);
    }
    return;
  }
  if (game.swirlCooldown > 0) {
    game.swirlCooldown--;
    return;
  }
  game.swirlTime = SLASH_FRAMES;
  game.swirlSerial++;
  game.swirlCooldown = swirlCooldown();
  if (game.state == STATE_PLAY) sfxPlay(SFX_SLASH);
}

static void updateLollies(void) {
  int count = lollyCount();
  if (count == 0) return;
  game.orbitAngle += LOLLY_TURN;
  int16_t damage = lollyDamage();
  for (int l = 0; l < count; l++) {
    int32_t lx, ly;
    lollyPosition(l, &lx, &ly);
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || e->orbitCool) continue;
      int32_t dx = e->x - lx;
      int32_t dy = e->y - ly;
      int32_t reach = 9 + stats[e->kind].radius;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      e->orbitCool = LOLLY_COOLDOWN;
      int32_t hx = e->x - game.hero.x;
      int32_t hy = e->y - game.hero.y;
      knockBack(e, hx, hy, lengthPx(hx, hy));
      hitEnemy(e, damage, 0);
    }
  }
}

static void dropHazard(int32_t x, int32_t y) {
  for (int i = 0; i < MAX_HAZARDS; i++) {
    Hazard *h = &game.hazards[i];
    if (h->alive) continue;
    *h = (Hazard){ .alive = true, .life = STICKY_LIFE, .x = x, .y = y };
    return;
  }
}

/** a fizz bomb goes off: it hurts pip and every enemy in the blast, and leaves nothing behind */
static void explode(Enemy *e) {
  e->alive = false;
  addPop(e->x, e->y);
  if (game.state == STATE_PLAY) sfxPlay(SFX_BOOM);
  int32_t px = game.hero.x - e->x;
  int32_t py = game.hero.y - e->y;
  if (absi(px) < TO_FIX(FIZZ_RADIUS) && absi(py) < TO_FIX(FIZZ_RADIUS) && lengthPx(px, py) < FIZZ_RADIUS)
    hurtHero(FIZZ_BITE + biteBonus());
  int32_t blast = enemyHp(ENEMY_GUMMY) * 3;
  int16_t damage = blast > 32000 ? 32000 : (int16_t)blast;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *n = &game.enemies[i];
    if (!n->alive) continue;
    int32_t dx = n->x - e->x;
    int32_t dy = n->y - e->y;
    int32_t reach = FIZZ_RADIUS + stats[n->kind].radius;
    if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
    hitEnemy(n, damage, BURST_DEPTH);
  }
}

/** moves one enemy by its kind's behaviour: most chase, bonbons charge, corn circles at range */
static void steer(Enemy *e, int32_t dx, int32_t dy, int32_t d, int32_t speed) {
  if (e->kind == ENEMY_SPRINKLE) {
    e->x += e->vx;
    e->y += e->vy;
    if (--e->timer == 0) e->alive = false;
    return;
  }
  switch (e->kind) {
    case ENEMY_BONBON:
      switch (e->mode) {
        case BONBON_STALK:
          if (e->timer) e->timer--;
          if (e->timer == 0 && d < 84) {
            // lock on now, so the wind-up warns where it will go
            e->mode = BONBON_WINDUP;
            e->timer = WINDUP_FRAMES;
            e->vx = (int16_t)(FROM_FIX(dx) * DASH_SPEED / d);
            e->vy = (int16_t)(FROM_FIX(dy) * DASH_SPEED / d);
            return;
          }
          break;
        case BONBON_WINDUP:
          if (--e->timer == 0) {
            e->mode = BONBON_DASH;
            e->timer = DASH_FRAMES;
            if (game.state == STATE_PLAY) sfxPlay(SFX_DASH);
          }
          return;
        case BONBON_DASH:
          e->x += e->vx;
          e->y += e->vy;
          if (--e->timer == 0) {
            e->mode = BONBON_REST;
            e->timer = 40;
          }
          return;
        case BONBON_REST:
          if (--e->timer == 0) {
            e->mode = BONBON_STALK;
            e->timer = 60 + rngRange(60);
          }
          return;
      }
      break;
    case ENEMY_CORN: {
      if (--e->timer == 0) {
        fireShot(e);
        e->timer = 140 + rngRange(40);
      }
      // close in, back off, or circle at range
      int32_t mx = FROM_FIX(dx) * speed / d;
      int32_t my = FROM_FIX(dy) * speed / d;
      if (d > CORN_FAR) {
        e->x += mx;
        e->y += my;
      } else if (d < CORN_NEAR) {
        // backing off is slower still, so pip can close in
        e->x -= mx / 2;
        e->y -= my / 2;
      } else {
        int side = (e->flavour & 1) ? 1 : -1;
        e->x += side * my / 2;
        e->y -= side * mx / 2;
      }
      return;
    }
    case ENEMY_FIZZ:
      if (e->mode == FIZZ_CHASE) {
        if (d < FIZZ_ARM) {
          e->mode = FIZZ_ARMED;
          e->timer = FIZZ_FUSE;
          if (game.state == STATE_PLAY) sfxPlay(SFX_FUSE);
          return;
        }
        break;
      }
      if (--e->timer == 0) explode(e);
      return;
    case ENEMY_MACARON:
      if (e->mode == MACARON_GROUND) {
        if (--e->timer) return;
        // pick a spot towards pip, mark it, and jump
        int32_t reach = d < HOP_REACH ? d : HOP_REACH;
        e->tx = e->x + dx * reach / d + TO_FIX(rngRange(9) - 4);
        e->ty = e->y + dy * reach / d + TO_FIX(rngRange(9) - 4);
        e->vx = (int16_t)((e->tx - e->x) / HOP_FRAMES);
        e->vy = (int16_t)((e->ty - e->y) / HOP_FRAMES);
        e->mode = MACARON_AIR;
        e->timer = HOP_FRAMES;
        return;
      }
      e->x += e->vx;
      e->y += e->vy;
      if (--e->timer == 0) {
        e->x = e->tx;
        e->y = e->ty;
        e->mode = MACARON_GROUND;
        e->timer = HOP_REST;
        if (game.state == STATE_PLAY) sfxPlay(SFX_HOP);
        int32_t lx = game.hero.x - e->x;
        int32_t ly = game.hero.y - e->y;
        if (absi(lx) < TO_FIX(HOP_RADIUS) && absi(ly) < TO_FIX(HOP_RADIUS) && lengthPx(lx, ly) < HOP_RADIUS)
          hurtHero(stats[ENEMY_MACARON].bite + biteBonus());
      }
      return;
    case ENEMY_FLOSS:
      if (--e->timer == 0) {
        e->timer = FLOSS_DROP;
        dropHazard(e->x, e->y);
      }
      // drift with a lazy wobble
      e->x += fixSin((int16_t)(game.frames * 90 + e->flavour * 8000)) * 64 >> 12;
      break;
    case ENEMY_JAWBREAKER:
      // faster for every shell it's lost
      speed += (JAWBREAKER_SHELLS - e->aux) * 40;
      break;
    case ENEMY_LICORICE: {
      // a snaking approach: weave across the line to pip
      int32_t weave = fixSin((int16_t)(game.frames * 260)) * 7 / 10;
      int32_t px = -dy, py = dx;
      e->x += (FROM_FIX(dx) * speed / d) + (FROM_FIX(px) * speed / d) * weave / 4096;
      e->y += (FROM_FIX(dy) * speed / d) + (FROM_FIX(py) * speed / d) * weave / 4096;
      return;
    }
    case ENEMY_LICORICE_BODY: {
      // keep a fixed distance behind the one in front
      Enemy *leader = &game.enemies[e->aux];
      bool attached = leader->alive && (leader->kind == ENEMY_LICORICE || leader->kind == ENEMY_LICORICE_BODY);
      if (!attached || !game.enemies[e->head].alive || game.enemies[e->head].kind != ENEMY_LICORICE) {
        e->alive = false;
        addPop(e->x, e->y);
        return;
      }
      int32_t fx = e->x - leader->x;
      int32_t fy = e->y - leader->y;
      int32_t fd = lengthPx(fx, fy);
      if (fd > LICORICE_GAP) {
        e->x = leader->x + fx * LICORICE_GAP / fd;
        e->y = leader->y + fy * LICORICE_GAP / fd;
      }
      return;
    }
    case ENEMY_BLOWER: {
      if (--e->timer == 0) {
        blowBubble(e, dx, dy, d);
        e->timer = 200 + rngRange(60);
      }
      int32_t mx = FROM_FIX(dx) * speed / d;
      int32_t my = FROM_FIX(dy) * speed / d;
      if (d > CORN_FAR) {
        e->x += mx;
        e->y += my;
      } else if (d < CORN_NEAR) {
        e->x -= mx / 2;
        e->y -= my / 2;
      }
      return;
    }
    case ENEMY_KING:
      if (--e->timer == 0) {
        e->timer = KING_ATTACK_FRAMES;
        e->mode ^= 1;
        if (e->mode) {
          // a ring of pellets, turned a little each time
          int16_t turn = (int16_t)rngRange(32768);
          for (int i = 0; i < KING_RING; i++) fireShotAngle(e, (int16_t)(turn + i * 32768 / KING_RING));
          if (game.state == STATE_PLAY) sfxPlay(SFX_SHOOT);
        } else {
          for (int i = 0; i < 5; i++) {
            int16_t a = (int16_t)(i * 32768 / 5);
            spawnEnemyAt(ENEMY_GUMMY, e->x + fixCos(a) * 24 / 16, e->y + fixSin(a) * 24 / 16);
          }
        }
      }
      break;
    default: break;
  }
  e->x += FROM_FIX(dx) * speed / d;
  e->y += FROM_FIX(dy) * speed / d;
}

static void updateEnemies(void) {
  int m = minutes();
  if (game.stampedeWarning && --game.stampedeWarning == 0) launchStampede();
  bool frozen = game.boosts[BOOST_FREEZE] > 0;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (!e->alive) continue;
    if (e->flash) e->flash--;
    if (e->orbitCool) e->orbitCool--;
    // frozen: no moving, no plans, no biting
    if (frozen) continue;
    int32_t dx = game.hero.x - e->x;
    int32_t dy = game.hero.y - e->y;
    // stragglers far behind are moved ahead of pip, to 7/8 of the way across: still off screen.
    // stampedes run their course instead, and licorice segments follow their head.
    bool stray = e->kind != ENEMY_SPRINKLE && e->kind != ENEMY_LICORICE_BODY;
    if (stray && (absi(dx) > TO_FIX(STRAGGLER_X) || absi(dy) > TO_FIX(STRAGGLER_Y))) {
      e->x += dx * 2 - dx / 8;
      e->y += dy * 2 - dy / 8;
      if (e->kind == ENEMY_BONBON) e->mode = BONBON_STALK;
      if (e->kind == ENEMY_MACARON) {
        e->mode = MACARON_GROUND;
        e->timer = HOP_REST;
      }
      continue;
    }
    if (absi(dx) < TO_FIX(VIEW_HALF_W) && absi(dy) < TO_FIX(VIEW_HALF_H)) markSeen((EnemyKind)e->kind);
    int32_t d = lengthPx(dx, dy);
    if (d == 0) d = 1;
    int32_t speed = stats[e->kind].speed + (e->kind == ENEMY_GUMMY ? e->flavour * 6 : 0);
    speed += speed * m * SPEEDUP / 100;
    if (e->flash) speed /= 3;
    steer(e, dx, dy, d, speed);
    if (!e->alive || airborne(e)) continue;
    // touching pip
    if (d < 6 + stats[e->kind].radius && !hurtHero(stats[e->kind].bite + biteBonus())) return;
    if (game.state == STATE_GAMEOVER) return;
  }
  if (frozen) return;
  // keep them from stacking: pairs push apart, half the list each frame. heavy ones don't budge.
  for (int i = game.frames & 1; i < MAX_ENEMIES; i += 2) {
    Enemy *a = &game.enemies[i];
    if (!a->alive || onRails(a)) continue;
    for (int j = 0; j < MAX_ENEMIES; j++) {
      Enemy *b = &game.enemies[j];
      if (j == i || !b->alive) continue;
      int32_t dx = a->x - b->x;
      int32_t dy = a->y - b->y;
      int32_t room = TO_FIX(6 + stats[b->kind].radius);
      if (absi(dx) >= room || absi(dy) >= room) continue;
      a->x += dx > 0 ? 96 : -96;
      a->y += dy > 0 ? 96 : -96;
    }
  }
}

static void updateShots(void) {
  if (game.boosts[BOOST_FREEZE]) return;
  for (int i = 0; i < MAX_SHOTS; i++) {
    Shot *s = &game.shots[i];
    if (!s->alive) continue;
    int32_t dx = s->x - game.hero.x;
    int32_t dy = s->y - game.hero.y;
    if (s->kind == SHOT_BUBBLE) {
      // steer gently after pip, then pop near pip or at the end of its life
      int32_t d = lengthPx(dx, dy);
      if (d > 0) {
        int32_t wantX = -FROM_FIX(dx) * BUBBLE_SPEED / d;
        int32_t wantY = -FROM_FIX(dy) * BUBBLE_SPEED / d;
        s->vx += (int16_t)(wantX > s->vx ? mini(BUBBLE_TURN, wantX - s->vx) : -mini(BUBBLE_TURN, s->vx - wantX));
        s->vy += (int16_t)(wantY > s->vy ? mini(BUBBLE_TURN, wantY - s->vy) : -mini(BUBBLE_TURN, s->vy - wantY));
      }
      s->x += s->vx;
      s->y += s->vy;
      bool close = d < 10;
      if (--s->life && !close) continue;
      s->alive = false;
      addPop(s->x, s->y);
      if (game.state == STATE_PLAY) sfxPlay(SFX_BUBBLE);
      if (d < BUBBLE_RADIUS && !hurtHero(BUBBLE_BITE + biteBonus())) return;
      continue;
    }
    s->x += s->vx;
    s->y += s->vy;
    if (--s->life == 0) {
      s->alive = false;
      continue;
    }
    dx = s->x - game.hero.x;
    dy = s->y - game.hero.y;
    if (absi(dx) > TO_FIX(7) || absi(dy) > TO_FIX(7) || lengthPx(dx, dy) > 7) continue;
    if (game.hero.invincible || game.state != STATE_PLAY) continue;
    s->alive = false;
    if (!hurtHero(SHOT_BITE + biteBonus())) return;
  }
}

static void gainXp(int16_t value) {
  // sugar high adds a quarter per level; the spare quarters carry over
  int quarters = game.xpQuarters + value * (4 + game.upgrades[UP_SUGAR]);
  game.xp += quarters / 4;
  game.xpQuarters = quarters % 4;
  levelCheck();
}

static void updateGems(void) {
  int32_t radius = magnetRadius();
  for (int i = 0; i < MAX_GEMS; i++) {
    Gem *g = &game.gems[i];
    if (!g->alive) continue;
    int32_t dx = game.hero.x - g->x;
    int32_t dy = game.hero.y - g->y;
    if (absi(dx) > TO_FIX(radius) || absi(dy) > TO_FIX(radius)) {
      if (!g->pulled) continue;
    }
    int32_t d = lengthPx(dx, dy);
    if (d <= radius) g->pulled = true;
    if (!g->pulled) continue;
    if (d < 8) {
      g->alive = false;
      game.hudDirty = true;
      sfxPlay(SFX_GEM);
      gainXp(g->value);
      continue;
    }
    int32_t speed = 600;
    g->x += FROM_FIX(dx) * speed / d;
    g->y += FROM_FIX(dy) * speed / d;
  }
}

static void updatePops(void) {
  for (int i = 0; i < MAX_POPS; i++) {
    Pop *p = &game.pops[i];
    if (!p->alive) continue;
    if (++p->frame >= 16) p->alive = false;
  }
}

static void startBoost(Boost boost, uint16_t frames) {
  game.boosts[boost] = frames;
  game.boostLength[boost] = frames;
}

static void collect(const Pickup *p) {
  sfxPlay(SFX_POWERUP);
  game.hudDirty = true;
  switch (p->kind) {
    case PICKUP_HEART:
      game.hero.hp += HEART_HEAL_PICKUP;
      if (game.hero.hp > game.hero.maxHp) game.hero.hp = game.hero.maxHp;
      break;
    case PICKUP_SODA: startBoost(BOOST_SODA, SODA_FRAMES); break;
    case PICKUP_FIREBALL: startBoost(BOOST_FIREBALL, FIREBALL_FRAMES); break;
    case PICKUP_FREEZE: startBoost(BOOST_FREEZE, FREEZE_FRAMES); break;
    case PICKUP_STAR: startBoost(BOOST_STAR, STAR_FRAMES); break;
    case PICKUP_VACUUM:
      for (int i = 0; i < MAX_GEMS; i++) game.gems[i].pulled = true;
      break;
    case PICKUP_FIREWORK: {
      // everything on screen takes a big hit, and pellets are cleared
      int16_t damage = swirlDamage() * 5;
      if (damage < 80) damage = 80;
      sfxPlay(SFX_BURST);
      for (int i = 0; i < MAX_ENEMIES; i++) {
        Enemy *e = &game.enemies[i];
        if (!e->alive) continue;
        int32_t dx = absi(e->x - game.hero.x);
        int32_t dy = absi(e->y - game.hero.y);
        int32_t r = stats[e->kind].radius;
        if (dx > TO_FIX(VIEW_HALF_W + r) || dy > TO_FIX(VIEW_HALF_H + r)) continue;
        hitEnemy(e, damage, BURST_DEPTH);
      }
      for (int i = 0; i < MAX_SHOTS; i++) game.shots[i].alive = false;
      break;
    }
  }
}

static void updatePickups(void) {
  for (int b = 0; b < BOOSTS; b++)
    if (game.boosts[b] && --game.boosts[b] == 0) game.hudDirty = true;
  // one turns up near pip now and then
  if (++game.pickupTimer >= PICKUP_INTERVAL) {
    game.pickupTimer = 0;
    int16_t a = (int16_t)rngRange(32768);
    int32_t r = 70 + rngRange(60);
    dropPickup(randomPickup(), game.hero.x + fixCos(a) * r / 16, game.hero.y + fixSin(a) * r / 16);
  }
  for (int i = 0; i < MAX_PICKUPS; i++) {
    Pickup *p = &game.pickups[i];
    if (!p->alive) continue;
    if (--p->life == 0) {
      p->alive = false;
      continue;
    }
    int32_t dx = p->x - game.hero.x;
    int32_t dy = p->y - game.hero.y;
    if (absi(dx) > TO_FIX(12) || absi(dy) > TO_FIX(12) || lengthPx(dx, dy) > 12) continue;
    p->alive = false;
    collect(p);
  }
}

static void updateHazards(void) {
  if (game.sticky) game.sticky--;
  for (int i = 0; i < MAX_HAZARDS; i++) {
    Hazard *h = &game.hazards[i];
    if (!h->alive) continue;
    if (--h->life == 0) {
      h->alive = false;
      continue;
    }
    int32_t dx = h->x - game.hero.x;
    int32_t dy = h->y - game.hero.y;
    if (absi(dx) < TO_FIX(STICKY_RADIUS) && absi(dy) < TO_FIX(STICKY_RADIUS)) game.sticky = STICKY_LINGER;
  }
}

static void updateCocoa(void) {
  uint16_t interval = cocoaInterval();
  if (!interval || game.hero.hp >= game.hero.maxHp) return;
  if (++game.cocoaTimer < interval) return;
  game.cocoaTimer = 0;
  game.hero.hp++;
  game.hudDirty = true;
}

void gameUpdate(uint32_t held, uint32_t down) {
  (void)down;
  switch (game.state) {
    case STATE_TITLE:
      game.frames++;
      moveHero(held);
      spawnTick();
      updateSwirl();
      updateEnemies();
      updateShots();
      updateGems();
      updatePops();
      // the attract mode never levels up
      game.xp = 0;
      game.pendingLevels = 0;
      break;
    case STATE_PLAY:
      game.frames++;
      if (game.frames % 60 == 0) game.hudDirty = true;
      if (game.hero.invincible) game.hero.invincible--;
      moveHero(held);
      spawnTick();
      updateSwirl();
      updateLollies();
      updateEnemies();
      if (game.state != STATE_PLAY) break;
      updateShots();
      if (game.state != STATE_PLAY) break;
      updateCocoa();
      updateHazards();
      updatePickups();
      if (game.bossWarning) game.bossWarning--;
      updateGems();
      updatePops();
      if (game.pendingLevels > 0) {
        game.state = STATE_LEVELUP;
        gameRollChoices();
        sfxPlay(SFX_LEVELUP);
        game.hudDirty = true;
      }
      break;
    case STATE_GAMEOVER:
      game.stateTimer++;
      updatePops();
      break;
    case STATE_PAUSE:
    case STATE_LEVELUP:
    case STATE_DEX:
      break;
  }
}
