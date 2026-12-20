// sweet slasher: the simulation. no drawing happens here.
#include "game.h"

#include <math.h>
#include <string.h>

#include "audio.h"
#include "core.h"
#include "fixed.h"

Game game;
Registry registry;

const EnemyKind DEX_NIGHTMARE_ORDER[DEX_NIGHTMARE_SIZE] = {
  ENEMY_HUSK, ENEMY_CRAWLER, ENEMY_LURCHER, ENEMY_WEEPER, ENEMY_BROOD, ENEMY_MITE, ENEMY_STALKER, ENEMY_BUTCHER, ENEMY_SWEETTOOTH,
};

const EnemyKind DEX_ORDER[DEX_SIZE] = {
  ENEMY_GUMMY,  ENEMY_JELLY,   ENEMY_BONBON, ENEMY_FIZZ,       ENEMY_GUMBALL,  ENEMY_CORN,   ENEMY_SPRINKLE,
  ENEMY_MACARON, ENEMY_CAKE,   ENEMY_KING,   ENEMY_FLOSS,      ENEMY_JAWBREAKER, ENEMY_LICORICE, ENEMY_BLOWER,
};

int dexSeenCount(void) {
  int n = 0;
  for (int i = 0; i < DEX_SIZE; i++) n += (registry.seen >> DEX_ORDER[i]) & 1;
  return n;
}

