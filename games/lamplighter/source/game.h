// lamplighter: the game's state and rules. an old lamplighter walks a bamboo grove at night,
// lighting paper lanterns; each wakes a hitodama that trails behind him, and he guides the line to
// a little shrine. thirty wisps on, the shrine stops taking them.
//
// positions are in fine units, FINE to a pixel; the grid is TILE pixels a tile (assets.h).
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "maze.h"

#define FINE 16
#define TILE_FINE (16 * FINE)

/** the boss's arena starts this many rows down; the rows above are sky */
#define ARENA_TOP 4

#define MAX_LAMPS 14
#define MAX_LINE 40
#define MAX_SPARKS 160
#define MAX_SHED 10
#define MAX_EMBERS 16
#define MAX_EYES 11

/** wisps guided home before the boss comes */
#define WISPS_TO_BOSS 30
#define LIVES 3
#define FPS 60

typedef enum {
  STATE_TITLE,
  STATE_PLAY,
  STATE_PAUSE,
  /** the dark, the line, or the boss got him: a moment before the next life, or the end */
  STATE_DYING,
  /** the thirtieth wisp: the shrine refuses, and the camera goes up to see why */
  STATE_REVEAL,
  /** the boss is beaten and the sun comes up */
  STATE_DAWN,
  STATE_GAMEOVER,
} GameState;

typedef enum { DIR_NONE = -1, DIR_RIGHT, DIR_LEFT, DIR_DOWN, DIR_UP } Dir;

typedef struct {
  /** the tile he's on or leaving, the direction he's going, and how far into the next tile */
  int8_t tx, ty;
  int8_t dir;
  /** the way the player asked for, kept a moment so a turn pressed early still happens */
  int8_t want;
  uint8_t wantTimer;
  /** where he was looking last, for the sprite when he stops */
  int8_t facing;
  bool moving;
  /** fine units travelled from tx, ty towards the next tile, 0..TILE_FINE */
  int16_t progress;
  /** this step runs into his own line: he'll die half way */
  bool doomed;
  /** frames of the walk cycle */
  uint16_t walk;
  /** frames he can't be hurt (after a life is lost in the boss fight) */
  uint16_t safe;
} Hero;

typedef enum { LAMP_UNLIT, LAMP_LIT } LampState;

typedef struct {
  /** the wall tile it hangs on; the path tile in front (below) is where it's lit from */
  int8_t x, y;
  uint8_t state;
  /** frames of burning left, and how many it started with */
  uint16_t burn, burnMax;
} Lamp;

typedef struct {
  /** the lamp it came from, or -1 (shed by the boss) */
  int8_t lamp;
  /** frames since it joined; it flies from where it woke to its place in the line */
  uint8_t age;
  /** fine units it's still behind its place, after a wisp ahead of it faded */
  int16_t lag;
  /** where it woke, in pixels */
  int16_t fromX, fromY;
} Wisp;

typedef enum {
  SPARK_NONE,
  /** a wisp going home: rises from where it was to the shrine, and up */
  SPARK_SOUL,
  /** a wisp fading as its lamp goes out */
  SPARK_FADE,
  /** a mote of flame, drifting up */
  SPARK_MOTE,
  /** a mote pulled towards the boss's mouth */
  SPARK_WIND,
  /** a wisp scattering when he's lost */
  SPARK_SCATTER,
  /** light flying from a lamp to the boss */
  SPARK_BEAM,
} SparkKind;

typedef struct {
  uint8_t kind;
  uint8_t age, life;
  /** pixels, 1/16ths */
  int16_t x, y, vx, vy;
  int16_t tx, ty;
} Spark;

/** the boss's attacks */
typedef enum { ATTACK_ARM, ATTACK_EMBERS, ATTACK_SNUFF, ATTACK_GAZE, ATTACK_INHALE, ATTACK_COUNT } Attack;

typedef struct {
  int8_t x, y;
  /** frames: falling while its shadow grows, then burning on the ground */
  uint8_t timer;
  bool active;
} Ember;

typedef struct {
  int8_t x, y;
  uint16_t life;
  /** frames since it was spat, while it arcs down from the boss */
  uint8_t age;
  int16_t fromX, fromY;
  bool active;
} Shed;

typedef struct {
  /** progress to dawn, 0..DAWN_FULL */
  int32_t dawn;
  /** frames until the next attack */
  int16_t nextAttack;
  int16_t nextShed;
  /** the sweep: a row (horizontal) or a column, its warning then its pass */
  bool armActive, armRow, armFromStart;
  int8_t armLane;
  int16_t armTimer;
  /** the gaze: a cone of cold light that crosses the arena */
  int16_t gazeTimer;
  /** the snuff: the mouth opens, then a gust puts out the lamps on one side */
  int16_t snuffTimer;
  bool snuffLeft;
  int16_t inhaleTimer;
  /** frames it's been struck by light, for its flinch */
  uint8_t hurt;
  /** ember volleys so far: the first never lands on him */
  uint8_t volleys;
  /** deliveries so far this fight, and the clock at the last, for the prompts that teach it */
  uint16_t strikes;
  uint32_t struckAt;
  /** frames since it settled over the arena, for its eyes and sway */
  uint32_t clock;
  uint8_t blink[MAX_EYES];
  Ember embers[MAX_EMBERS];
  Shed shed[MAX_SHED];
} Boss;

#define DAWN_FULL 1000000

