// sweet slasher: the simulation. no drawing happens here.
#include "game.h"

#include <string.h>

#include "audio.h"
#include "core.h"
#include "fixed.h"

Game game;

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
  [ENEMY_CAKE] = { 320, 160, 70, 20, 14, 10 },
  [ENEMY_KING] = { 600, 200, 105, 25, 14, 10 },
};

/** heavy enemies: no knockback, and the crowd parts around them */
static bool heavy(const Enemy *e) {
  return e->kind == ENEMY_CAKE || e->kind == ENEMY_KING;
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
  // soda: +40%
  return game.boosts[BOOST_SODA] ? speed * 7 / 5 : speed;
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

/** hit points grow with the square of the minutes, to keep up with upgrades that compound */
static int16_t enemyHp(EnemyKind kind) {
  int m = minutes();
  int32_t hp = (stats[kind].hp + m * stats[kind].hpPerMinute) * (4 + m * m) / 4;
  return hp > 32000 ? 32000 : (int16_t)hp;
}

/**
 * a free enemy slot. when the field is full, heavy enemies (cakes, the boss)
 * take the slot of the ordinary enemy farthest from pip: they're events, and
 * must never be skipped for want of room.
 */
static Enemy *freeSlot(EnemyKind kind) {
  for (int i = 0; i < MAX_ENEMIES; i++)
    if (!game.enemies[i].alive) return &game.enemies[i];
  if (kind != ENEMY_CAKE && kind != ENEMY_KING) return NULL;
  Enemy *farthest = NULL;
  int32_t farthestDistance = -1;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (heavy(e)) continue;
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
  // stagger the first shot or charge, so a crowd doesn't act in unison
  if (kind == ENEMY_CORN) e->timer = 90 + rngRange(90);
  if (kind == ENEMY_BONBON) e->timer = 30 + rngRange(60);
  return e;
}

/**
 * spawns an enemy off screen in the direction `angle`, `beyond` pixels past
 * the point where it would first be hidden: the screen's edge, pushed out by
 * half the sprite and a little more.
 */
static void spawnEnemy(EnemyKind kind, int16_t angle, int32_t beyond) {
  int32_t margin = (kind == ENEMY_CAKE ? 16 : 8) + 4;
  int32_t c = fixCos(angle);
  int32_t s = fixSin(angle);
  // distance along the ray to the hidden rectangle's edge, whichever side it crosses first
  int32_t distance = 0x7fffffff;
  if (c != 0) distance = (VIEW_HALF_W + margin) * 4096 / absi(c);
  if (s != 0 && (VIEW_HALF_H + margin) * 4096 / absi(s) < distance) distance = (VIEW_HALF_H + margin) * 4096 / absi(s);
  distance += beyond;
  spawnEnemyAt(kind, game.hero.x + c * distance / 16, game.hero.y + s * distance / 16);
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
    game.spawnTimer = interval < 9 ? 9 : interval;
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
    s->life = SHOT_LIFE;
    s->x = from->x;
    s->y = from->y;
    s->vx = (int16_t)(FROM_FIX(dx) * SHOT_SPEED / d);
    s->vy = (int16_t)(FROM_FIX(dy) * SHOT_SPEED / d);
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
  if (game.newBest) {
    game.best = seconds();
    gameBestChanged();
  }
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
  e->hp -= damage;
  e->flash = 6;
  sfxPlay(SFX_HIT);
  if (e->hp <= 0) popEnemy(e, depth);
}

/** knocks an enemy away from pip, unless it's too heavy or mid-dash */
static void knockBack(Enemy *e, int32_t dx, int32_t dy, int32_t d) {
  if (d <= 0 || heavy(e) || (e->kind == ENEMY_BONBON && e->mode == BONBON_DASH)) return;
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

/** moves one enemy by its kind's behaviour: most chase, bonbons charge, corn circles at range */
static void steer(Enemy *e, int32_t dx, int32_t dy, int32_t d, int32_t speed) {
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
    // stragglers far behind are moved ahead of pip, to 7/8 of the way across: still off screen
    if (absi(dx) > TO_FIX(STRAGGLER_X) || absi(dy) > TO_FIX(STRAGGLER_Y)) {
      e->x += dx * 2 - dx / 8;
      e->y += dy * 2 - dy / 8;
      if (e->kind == ENEMY_BONBON) e->mode = BONBON_STALK;
      continue;
    }
    int32_t d = lengthPx(dx, dy);
    if (d == 0) d = 1;
    int32_t speed = stats[e->kind].speed + (e->kind == ENEMY_GUMMY ? e->flavour * 6 : 0);
    speed += speed * m * SPEEDUP / 100;
    if (e->flash) speed /= 3;
    steer(e, dx, dy, d, speed);
    // touching pip
    if (d < 6 + stats[e->kind].radius && !hurtHero(stats[e->kind].bite + m / 2)) return;
  }
  if (frozen) return;
  // keep them from stacking: pairs push apart, half the list each frame. heavy ones don't budge.
  for (int i = game.frames & 1; i < MAX_ENEMIES; i += 2) {
    Enemy *a = &game.enemies[i];
    if (!a->alive || heavy(a) || (a->kind == ENEMY_BONBON && a->mode == BONBON_DASH)) continue;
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
    s->x += s->vx;
    s->y += s->vy;
    if (--s->life == 0) {
      s->alive = false;
      continue;
    }
    int32_t dx = s->x - game.hero.x;
    int32_t dy = s->y - game.hero.y;
    if (absi(dx) > TO_FIX(7) || absi(dy) > TO_FIX(7) || lengthPx(dx, dy) > 7) continue;
    if (game.hero.invincible || game.state != STATE_PLAY) continue;
    s->alive = false;
    if (!hurtHero(SHOT_BITE + minutes() / 2)) return;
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
      break;
  }
}