int dexNightmareSeenCount(void) {
  int n = 0;
  for (int i = 0; i < DEX_NIGHTMARE_SIZE; i++) n += (registry.seen >> DEX_NIGHTMARE_ORDER[i]) & 1;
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

// --- enemy stats ------------------------------------------------------------------

typedef struct {
  /** hit points at the start, and added each minute */
  int16_t hp, hpPerMinute;
  /** chase speed, fixed point pixels per frame */
  int16_t speed;
  /** damage on touching pip, before armour and the per-minute rise */
  uint8_t bite;
  /** body radius in pixels, for hits and touches; about two thirds of its sprite's half width */
  uint8_t radius;
  /** xp dropped when popped */
  uint8_t gem;
} EnemyStats;

static const EnemyStats stats[ENEMY_KINDS] = {
  [ENEMY_GUMMY] = { 8, 6, 108, 6, 8, 1 },
  [ENEMY_JELLY] = { 26, 12, 158, 10, 8, 4 },
  [ENEMY_BONBON] = { 22, 9, 92, 12, 8, 3 },
  // slow, so a crowd of them can still be caught
  [ENEMY_CORN] = { 14, 6, 70, 6, 8, 3 },
  [ENEMY_GUMBALL] = { 34, 12, 84, 8, 9, 2 },
  [ENEMY_FIZZ] = { 12, 6, 125, 4, 8, 2 },
  [ENEMY_MACARON] = { 20, 9, 0, 8, 8, 3 },
  [ENEMY_FLOSS] = { 16, 7, 45, 4, 9, 3 },
  [ENEMY_JAWBREAKER] = { 30, 12, 60, 12, 9, 5 },
  [ENEMY_LICORICE] = { 40, 16, 115, 10, 8, 6 },
  [ENEMY_LICORICE_BODY] = { 1, 0, 0, 8, 8, 1 },
  [ENEMY_BLOWER] = { 18, 8, 60, 6, 8, 3 },
  [ENEMY_SPRINKLE] = { 6, 3, 0, 8, 8, 1 },
  [ENEMY_CAKE] = { 320, 160, 70, 20, 21, 10 },
  [ENEMY_KING] = { 600, 200, 105, 25, 21, 10 },
  // the nightmare's: they grow on its own clock, from its start, and tougher than the candy
  [ENEMY_HUSK] = { 8, 10, 160, 10, 8, 2 },
  [ENEMY_CRAWLER] = { 18, 16, 80, 12, 9, 3 },
  [ENEMY_LURCHER] = { 20, 16, 100, 16, 8, 4 },
  [ENEMY_WEEPER] = { 10, 10, 60, 8, 8, 4 },
  [ENEMY_BROOD] = { 20, 16, 62, 10, 9, 3 },
  [ENEMY_MITE] = { 4, 3, 225, 6, 6, 1 },
  [ENEMY_STALKER] = { 16, 14, 105, 18, 8, 5 },
  [ENEMY_BUTCHER] = { 420, 210, 95, 28, 21, 10 },
  [ENEMY_SWEETTOOTH] = { 800, 260, 78, 35, 33, 10 },
};

/** heavy enemies: no knockback, and the crowd parts around them */
static bool heavyKind(EnemyKind kind) {
  return kind == ENEMY_CAKE || kind == ENEMY_KING || kind == ENEMY_BUTCHER || kind == ENEMY_SWEETTOOTH;
}

static bool heavy(const Enemy *e) {
  return heavyKind((EnemyKind)e->kind);
}

static bool vanished(const Enemy *e) {
  return e->kind == ENEMY_STALKER && e->mode == LUNGE_GONE;
}

static bool airborne(const Enemy *e) {
  return (e->kind == ENEMY_MACARON && e->mode == MACARON_AIR) || vanished(e);
}

/** the nightmare's lunging kinds share their modes */
static bool lunges(const Enemy *e) {
  return e->kind == ENEMY_LURCHER || e->kind == ENEMY_STALKER || e->kind == ENEMY_BUTCHER || e->kind == ENEMY_SWEETTOOTH;
}

/** enemies that move on rails of their own: never pushed, knocked or crowded aside */
static bool onRails(const Enemy *e) {
  return heavy(e) || airborne(e) || e->kind == ENEMY_LICORICE_BODY || e->kind == ENEMY_SPRINKLE ||
         (e->kind == ENEMY_BONBON && e->mode == BONBON_DASH) || (e->mode == LUNGE_DASH && lunges(e));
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
/** pip's body radius in pixels, for touches */
#define HERO_RADIUS 9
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
/** once every gem is out, a drop this close (pixels) to one adds to it rather than moving another */
#define GEM_MERGE_DISTANCE 12
/** the most xp one gem can carry */
#define GEM_MAX_VALUE 30000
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
#define STICKY_RADIUS 13
#define STICKY_LINGER 30
#define JAWBREAKER_SHELLS 3
/** licorice segments trail this far apart */
#define LICORICE_GAP 12
/** gum bubbles: speed, how hard they steer after pip, life, and the pop */
#define BUBBLE_SPEED 150
#define BUBBLE_TURN 8
#define BUBBLE_LIFE 180
#define BUBBLE_RADIUS 22
#define BUBBLE_BITE 10
/** a stampede: first at 2:15, then this often; it crosses at this speed after this much warning */
#define STAMPEDE_FIRST 120
#define STAMPEDE_EVERY 150
#define STAMPEDE_WARNING 70
#define STAMPEDE_SPEED 430
#define STAMPEDE_LIFE 255
/**
 * the nightmare begins this many frames after the gumdrop king falls, and the
 * sweet tooth comes this many seconds into it
 */
#define NIGHTMARE_DELAY 120
#define NIGHTMARE_LENGTH 240
/** nightmare enemies are this many percent quicker on top of the usual rise */
#define NIGHTMARE_HASTE 25
/** seconds the nightmare's monsters take to quicken to that haste from their usual speed */
#define NIGHTMARE_SETTLE 60
/** seconds at the nightmare's start when monsters come one at a time, and slowly */
#define NIGHTMARE_CALM 20
/**
 * the nightmare builds as it goes (see nightmareRamp), on top of the growth
 * all monsters share, and at its worst its monsters have this much more
 * speed (percent) and bite (points)
 */
#define RAMP_HASTE 15
#define RAMP_BITE 4
/** in the nightmare, each level of its weapons adds this much to all of pip's damage (of 256) */
#define MIGHT_PER_LEVEL 90
/** crawlers leave blood this often; it lasts this long and stings this much */
#define TRAIL_DROP 12
#define TRAIL_LIFE 240
#define TRAIL_BITE 4
/** hands rise this often, warn for this long, and grab this wide */
#define HANDS_EVERY 720
#define HANDS_LIFE 80
#define HANDS_RISE 30
#define HANDS_RADIUS 12
#define HANDS_BITE 15
/** lunges: how fast and how long, and the pause before */
#define LUNGE_SPEED 760
#define LUNGE_FRAMES 18
#define WEEP_SPEED 380
#define TOOTH_SPEED 420
/** the sweet tooth's stomp: how long it rears up first, its bite, and its wait before the next */
#define STOMP_WINDUP 44
#define STOMP_WINDUP_WILD 34
#define STOMP_BITE 24
#define STOMP_COOLDOWN 110
#define STOMP_COOLDOWN_WILD 70

// --- upgrades ---------------------------------------------------------------------

static const uint8_t maxLevels[UP_COUNT] = {
  [UP_DAMAGE] = 8, [UP_SPEED] = 6, [UP_SIZE] = 4,     [UP_TWIN] = 2,     [UP_FEET] = 5, [UP_HEART] = 255,
  [UP_MAGNET] = 4, [UP_ARMOR] = 3, [UP_COCOA] = 3,    [UP_ORBIT] = 3,    [UP_POPROCKS] = 3, [UP_SUGAR] = 3,
  [UP_CRUNCH] = 3, [UP_STREAK] = 3,
  [UP_SCYTHE] = 3, [UP_TEETH] = 3, [UP_POOL] = 3,     [UP_SHADOW] = MAX_SHADOWS,
  [UP_BONEBREAK] = 3, [UP_LIFEBLOOD] = 3, [UP_EYES] = 3, [UP_WAIL] = 3, [UP_DREAD] = 3,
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

/** the sweet streak: each pop since pip was last hurt adds this much (percent), up to the cap a level */
#define STREAK_PER_POP 2
#define STREAK_CAP 20
/** candy crunch: the chance a level that a swirl hit crunches (percent), and what it does then */
#define CRUNCH_CHANCE 15
#define CRUNCH_TIMES 3

/** bone breaker: the chance a level that one of pip's swirl hits cracks bone (percent), for the same triple */
#define BONEBREAK_CHANCE 15

static void hitEnemy(Enemy *e, int16_t damage, int depth);

/** a swirl's hit, pip's or a shadow's: now and then it crunches (or, in the nightmare, cracks bone) */
static void strike(Enemy *e, int16_t damage) {
  int chance = CRUNCH_CHANCE * game.upgrades[UP_CRUNCH] + BONEBREAK_CHANCE * game.upgrades[UP_BONEBREAK];
  bool critical = chance && rngRange(100) < chance;
  hitEnemy(e, critical ? damage * CRUNCH_TIMES : damage, 0);
  if (critical) {
    sfxPlay(SFX_BURST);
    if (e->alive) e->flash = 14;
  }
}

int streakBonus(void) {
  int cap = STREAK_CAP * game.upgrades[UP_STREAK];
  int bonus = game.streak * STREAK_PER_POP;
  return bonus < cap ? bonus : cap;
}

int16_t swirlDamage(void) {
  // +40% per level, compounding; doubled by a fireball
  int32_t damage = TO_FIX(10);
  for (int i = 0; i < game.upgrades[UP_DAMAGE]; i++) damage = damage * 358 >> 8;
  if (game.boosts[BOOST_FIREBALL]) damage *= 2;
  damage = damage * (100 + streakBonus()) / 100;
  // in the nightmare, its weapons make all of pip's blows heavier
  if (game.phase == 2) {
    int levels = 0;
    for (int i = UP_NIGHTMARE; i < UP_COUNT; i++) levels += game.upgrades[i];
    damage = damage * (256 + MIGHT_PER_LEVEL * levels) >> 8;
  }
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
  for (int i = 0; i < UP_COUNT; i++) {
    // the nightmare's weapons only turn up in the nightmare, and there they're all
    // that's offered, with the basics: health, speed and armour
    bool basic = i == UP_HEART || i == UP_FEET || i == UP_ARMOR;
    if (game.phase == 2 ? i < UP_NIGHTMARE && !basic : i >= UP_NIGHTMARE) continue;
    if (game.upgrades[i] < maxLevels[i]) pool[count++] = (Upgrade)i;
  }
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
 * the clock monsters grow by: the run's, or once the nightmare's begun, its
 * own, so it starts over gentle and builds as the first phase did
 */
static float stageMinutes(void) {
  uint32_t from = game.phase == 2 ? game.nightmareFrom : 0;
  return (float)(game.frames - from) / 3600.0f;
}

/** seconds into the nightmare */
static int nightmareSeconds(void) {
  return (int)((game.frames - game.nightmareFrom) / 60);
}

/**
 * 0 to 256 over the nightmare's first moments: its monsters come on at their usual
 * speed and quicken to its haste, so pip, starting over with nothing, isn't swamped
 */
static int nightmareArrival(void) {
  int into = (int)(game.frames - game.nightmareFrom);
  return into >= NIGHTMARE_SETTLE * 60 ? 256 : into * 256 / (NIGHTMARE_SETTLE * 60);
}

/** how far the nightmare has worsened, 0 (as it arrives) to 256 (as the sweet tooth comes); 0 outside it */
static int nightmareRamp(void) {
  if (game.phase != 2) return 0;
  int into = nightmareSeconds();
  return into >= NIGHTMARE_LENGTH ? 256 : into * 256 / NIGHTMARE_LENGTH;
}

/**
 * hit points grow with the square of the time, to keep up with upgrades that
 * compound, then 20% a minute on top in overtime. elites and the boss are
 * scaled by how quickly the last one fell (see heavyBeaten).
 */
static int32_t enemyHp(EnemyKind kind) {
  float t = stageMinutes();
  float hp = (stats[kind].hp + stats[kind].hpPerMinute * t) * (1.0f + t * t / 4.0f);
  float run = runMinutes();
  if (run > OVERTIME) hp *= powf(1.2f, run - OVERTIME);
  if (heavyKind(kind)) hp = hp * game.heavyScale / 256.0f;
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
  int bonus = (int)stageMinutes() / 2 + RAMP_BITE * nightmareRamp() / 256;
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
  if (!heavyKind(kind) && kind != ENEMY_SPRINKLE) return NULL;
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
  if (kind == ENEMY_WEEPER) e->timer = 80 + rngRange(60);
  if (kind == ENEMY_CRAWLER) e->timer = TRAIL_DROP;
  if (kind == ENEMY_STALKER) e->timer = 90 + rngRange(60);
  if (kind == ENEMY_LURCHER) e->timer = 30 + rngRange(40);
  if (kind == ENEMY_BUTCHER) e->timer = 120;
  if (kind == ENEMY_SWEETTOOTH) e->timer = 150;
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
  int32_t margin = (heavyKind(kind) ? 24 : 12) + 4;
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
  if (game.phase == 2) {
    // the nightmare: its own kinds, arriving quickly one after another; as it worsens,
    // fewer husks and more of the dangerous ones
    int r = nightmareRamp();
    int n = nightmareSeconds();
    switch (kind) {
      case ENEMY_HUSK: return 100 - 45 * r / 256;
      case ENEMY_CRAWLER: return n < 15 ? 0 : 25;
      case ENEMY_LURCHER: return n < 40 ? 0 : 22 + 18 * r / 256;
      case ENEMY_WEEPER: return n < 70 || aliveEnemies(ENEMY_WEEPER) >= 4 + 2 * r / 256 ? 0 : 15 + 5 * r / 256;
      case ENEMY_BROOD: return n < 100 ? 0 : 15 + 10 * r / 256;
      case ENEMY_STALKER: return n < 130 || aliveEnemies(ENEMY_STALKER) >= 3 + 3 * r / 256 ? 0 : 12 + 12 * r / 256;
      default: return 0;
    }
  }
  // the first phase: every kind arrives before the five minutes are up, each on its own so it can be learnt
  switch (kind) {
    case ENEMY_GUMMY: return 100;
    case ENEMY_JELLY: return s < 30 ? 0 : mini(40, 20 + (s - 30) / 6);
    case ENEMY_BONBON: return s < 45 ? 0 : mini(30, 10 + (s - 45) / 8);
    case ENEMY_FIZZ: return s < 60 || aliveEnemies(ENEMY_FIZZ) >= 6 ? 0 : mini(20, 8 + (s - 60) / 10);
    case ENEMY_GUMBALL: return s < 75 ? 0 : mini(25, 8 + (s - 75) / 10);
    // a few shooters go a long way
    case ENEMY_CORN: return s < 100 || aliveEnemies(ENEMY_CORN) >= 4 + s / 120 ? 0 : mini(22, 8 + (s - 100) / 10);
    case ENEMY_MACARON: return s < 130 ? 0 : mini(18, 6 + (s - 130) / 12);
    case ENEMY_FLOSS: return s < 160 || aliveEnemies(ENEMY_FLOSS) >= 3 ? 0 : 10;
    case ENEMY_JAWBREAKER: return s < 195 ? 0 : mini(14, 5 + (s - 195) / 15);
    case ENEMY_LICORICE: return s < 225 || aliveEnemies(ENEMY_LICORICE) >= 2 ? 0 : 6;
    case ENEMY_BLOWER: return s < 255 || aliveEnemies(ENEMY_BLOWER) >= 3 ? 0 : 10;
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
  return game.phase == 2 ? ENEMY_HUSK : ENEMY_GUMMY;
}

static void dropHazardKind(HazardKind kind, int32_t x, int32_t y, uint16_t life);

/** the nightmare's events: rings of husks, hands from the floor, butchers, and at the last the sweet tooth */
static void nightmareEvents(void) {
  if (game.handsTimer && --game.handsTimer == 0) {
    game.handsTimer = HANDS_EVERY - HANDS_EVERY / 2 * nightmareRamp() / 256;
    // one under pip, two close by
    dropHazardKind(HAZARD_HANDS, game.hero.x, game.hero.y, HANDS_LIFE);
    for (int i = 0; i < 2; i++) {
      int16_t a = (int16_t)rngRange(32768);
      dropHazardKind(HAZARD_HANDS, game.hero.x + fixCos(a) * 30 / 16, game.hero.y + fixSin(a) * 30 / 16, HANDS_LIFE);
    }
  }
  if ((game.frames - game.nightmareFrom) % 60 != 0) return;
  int n = nightmareSeconds();
  if (n % 45 == 0 && n > 0) {
    int ring = 14 + n / 15;
    for (int i = 0; i < ring; i++) spawnEnemy(ENEMY_HUSK, i * 32768 / ring, 0);
  }
  if (n == 80 || n == 160 || n == 200) {
    sfxPlay(SFX_ROAR);
    spawnEnemy(ENEMY_BUTCHER, rngRange(32768), 8);
  }
  if (n == NIGHTMARE_LENGTH && !gameBoss()) {
    sfxPlay(SFX_ROAR);
    game.bossWarning = 150;
    Enemy *tooth = spawnEnemyAt(ENEMY_SWEETTOOTH, game.hero.x, game.hero.y - TO_FIX(VIEW_HALF_H + 40));
    if (tooth) {
      // it arrives calm: rage comes at half health
      tooth->flavour = 0;
      game.bossMaxHp = tooth->hp;
    }
  }
}

static void spawnTick(void) {
  int s = (int)seconds();
  if (game.spawnTimer > 0) {
    game.spawnTimer--;
  } else {
    int interval = 48 - s / 5;
    int floor = s >= OVERTIME * 60 ? 6 : 9;
    int count = 1 + s / 45;
    if (game.phase == 2) {
      // the nightmare comes on thick and fast
      // it starts gentler than the first phase ended, and comes on thick and fast
      int n = nightmareSeconds();
      interval = 36 - n / 7;
      floor = 6 - 2 * nightmareRamp() / 256;
      count = 2 + n / 40 + 2 * nightmareRamp() / 256;
      // a breath first, while pip finds its feet
      if (n < NIGHTMARE_CALM) {
        interval = 48;
        count = 1;
      }
    }
    game.spawnTimer = interval < floor ? floor : interval;
    for (int i = 0; i < count && aliveEnemies(ENEMY_KINDS) < MAX_ENEMIES; i++) {
      int16_t angle = (int16_t)rngRange(32768);
      // running away only runs into more of them: most spawns land ahead of pip
      if (game.hero.moving && rngRange(100) < 60) angle = (int16_t)(game.hero.facing - 4500 + rngRange(9000));
      spawnEnemy(pickKind(s), angle, rngRange(24));
    }
  }
  if (game.state != STATE_PLAY || s == 0) return;
  if (game.phase == 2) {
    nightmareEvents();
    return;
  }
  if (game.frames % 60 != 0) return;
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
  // pool full. a gem right where this one drops takes its value and grows;
  // otherwise the gem left farthest behind pip comes here, bringing its value
  // with it, so gems are always where pip is and none of their xp is lost
  int nearest = 0, farthest = 0;
  int32_t nearestDistance = 0x7fffffff, farthestDistance = -1;
  for (int i = 0; i < MAX_GEMS; i++) {
    const Gem *g = &game.gems[i];
    int32_t d = absi(g->x - x) + absi(g->y - y);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = i;
    }
    int32_t behind = absi(g->x - game.hero.x) + absi(g->y - game.hero.y);
    if (!g->pulled && behind > farthestDistance) {
      farthestDistance = behind;
      farthest = i;
    }
  }
  Gem *g = &game.gems[nearest];
  if (nearestDistance > TO_FIX(GEM_MERGE_DISTANCE) && farthestDistance >= 0) {
    g = &game.gems[farthest];
    g->x = x;
    g->y = y;
  }
  g->value = (int16_t)mini(g->value + value, GEM_MAX_VALUE);
  g->size = g->value >= 10 ? 2 : g->value >= 4 ? 1 : 0;
}

const Enemy *gameBoss(void) {
  for (int i = 0; i < MAX_ENEMIES; i++) {
    const Enemy *e = &game.enemies[i];
    if (e->alive && (e->kind == ENEMY_KING || e->kind == ENEMY_SWEETTOOTH)) return e;
  }
  return NULL;
}

int32_t gameBossMaxHp(void) {
  return game.bossMaxHp;
}

MusicTrack gameMusic(void) {
  const Enemy *boss = gameBoss();
  if (boss) return boss->kind == ENEMY_SWEETTOOTH ? MUSIC_SWEETTOOTH : MUSIC_KING;
  return game.phase == 2 ? MUSIC_NIGHTMARE : MUSIC_CANDY;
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
    // blood in the nightmare, confetti again once it's beaten
    bool blood = (game.phase == 2 && game.state != STATE_WIN) || game.transition > 0;
    *p = (Pop){ .alive = true, .blood = blood, .x = x, .y = y };
    return;
  }
}

/** blood on the floor; the oldest goes when there's no room */
static void addDecal(int32_t x, int32_t y) {
  Decal *d = &game.decals[game.nextDecal];
  game.nextDecal = (uint8_t)((game.nextDecal + 1) % MAX_DECALS);
  *d = (Decal){ .alive = true, .variant = (uint8_t)rngRange(3), .x = x, .y = y };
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
  game.phase = 1;
  game.hudDirty = true;
}

static void levelCheck(void) {
  while (game.xp >= game.xpNext) {
    game.xp -= game.xpNext;
    game.level++;
    // the nightmare's levels come dearer
    game.xpNext = game.phase == 2 ? 8 + game.level * 6 : 4 + game.level * 3;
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
  musicPlay(MUSIC_GAMEOVER);
  sfxPlay(SFX_CRASH);
  game.hudDirty = true;
}

void gameShowWin(void) {
  // everything left in the nightmare is gone with it
  for (int i = 0; i < MAX_ENEMIES; i++) game.enemies[i].alive = false;
  for (int i = 0; i < MAX_SHOTS; i++) game.shots[i].alive = false;
  for (int i = 0; i < MAX_HAZARDS; i++) game.hazards[i].alive = false;
  for (int i = 0; i < MAX_BOLTS; i++) game.bolts[i].alive = false;
  for (int i = 0; i < MAX_PUDDLES; i++) game.puddles[i].alive = false;
  game.scytheTime = 0;
  game.phase = 2;
  game.transition = 0;
  game.state = STATE_WIN;
  game.stateTimer = 0;
  game.newBest = false;
  musicPlay(MUSIC_WIN);
  musicVolume(60);
  game.hudDirty = true;
}

/** the sweet tooth falls: the nightmare is over */
static void win(void) {
  gameShowWin();
  game.newBest = seconds() > game.best;
  if (game.newBest) game.best = seconds();
  registry.flags |= REGISTRY_WON;
  gameRunEnded();
}

/** hurts pip, after armour; false once pip has crashed */
static bool hurtHero(int damage) {
  if (game.hero.invincible || game.boosts[BOOST_STAR] || game.state != STATE_PLAY) return true;
  damage -= game.upgrades[UP_ARMOR];
  if (damage < 1) damage = 1;
  game.hero.hp -= damage;
  game.hero.invincible = HURT_GRACE;
  // a hit breaks the sweet streak
  game.streak = 0;
  game.hudDirty = true;
  sfxPlay(SFX_HURT);
  if (game.hero.hp > 0) return true;
  game.hero.hp = 0;
  die();
  return false;
}

/**
 * a blow pip was clearly warned of, like the sweet tooth's stomp: the brief
 * grace after an ordinary hit doesn't save pip from it, though longer graces
 * (after a level-up, or the star) still do
 */
static bool hurtHeroWarned(int damage) {
  if (game.hero.invincible > HURT_GRACE) return true;
  game.hero.invincible = 0;
  return hurtHero(damage);
}

// --- damage -----------------------------------------------------------------------

/** pop rocks bursts only chain this deep, so one pop can't take the whole screen */
#define BURST_DEPTH 3
#define BURST_RADIUS 24

static void hitEnemy(Enemy *e, int16_t damage, int depth);

static void popEnemy(Enemy *e, int depth) {
  e->alive = false;
  if (game.phase == 2) addDecal(e->x, e->y);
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
  if (game.streak < 255) game.streak++;
  // lifeblood: a pop may heal pip
  static const uint8_t lifebloodChance[] = { 0, 25, 40, 60 };
  int life = game.upgrades[UP_LIFEBLOOD];
  if (life && game.state == STATE_PLAY && game.hero.hp < game.hero.maxHp && rngRange(100) < lifebloodChance[life]) game.hero.hp++;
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
      // and with it, the candy world goes
      if (game.phase == 1 && game.state == STATE_PLAY) game.nightmareDue = NIGHTMARE_DELAY;
    } else {
      dropPickup(randomPickup(), e->x, e->y);
    }
  } else {
    dropGem(e->x, e->y, stats[e->kind].gem);
    // now and then a pickup: rarely from gummies, which come in crowds
    if (rngRange(1000) < (e->kind == ENEMY_GUMMY ? 6 : 25)) dropPickup(randomPickup(), e->x, e->y);
  }
  if (e->kind == ENEMY_BROOD) {
    for (int i = 0; i < 5; i++) {
      int16_t a = (int16_t)(i * 32768 / 5 + rngRange(2000));
      Enemy *m = spawnEnemyAt(ENEMY_MITE, e->x + fixCos(a) * 8 / 16, e->y + fixSin(a) * 8 / 16);
      if (m) m->flash = 8;
    }
  }
  if (e->kind == ENEMY_SWEETTOOTH && game.state == STATE_PLAY) {
    win();
    return;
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
  if (e->kind == ENEMY_SWEETTOOTH && !e->flavour && e->hp * 2 < game.bossMaxHp) {
    // its eye bursts, and it goes wild
    e->flavour = 1;
    sfxPlay(SFX_ROAR);
  }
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
    if (held & CART_KEY_LEFT) dx--;
    if (held & CART_KEY_RIGHT) dx++;
    if (held & CART_KEY_UP) dy--;
    if (held & CART_KEY_DOWN) dy++;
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
    int32_t reach = (27 * swirlScale() >> 8) + 10;
    int16_t damage = swirlDamage();
    int count = swirlCount();
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || e->hitBy == game.swirlSerial) continue;
      int32_t dx = e->x - game.hero.x;
      int32_t dy = e->y - game.hero.y;
      // big bodies are hit at their edge, not their middle
      int32_t bodyReach = reach + stats[e->kind].radius - 8;
      if (absi(dx) > TO_FIX(bodyReach) || absi(dy) > TO_FIX(bodyReach)) continue;
      int32_t d = lengthPx(dx, dy);
      if (d > bodyReach) continue;
      bool hit = d < HERO_RADIUS + stats[e->kind].radius - 8;
      for (int s = 0; s < count && !hit; s++) {
        int16_t a = (int16_t)(game.hero.facing + s * 32768 / count);
        // inside +-85 degrees of this swirl's direction
        int32_t dot = FROM_FIX(dx) * fixCos(a) + FROM_FIX(dy) * fixSin(a);
        hit = dot > d * 357;
      }
      if (!hit) continue;
      e->hitBy = game.swirlSerial;
      knockBack(e, dx, dy, d);
      strike(e, damage);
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
      int32_t reach = 13 + stats[e->kind].radius;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      e->orbitCool = LOLLY_COOLDOWN;
      int32_t hx = e->x - game.hero.x;
      int32_t hy = e->y - game.hero.y;
      knockBack(e, hx, hy, lengthPx(hx, hy));
      hitEnemy(e, damage, 0);
    }
  }
}