/** the boss's timings, in frames. the sweep: its warning, its pass along the lane, a moment lingering */
enum { ARM_WARN = 75, ARM_PASS = 32, ARM_LINGER = 20 };
/** an ember: its shadow while it falls, the moment it lands (when it hurts), then burning where it lands */
enum { EMBER_FALL = 64, EMBER_LAND = 6, EMBER_BURN = 40 };
/** the snuff: the mouth opens, the gust, and it's over */
enum { SNUFF_WARN = 60, SNUFF_END = 84 };
enum { GAZE_FRAMES = 300, INHALE_FRAMES = 210 };
/** a shed wisp arcs down from the mouth for this long */
enum { SHED_ARC = 30 };

/** where the gaze looks from: the great eye in the middle, how far it reaches and how wide */
#define GAZE_X 200
#define GAZE_Y 30
#define GAZE_REACH 260
#define GAZE_HALF 0.17f

typedef struct {
  GameState state;
  uint32_t stateTimer;
  uint32_t frame;
  uint32_t rng;
  uint32_t seed;

  Maze maze;
  /**
   * how well each tile is remembered, for the map: SEEN_FULL while it's lit, fading a step every
   * SEEN_STEP frames after, 0 forgotten
   */
  uint8_t seen[GRID_H][GRID_W];

  Hero hero;
  /** the tiles he's passed, newest first: the line follows him along it */
  int8_t trail[MAX_LINE + 2][2];
  Wisp line[MAX_LINE];
  uint8_t lineLength;

  Lamp lamps[MAX_LAMPS];
  uint8_t lampCount;
  int8_t shrineX, shrineY;
  /** frames since the shrine last took souls, for its flare */
  uint16_t shrineFlare;

  /** 0..OIL_FULL */
  int32_t oil;
  uint8_t lives;
  uint32_t score;
  uint32_t best;
  /** wisps guided home this run */
  uint16_t guided;
  /** frames the run has lasted */
  uint32_t runFrames;
  /** the most wisps cashed in at once this run */
  uint8_t longestLine;
  /** why the last life ended, for the game over: the dark, or his own line, or the boss */
  uint8_t cause;

  bool bossActive;
  Boss boss;
  /** the top screen's camera, in pixels above the grove (the reveal pans up into the sky) */
  int16_t cameraY;
  /** frames of screen shake left */
  uint8_t shake;

  Spark sparks[MAX_SPARKS];

  /** the save's record: has dawn ever come, and the fastest it has, in seconds */
  bool dawnSeen;
  uint32_t fastestDawn;
} Game;

#define OIL_FULL 65536

/** the map remembers a tile for SEEN_FULL * SEEN_STEP frames after the light leaves it (15 s) */
#define SEEN_FULL 225
#define SEEN_STEP 4

/** the reveal's timings, in frames: the souls rise, the camera goes up, the boss forms, and down */
enum {
  REVEAL_RISE = 70,
  REVEAL_UP = 190,
  REVEAL_FORMED = 330,
  REVEAL_DOWN = 450,
  /** frames the boss takes to come down into view, from REVEAL_UP */
  REVEAL_DESCEND = 100,
};

/** dawn's timings, in frames: the score shows, then the site is told (its own ending takes over) */
enum {
  DAWN_SCORE = 300,
  DAWN_EVENT = 420,
};

/** from `from` to `to` as t goes 0..span, easing in and out */
int ease(int from, int to, int t, int span);

typedef enum { CAUSE_DARK, CAUSE_LINE, CAUSE_BOSS } Cause;

extern Game game;

void gameReset(GameState state);
void gameUpdate(uint32_t held, uint32_t pressed);
/** a new run */
void gameStart(void);
/** straight to dawn, recording nothing */
void gameSkipToDawn(void);

/** a line delivered (to the shrine, or into a lamp at the boss) tops up his oil, more for a longer line */
void refillOil(int wisps);

/** a tile's centre in pixels */
static inline int tileCentreX(int tx) {
  return tx * 16 + 8;
}
static inline int tileCentreY(int ty) {
  return ty * 16 + 8;
}
/** the hero's position in pixels */
void heroPixel(int *x, int *y);
/** where wisp i of the line is, in pixels */
void wispPixel(int i, int *x, int *y);
/** how light the hero's own flame is: its radius in pixels */
int heroLightRadius(void);
/** 0..1: how far the run has come towards the boss, for the ramp */
float gameRamp(void);
/** a lamp's light radius, by how much it has left to burn */
int lampRadius(const Lamp *lamp);
/** true if he's standing in a lit lantern's light: only then can he find himself on the map */
bool heroInLanternLight(void);

/** the boss (boss.c) */
void bossBegin(void);
void bossUpdate(void);
/** a line delivered to a lit lamp: light flies to the boss */
void bossStrike(int lampIndex, int count);
/** true if an attack catches the tile tx, ty this frame */
bool bossHits(int tx, int ty);
/** true if an ember is burning on the tile: he can't walk into it, as with a wall */
bool bossBurning(int tx, int ty);
/** true if the boss's gaze falls on the pixel x, y */
bool bossGazes(int x, int y);
int bossPhase(void);
/** the boss's mouth, in world pixels (the grove's; the camera may be elsewhere) */
void bossMouth(int *x, int *y);
/** how far the boss is drawn from where it hovers over the arena, in world pixels (it rises in the reveal) */
int bossOffsetY(void);
/** the boss is beaten (boss.c tells the game) */
void gameDawn(void);
/** the gaze's direction, in radians (y down) */
float bossGazeAngle(void);
/** how many tiles of its lane the sweeping arm covers, from its start */
int bossArmReach(void);

/** called when a run ends (game over or dawn), to record the best */
void gameRunEnded(void);