// --- the nightmare's weapons ------------------------------------------------------

static int16_t angleTo(int32_t dx, int32_t dy);

/** the bone scythe: frames between swings, the swing's length, its reach (pixels) and its damage (quarters of a swirl's) */
static const uint16_t scytheEvery[] = { 0, 240, 190, 150 };
#define SCYTHE_FRAMES 22
static const uint8_t scytheReaches[] = { 0, 48, 54, 60 };
static const uint8_t scytheQuarters[] = { 0, 12, 14, 16 };
/** the haunted teeth: frames between volleys, teeth a volley, monsters each bites through */
static const uint16_t teethEvery[] = { 0, 100, 75, 55 };
static const uint8_t teethVolley[] = { 0, 1, 2, 3 };
static const uint8_t teethBites[] = { 0, 2, 3, 4 };
#define BOLT_SPEED 760
#define BOLT_LIFE 90
#define BOLT_SEEK 140
/** pip's blood: how long a puddle lasts, how wide it burns, and its sting (percent of a swirl) four times a second */
static const uint16_t poolLife[] = { 0, 120, 160, 200 };
static const uint8_t poolRadius[] = { 0, 9, 11, 13 };
static const uint8_t poolSting[] = { 0, 35, 45, 55 };
#define POOL_DROP 9
#define POOL_TICK 15
/** shadow pips swirl this many frames after pip, each at this share of its damage (percent) */
#define SHADOW_ECHO 8
#define SHADOW_SHARE 60
/** they stand this far from pip (pixels), their ring turning this much a frame */
#define SHADOW_RING 34
#define SHADOW_TURN 120

static bool marked(const uint8_t *mask, int i) {
  return mask[i >> 3] & (1 << (i & 7));
}

static void mark(uint8_t *mask, int i) {
  mask[i >> 3] |= (uint8_t)(1 << (i & 7));
}

int16_t scytheAngle(void) {
  // once round, starting where pip faces
  return (int16_t)(game.hero.facing + (SCYTHE_FRAMES - game.scytheTime) * 32768 / SCYTHE_FRAMES);
}

int scytheReach(void) {
  return game.scytheTime ? scytheReaches[game.upgrades[UP_SCYTHE]] : 0;
}

static void updateScythe(void) {
  int level = game.upgrades[UP_SCYTHE];
  if (!level) return;
  if (game.scytheTime == 0) {
    if (++game.scytheCooldown < scytheEvery[level]) return;
    game.scytheCooldown = 0;
    game.scytheTime = SCYTHE_FRAMES;
    memset(game.scytheHit, 0, sizeof(game.scytheHit));
    if (game.state == STATE_PLAY) sfxPlay(SFX_CLEAVE);
    return;
  }
  game.scytheTime--;
  // whatever the blade passes this frame: within its reach, and within a few degrees of it
  int16_t a = scytheAngle();
  int32_t reach = scytheReaches[level];
  int16_t damage = (int16_t)(swirlDamage() * scytheQuarters[level] / 4);
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (!e->alive || marked(game.scytheHit, i) || airborne(e)) continue;
    int32_t dx = e->x - game.hero.x;
    int32_t dy = e->y - game.hero.y;
    int32_t bodyReach = reach + stats[e->kind].radius;
    if (absi(dx) > TO_FIX(bodyReach) || absi(dy) > TO_FIX(bodyReach)) continue;
    int32_t d = lengthPx(dx, dy);
    if (d > bodyReach || d == 0) continue;
    // cos 12 degrees: the blade moves about 16 a frame, so nothing slips between frames
    if (FROM_FIX(dx) * fixCos(a) + FROM_FIX(dy) * fixSin(a) < d * 4006) continue;
    mark(game.scytheHit, i);
    // a heavy blow: it throws them well back
    for (int k = 0; k < 3; k++) knockBack(e, dx, dy, d);
    hitEnemy(e, damage, 0);
  }
}

/** the monster nearest a point within a range, or -1 */
static int nearestEnemy(int32_t x, int32_t y, int32_t range, int skip) {
  int best = -1;
  int32_t bestD = range;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    const Enemy *e = &game.enemies[i];
    if (!e->alive || i == skip || airborne(e)) continue;
    int32_t dx = e->x - x;
    int32_t dy = e->y - y;
    if (absi(dx) > TO_FIX(bestD) || absi(dy) > TO_FIX(bestD)) continue;
    int32_t d = lengthPx(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

static void updateTeeth(void) {
  int level = game.upgrades[UP_TEETH];
  int16_t damage = (int16_t)(swirlDamage() * 6 / 5);
  for (int b = 0; b < MAX_BOLTS; b++) {
    Bolt *t = &game.bolts[b];
    if (!t->alive) continue;
    if (--t->life == 0) {
      t->alive = false;
      continue;
    }
    // it turns towards the nearest monster, keeping its speed
    int target = nearestEnemy(t->x, t->y, BOLT_SEEK, t->last);
    if (target >= 0) {
      int32_t dx = game.enemies[target].x - t->x;
      int32_t dy = game.enemies[target].y - t->y;
      int32_t d = lengthPx(dx, dy);
      if (d > 0) {
        int32_t vx = t->vx * 5 + FROM_FIX(dx) * BOLT_SPEED / d * 2;
        int32_t vy = t->vy * 5 + FROM_FIX(dy) * BOLT_SPEED / d * 2;
        int32_t v = isqrt((uint32_t)(vx * vx + vy * vy));
        if (v > 0) {
          t->vx = (int16_t)(vx * BOLT_SPEED / v);
          t->vy = (int16_t)(vy * BOLT_SPEED / v);
        }
      }
    }
    t->x += t->vx;
    t->y += t->vy;
    int hit = nearestEnemy(t->x, t->y, 9, t->last);
    if (hit < 0) continue;
    Enemy *e = &game.enemies[hit];
    if (lengthPx(e->x - t->x, e->y - t->y) > 5 + stats[e->kind].radius) continue;
    t->last = (uint8_t)hit;
    hitEnemy(e, damage, 0);
    if (--t->bites == 0) {
      t->alive = false;
      addPop(t->x, t->y);
    }
  }
  if (!level || ++game.teethCooldown < teethEvery[level]) return;
  game.teethCooldown = 0;
  // a volley, fanned out towards whatever's nearest
  int first = nearestEnemy(game.hero.x, game.hero.y, 200, -1);
  int16_t aim = game.hero.facing;
  if (first >= 0) {
    const Enemy *e = &game.enemies[first];
    int32_t dx = e->x - game.hero.x;
    int32_t dy = e->y - game.hero.y;
    int32_t d = lengthPx(dx, dy);
    if (d > 0) aim = angleTo(dx, dy);
  }
  int n = teethVolley[level];
  for (int k = 0; k < n; k++) {
    for (int b = 0; b < MAX_BOLTS; b++) {
      Bolt *t = &game.bolts[b];
      if (t->alive) continue;
      int16_t a = (int16_t)(aim + (k - (n - 1) / 2) * 2400);
      *t = (Bolt){ .alive = true, .bites = teethBites[level], .life = BOLT_LIFE, .last = 0xff, .x = game.hero.x, .y = game.hero.y };
      t->vx = (int16_t)(fixCos(a) * BOLT_SPEED / 4096);
      t->vy = (int16_t)(fixSin(a) * BOLT_SPEED / 4096);
      break;
    }
  }
  if (game.state == STATE_PLAY) sfxPlay(SFX_BLINK);
}

static void updatePool(void) {
  int level = game.upgrades[UP_POOL];
  for (int i = 0; i < MAX_PUDDLES; i++)
    if (game.puddles[i].alive && --game.puddles[i].life == 0) game.puddles[i].alive = false;
  if (!level) return;
  // pip bleeds as it goes; standing still, a little at a time
  if (++game.poolTimer >= (game.hero.moving ? POOL_DROP : POOL_DROP * 3)) {
    game.poolTimer = 0;
    int slot = 0;
    for (int i = 0; i < MAX_PUDDLES; i++) {
      if (!game.puddles[i].alive) {
        slot = i;
        break;
      }
      // all down: the oldest dries first
      if (game.puddles[i].life < game.puddles[slot].life) slot = i;
    }
    game.puddles[slot] = (Puddle){ .alive = true, .life = poolLife[level], .x = game.hero.x, .y = game.hero.y + TO_FIX(4) };
  }
  if (game.frames % POOL_TICK) return;
  // whatever stands in the blood burns, once a tick however many puddles it's in
  uint8_t burnt[(MAX_ENEMIES + 7) / 8] = { 0 };
  int32_t radius = poolRadius[level];
  int16_t sting = (int16_t)(swirlDamage() * poolSting[level] / 100);
  if (sting < 1) sting = 1;
  for (int p = 0; p < MAX_PUDDLES; p++) {
    const Puddle *pd = &game.puddles[p];
    if (!pd->alive) continue;
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || marked(burnt, i) || airborne(e)) continue;
      int32_t reach = radius + stats[e->kind].radius - 2;
      int32_t dx = e->x - pd->x;
      int32_t dy = e->y - pd->y;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      mark(burnt, i);
      hitEnemy(e, sting, 0);
    }
  }
}

int shadowCount(void) {
  return game.upgrades[UP_SHADOW];
}

void shadowPosition(int i, int32_t *x, int32_t *y) {
  int16_t a = (int16_t)(game.shadowAngle + i * 65536 / shadowCount());
  *x = game.hero.x + fixCos(a) * SHADOW_RING / 16;
  *y = game.hero.y + fixSin(a) * SHADOW_RING / 16;
}

int shadowSwirl(void) {
  return game.shadowSwirlTime <= SLASH_FRAMES ? game.shadowSwirlTime : 0;
}

static void updateShadow(void) {
  int count = shadowCount();
  if (!count) return;
  game.shadowAngle += SHADOW_TURN;
  // they echo each of pip's swirls a moment after
  if (game.swirlTime == SLASH_FRAMES) game.shadowSwirlTime = SLASH_FRAMES + SHADOW_ECHO;
  if (game.shadowSwirlTime == 0) return;
  game.shadowSwirlTime--;
  if (game.shadowSwirlTime == SLASH_FRAMES - 1) memset(game.shadowHit, 0, sizeof(game.shadowHit));
  if (game.shadowSwirlTime > SLASH_FRAMES) return;
  int elapsed = SLASH_FRAMES - game.shadowSwirlTime;
  if (elapsed < 2 || elapsed > 10) return;
  int32_t reach = (27 * swirlScale() >> 8) + 10;
  int16_t damage = (int16_t)(swirlDamage() * SHADOW_SHARE / 100);
  int arcs = swirlCount();
  for (int s = 0; s < count; s++) {
    int32_t sx, sy;
    shadowPosition(s, &sx, &sy);
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || marked(game.shadowHit[s], i)) continue;
      int32_t dx = e->x - sx;
      int32_t dy = e->y - sy;
      int32_t bodyReach = reach + stats[e->kind].radius - 8;
      if (absi(dx) > TO_FIX(bodyReach) || absi(dy) > TO_FIX(bodyReach)) continue;
      int32_t d = lengthPx(dx, dy);
      if (d > bodyReach) continue;
      bool hit = d < HERO_RADIUS + stats[e->kind].radius - 8;
      for (int k = 0; k < arcs && !hit; k++) {
        int16_t a = (int16_t)(game.hero.facing + k * 32768 / arcs);
        hit = FROM_FIX(dx) * fixCos(a) + FROM_FIX(dy) * fixSin(a) > d * 357;
      }
      if (!hit) continue;
      mark(game.shadowHit[s], i);
      knockBack(e, dx, dy, d);
      strike(e, damage);
    }
  }
}

/** watching eyes circle wider than the lollipops would, the other way round, and bite this hard (of a swirl's) */
#define EYE_RADIUS 50
#define EYE_TURN -380
#define EYE_BITE 120
#define EYE_COOLDOWN 20

int eyeCount(void) {
  return game.upgrades[UP_EYES];
}

void eyePosition(int i, int32_t *x, int32_t *y) {
  int16_t a = (int16_t)(game.eyeAngle + i * 65536 / eyeCount());
  *x = game.hero.x + fixCos(a) * EYE_RADIUS / 16;
  *y = game.hero.y + fixSin(a) * EYE_RADIUS / 16;
}

static void updateEyes(void) {
  int count = eyeCount();
  if (!count) return;
  game.eyeAngle += EYE_TURN;
  int16_t damage = (int16_t)(swirlDamage() * EYE_BITE / 100);
  for (int l = 0; l < count; l++) {
    int32_t ex, ey;
    eyePosition(l, &ex, &ey);
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || e->orbitCool || airborne(e)) continue;
      int32_t dx = e->x - ex;
      int32_t dy = e->y - ey;
      int32_t reach = 9 + stats[e->kind].radius;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach) || lengthPx(dx, dy) > reach) continue;
      e->orbitCool = EYE_COOLDOWN;
      int32_t hx = e->x - game.hero.x;
      int32_t hy = e->y - game.hero.y;
      knockBack(e, hx, hy, lengthPx(hx, hy));
      hitEnemy(e, damage, 0);
    }
  }
}

/** the banshee wail: frames between wails, how far its ring spreads (pixels) and its damage (of a swirl's) */
static const uint16_t wailEvery[] = { 0, 300, 250, 200 };
static const uint8_t wailReach[] = { 0, 64, 78, 92 };
static const uint8_t wailShare[] = { 0, 80, 100, 125 };
#define WAIL_FRAMES 24

int wailRadius(void) {
  int level = game.upgrades[UP_WAIL];
  if (!level || !game.wailTime) return 0;
  return wailReach[level] * (WAIL_FRAMES - game.wailTime + 1) / WAIL_FRAMES;
}

static void updateWail(void) {
  int level = game.upgrades[UP_WAIL];
  if (!level) return;
  if (game.wailTime == 0) {
    if (++game.wailCooldown < wailEvery[level]) return;
    game.wailCooldown = 0;
    game.wailTime = WAIL_FRAMES;
    memset(game.wailHit, 0, sizeof(game.wailHit));
    if (game.state == STATE_PLAY) sfxPlay(SFX_WEEP);
    return;
  }
  game.wailTime--;
  int32_t radius = wailRadius();
  int16_t damage = (int16_t)(swirlDamage() * wailShare[level] / 100);
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (!e->alive || marked(game.wailHit, i) || airborne(e)) continue;
    int32_t dx = e->x - game.hero.x;
    int32_t dy = e->y - game.hero.y;
    int32_t bodyReach = radius + stats[e->kind].radius;
    if (absi(dx) > TO_FIX(bodyReach) || absi(dy) > TO_FIX(bodyReach)) continue;
    int32_t d = lengthPx(dx, dy);
    if (d > bodyReach || d == 0) continue;
    mark(game.wailHit, i);
    // it blows them well back
    for (int k = 0; k < 2; k++) knockBack(e, dx, dy, d);
    hitEnemy(e, damage, 0);
  }
}

/** cold dread: monsters this close to pip (pixels) are slowed this much a level (percent) */
#define DREAD_RADIUS 60
static const uint8_t dreadSlow[] = { 0, 15, 25, 35 };

int dreadRadius(void) {
  return game.upgrades[UP_DREAD] ? DREAD_RADIUS : 0;
}

static void dropHazardKind(HazardKind kind, int32_t x, int32_t y, uint16_t life) {
  for (int i = 0; i < MAX_HAZARDS; i++) {
    Hazard *h = &game.hazards[i];
    if (h->alive) continue;
    *h = (Hazard){ .alive = true, .kind = kind, .life = life, .x = x, .y = y };
    return;
  }
}

static void dropHazard(int32_t x, int32_t y) {
  dropHazardKind(HAZARD_STICKY, x, y, STICKY_LIFE);
}

/** a pellet of some kind from an enemy in a fixed direction */
static void fireKind(const Enemy *from, ShotKind kind, int16_t angle, int32_t speed) {
  for (int i = 0; i < MAX_SHOTS; i++) {
    Shot *s = &game.shots[i];
    if (s->alive) continue;
    *s = (Shot){
      .alive = true,
      .kind = kind,
      .life = SHOT_LIFE,
      .x = from->x,
      .y = from->y,
      .vx = (int16_t)(fixCos(angle) * speed / 4096),
      .vy = (int16_t)(fixSin(angle) * speed / 4096),
    };
    return;
  }
}

/** the angle from an enemy to pip */
static int16_t angleTo(int32_t dx, int32_t dy) {
  // a coarse atan2 by search: plenty for aiming
  int16_t best = 0;
  int32_t bestDot = -0x7fffffff;
  for (int a = 0; a < 32768; a += 256) {
    int32_t dot = FROM_FIX(dx) * fixCos((int16_t)a) + FROM_FIX(dy) * fixSin((int16_t)a);
    if (dot > bestDot) {
      bestDot = dot;
      best = (int16_t)a;
    }
  }
  return best;
}

/** sets a lunge going towards pip */
static void aimLunge(Enemy *e, int32_t dx, int32_t dy, int32_t d, int32_t speed) {
  e->vx = (int16_t)(FROM_FIX(dx) * speed / d);
  e->vy = (int16_t)(FROM_FIX(dy) * speed / d);
}

/** the sweet tooth comes down: a shockwave that hurts pip if near, and teeth flung out from it */
static void stomp(Enemy *e, bool wild) {
  int radius = wild ? STOMP_RADIUS_WILD : STOMP_RADIUS;
  if (game.state == STATE_PLAY) sfxPlay(SFX_BOOM);
  addPop(e->x, e->y);
  int32_t px = game.hero.x - e->x;
  int32_t py = game.hero.y - e->y;
  if (absi(px) < TO_FIX(radius) && absi(py) < TO_FIX(radius) && lengthPx(px, py) < radius)
    hurtHeroWarned(STOMP_BITE + biteBonus());
  int count = wild ? 20 : 12;
  int16_t turn = (int16_t)rngRange(32768);
  for (int i = 0; i < count; i++) fireKind(e, SHOT_TOOTH, (int16_t)(turn + i * 32768 / count), TOOTH_SPEED * 3 / 4);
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
    case ENEMY_CRAWLER:
      if (--e->timer == 0) {
        e->timer = TRAIL_DROP;
        dropHazardKind(HAZARD_BLOOD, e->x, e->y, TRAIL_LIFE);
      }
      break;
    case ENEMY_WEEPER: {
      if (--e->timer == 0) {
        e->timer = 130 + rngRange(30);
        int16_t a = angleTo(dx, dy);
        for (int i = -1; i <= 1; i++) fireKind(e, SHOT_BLOOD, (int16_t)(a + i * 1300), WEEP_SPEED);
        if (game.state == STATE_PLAY) sfxPlay(SFX_WEEP);
      }
      int32_t mx = FROM_FIX(dx) * speed / d;
      int32_t my = FROM_FIX(dy) * speed / d;
      if (d > 130) {
        e->x += mx;
        e->y += my;
      } else if (d < 90) {
        e->x -= mx / 2;
        e->y -= my / 2;
      }
      return;
    }
    case ENEMY_LURCHER:
      // twitches, lunges, then lunges again
      switch (e->mode) {
        case LUNGE_STALK:
          if (e->timer) e->timer--;
          if (e->timer == 0 && d < 100) {
            e->mode = LUNGE_WINDUP;
            e->timer = e->aux ? 12 : 30;
            aimLunge(e, dx, dy, d, LUNGE_SPEED);
            return;
          }
          break;
        case LUNGE_WINDUP:
          if (--e->timer == 0) {
            e->mode = LUNGE_DASH;
            e->timer = LUNGE_FRAMES;
            if (game.state == STATE_PLAY) sfxPlay(SFX_LUNGE);
          }
          return;
        case LUNGE_DASH:
          e->x += e->vx;
          e->y += e->vy;
          if (--e->timer) return;
          if (!e->aux) {
            // the second lunge, re-aimed
            e->aux = 1;
            e->mode = LUNGE_WINDUP;
            e->timer = 12;
            aimLunge(e, dx, dy, d, LUNGE_SPEED);
          } else {
            e->aux = 0;
            e->mode = LUNGE_REST;
            e->timer = 60;
          }
          return;
        default:
          if (--e->timer == 0) {
            e->mode = LUNGE_STALK;
            e->timer = 40 + rngRange(40);
          }
          return;
      }
      break;
    case ENEMY_STALKER:
      switch (e->mode) {
        case LUNGE_STALK:
          if (--e->timer) break;
          // vanish, and mark where it'll come back: beside pip
          e->mode = LUNGE_GONE;
          e->timer = 45;
          {
            int16_t a = (int16_t)rngRange(32768);
            e->tx = game.hero.x + fixCos(a) * 36 / 16;
            e->ty = game.hero.y + fixSin(a) * 36 / 16;
          }
          if (game.state == STATE_PLAY) sfxPlay(SFX_BLINK);
          return;
        case LUNGE_GONE:
          if (--e->timer) return;
          e->x = e->tx;
          e->y = e->ty;
          e->mode = LUNGE_WINDUP;
          e->timer = 24;
          return;
        case LUNGE_WINDUP:
          if (--e->timer) return;
          aimLunge(e, dx, dy, d, LUNGE_SPEED - 40);
          e->mode = LUNGE_DASH;
          e->timer = LUNGE_FRAMES - 2;
          if (game.state == STATE_PLAY) sfxPlay(SFX_LUNGE);
          return;
        case LUNGE_DASH:
          e->x += e->vx;
          e->y += e->vy;
          if (--e->timer == 0) {
            e->mode = LUNGE_REST;
            e->timer = 40;
          }
          return;
        default:
          if (--e->timer == 0) {
            e->mode = LUNGE_STALK;
            e->timer = 150 + rngRange(60);
          }
          return;
      }
      break;
    case ENEMY_BUTCHER:
      // alternates a cleave in front of it and a charge
      switch (e->mode) {
        case LUNGE_STALK:
          if (--e->timer) break;
          e->mode = LUNGE_WINDUP;
          e->timer = e->aux ? 30 : 40;
          aimLunge(e, dx, dy, d, 620);
          return;
        case LUNGE_WINDUP:
          if (--e->timer) return;
          if (e->aux) {
            e->mode = LUNGE_DASH;
            e->timer = 28;
            if (game.state == STATE_PLAY) sfxPlay(SFX_LUNGE);
            return;
          }
          // the cleave: everything in a wedge in front
          if (game.state == STATE_PLAY) sfxPlay(SFX_CLEAVE);
          if (d < 50) {
            int32_t facing = FROM_FIX(dx) * e->vx + FROM_FIX(dy) * e->vy;
            if (facing > 0 && facing * 10 > d * 620 * 3) hurtHero(stats[ENEMY_BUTCHER].bite + biteBonus());
          }
          e->aux = 1;
          e->mode = LUNGE_REST;
          e->timer = 30;
          return;
        case LUNGE_DASH:
          e->x += e->vx;
          e->y += e->vy;
          if (--e->timer == 0) {
            e->aux = 0;
            e->mode = LUNGE_REST;
            e->timer = 40;
          }
          return;
        default:
          if (--e->timer == 0) {
            e->mode = LUNGE_STALK;
            e->timer = 90;
          }
          return;
      }
      break;
    case ENEMY_SWEETTOOTH: {
      bool wild = e->flavour;
      if (wild) speed = speed * 3 / 2;
      switch (e->mode) {
        case LUNGE_STALK:
          if (e->cooldown) e->cooldown--;
          // staying close is punished: it rears up, then stomps
          if (!e->cooldown && d < STOMP_TRIGGER) {
            e->mode = LUNGE_STOMP;
            e->timer = wild ? STOMP_WINDUP_WILD : STOMP_WINDUP;
            if (game.state == STATE_PLAY) sfxPlay(SFX_ROAR);
            return;
          }
          if (--e->timer) break;
          e->timer = wild ? 70 : 150;
          e->aux = (uint8_t)((e->aux + 1) % 3);
          if (e->aux == 0) {
            // a spray of teeth: a fan at pip, or a full ring when wild
            int16_t a = angleTo(dx, dy);
            int count = wild ? 16 : 9;
            for (int i = 0; i < count; i++) {
              int16_t shot = wild ? (int16_t)(i * 32768 / count) : (int16_t)(a + (i - count / 2) * 1100);
              fireKind(e, SHOT_TOOTH, shot, TOOTH_SPEED);
            }
            if (game.state == STATE_PLAY) sfxPlay(SFX_SHOOT);
          } else if (e->aux == 1) {
            // it calls the nightmare in; wild, lurchers come with the husks
            for (int i = 0; i < (wild ? 9 : 6); i++) {
              int16_t a = (int16_t)(i * 32768 / (wild ? 9 : 6));
              EnemyKind kind = wild && i % 3 == 0 ? ENEMY_LURCHER : ENEMY_HUSK;
              spawnEnemyAt(kind, e->x + fixCos(a) * 30 / 16, e->y + fixSin(a) * 30 / 16);
            }
          } else {
            e->mode = LUNGE_WINDUP;
            e->timer = wild ? 34 : 50;
            // wild, it lunges again straight after
            e->head = wild ? 1 : 0;
            aimLunge(e, dx, dy, d, wild ? 720 : 640);
            if (game.state == STATE_PLAY) sfxPlay(SFX_ROAR);
            return;
          }
          break;
        case LUNGE_STOMP:
          if (--e->timer) return;
          stomp(e, wild);
          e->mode = LUNGE_STALK;
          e->timer = wild ? 40 : 60;
          e->cooldown = wild ? STOMP_COOLDOWN_WILD : STOMP_COOLDOWN;
          return;
        case LUNGE_WINDUP:
          if (--e->timer == 0) {
            e->mode = LUNGE_DASH;
            e->timer = 34;
          }
          return;
        case LUNGE_DASH:
          e->x += e->vx;
          e->y += e->vy;
          if (--e->timer == 0) {
            if (e->head) {
              // round again, quicker
              e->head--;
              e->mode = LUNGE_WINDUP;
              e->timer = 18;
              aimLunge(e, dx, dy, d, 760);
              if (game.state == STATE_PLAY) sfxPlay(SFX_LUNGE);
              return;
            }
            e->mode = LUNGE_STALK;
            e->timer = wild ? 60 : 90;
          }
          return;
        default:
          e->mode = LUNGE_STALK;
          return;
      }
      break;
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
  int m = (int)stageMinutes();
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
    if (game.phase == 2) speed += speed * (NIGHTMARE_HASTE * nightmareArrival() + RAMP_HASTE * nightmareRamp()) / 25600;
    // cold dread: near pip they falter
    if (game.upgrades[UP_DREAD] && d < DREAD_RADIUS) speed -= speed * dreadSlow[game.upgrades[UP_DREAD]] / 100;
    if (e->flash) speed /= 3;
    steer(e, dx, dy, d, speed);
    if (!e->alive || airborne(e)) continue;
    // touching pip
    if (d < HERO_RADIUS + stats[e->kind].radius && !hurtHero(stats[e->kind].bite + biteBonus())) return;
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
      int32_t room = TO_FIX(9 + stats[b->kind].radius);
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
      bool close = d < 15;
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
    if (absi(dx) > TO_FIX(10) || absi(dy) > TO_FIX(10) || lengthPx(dx, dy) > 10) continue;
    if (game.hero.invincible || game.state != STATE_PLAY) continue;
    s->alive = false;
    if (!hurtHero((s->kind == SHOT_TOOTH ? SHOT_BITE + 4 : SHOT_BITE) + biteBonus())) return;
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
    if (absi(dx) > TO_FIX(18) || absi(dy) > TO_FIX(18) || lengthPx(dx, dy) > 18) continue;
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
    if (h->kind == HAZARD_HANDS) {
      // they warn, then burst up and grab whatever's there
      if (h->life == HANDS_RISE) sfxPlay(SFX_HANDS);
      if (h->life <= HANDS_RISE && h->life > 10 && absi(dx) < TO_FIX(HANDS_RADIUS) && absi(dy) < TO_FIX(HANDS_RADIUS))
        if (!hurtHero(HANDS_BITE + biteBonus())) return;
      continue;
    }
    if (absi(dx) < TO_FIX(STICKY_RADIUS) && absi(dy) < TO_FIX(STICKY_RADIUS)) {
      game.sticky = STICKY_LINGER;
      if (h->kind == HAZARD_BLOOD && !hurtHero(TRAIL_BITE + biteBonus() / 2)) return;
    }
  }
}

// --- the change to the nightmare ---------------------------------------------------------

// the transition's beats, in frames
#define T_IMPLODE 90
#define T_DARK 170
#define T_CRY 230
#define T_ZOOM_IN 200
#define T_ZOOMED 290
#define T_ZOOM_OUT 420
#define T_UNZOOMED 500
/** how dim it gets, out of 256, while pip cries */
#define DIM 110

bool heroCrying(void) {
  return game.phase == 2 && (game.transition == 0 || game.transition >= T_CRY);
}

int transitionLight(void) {
  int t = game.transition;
  if (t < T_IMPLODE) return 256;
  if (t < T_DARK) return 256 - (256 - DIM) * (t - T_IMPLODE) / (T_DARK - T_IMPLODE);
  if (t < T_UNZOOMED) return DIM;
  return DIM + (256 - DIM) * (t - T_UNZOOMED) / (TRANSITION_FRAMES - T_UNZOOMED);
}

int transitionZoom(void) {
  int t = game.transition;
  if (t < T_ZOOM_IN || t >= T_UNZOOMED) return 256;
  if (t < T_ZOOMED) return 256 + 512 * (t - T_ZOOM_IN) / (T_ZOOMED - T_ZOOM_IN);
  if (t < T_ZOOM_OUT) return 768;
  return 768 - 512 * (t - T_ZOOM_OUT) / (T_UNZOOMED - T_ZOOM_OUT);
}

/**
 * the music stalls, everything implodes in blood, the lights go down, and
 * the camera closes in on pip, crying, before the nightmare begins. the
 * clock and everything in the world wait while it plays.
 */
static void updateTransition(void) {
  int t = ++game.transition;
  if (t < T_IMPLODE) {
    // the tape stalls
    musicWarp(1000 - 750 * t / T_IMPLODE);
    musicVolume(60 - 40 * t / T_IMPLODE);
  }
  if (t == T_IMPLODE) {
    musicStop();
    sfxPlay(SFX_SPLAT);
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive) continue;
      e->alive = false;
      addDecal(e->x, e->y);
      addPop(e->x, e->y);
    }
    for (int i = 0; i < MAX_SHOTS; i++) game.shots[i].alive = false;
    for (int i = 0; i < MAX_HAZARDS; i++) game.hazards[i].alive = false;
    for (int i = 0; i < MAX_PICKUPS; i++) game.pickups[i].alive = false;
    for (int b = 0; b < BOOSTS; b++) game.boosts[b] = 0;
  }
  if (t == T_DARK) {
    game.phase = 2;
    registry.flags |= REGISTRY_NIGHTMARE;
    // pip wakes in the nightmare with nothing: every upgrade gone, back to the first level
    memset(game.upgrades, 0, sizeof(game.upgrades));
    game.level = 1;
    game.xp = 0;
    game.xpQuarters = 0;
    game.xpNext = 14;
    game.pendingLevels = 0;
    game.hero.maxHp = game.hero.hp = 100;
    for (int i = 0; i < MAX_GEMS; i++) game.gems[i].alive = false;
    game.heavyScale = 256;
    game.nightmareFrom = game.frames;
    game.hudDirty = true;
  }
  if (t == T_CRY + 20) sfxPlay(SFX_SOB);
  if (t == T_UNZOOMED) {
    musicPlay(MUSIC_NIGHTMARE);
    musicVolume(60);
  }
  updatePops();
  if (t >= TRANSITION_FRAMES) {
    game.transition = 0;
    game.hero.invincible = 120;
    game.spawnTimer = 20;
    game.handsTimer = HANDS_EVERY / 2;
    game.hudDirty = true;
  }
}

void gameStartNightmare(void) {
  gameReset(STATE_PLAY);
  musicStop();
  // straight to the dark, where the change wipes pip clean and the nightmare's clock starts
  game.transition = T_DARK - 1;
  game.hudDirty = true;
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
      if (game.transition) {
        updateTransition();
        break;
      }
      if (game.phase == 1 && game.nightmareDue && --game.nightmareDue == 0) {
        game.transition = 1;
        break;
      }
      // the king's music plays on after it falls, until the tape stalls
      if (!game.nightmareDue && !musicPlaying(gameMusic())) musicPlay(gameMusic());
      game.frames++;
      if (game.frames % 60 == 0) game.hudDirty = true;
      if (game.hero.invincible) game.hero.invincible--;
      moveHero(held);
      spawnTick();
      updateSwirl();
      updateLollies();
      updateScythe();
      updateTeeth();
      updatePool();
      updateShadow();
      updateEyes();
      updateWail();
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
    case STATE_WIN:
      // confetti while it says you've won
      if (game.stateTimer < WIN_CHEER && game.stateTimer % 5 == 0)
        addPop(game.hero.x + TO_FIX(rngRange(240) - 120), game.hero.y + TO_FIX(rngRange(150) - 75));
      if (game.stateTimer == WIN_CHEER) musicCurdle();
      game.stateTimer++;
      updatePops();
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
