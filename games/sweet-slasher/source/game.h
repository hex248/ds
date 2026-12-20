// sweet slasher: shared game state.
// positions are world pixels in 24.8 fixed point; the camera keeps the hero centred
// on the 400x240 top screen.
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "music.h"

#define FIX 8
#define TO_FIX(px) ((int32_t)(px) * (1 << FIX))
#define FROM_FIX(v) ((v) >> FIX)

#define MAX_ENEMIES 80
#define MAX_GEMS 32
#define MAX_POPS 24
#define MAX_SLASHES 4
#define MAX_SHOTS 32
#define MAX_LOLLIES 3
#define MAX_PICKUPS 8
#define MAX_HAZARDS 32
#define MAX_DECALS 48
#define MAX_BOLTS 12
#define MAX_PUDDLES 24
/** how many frames of pip's path the shadow trails behind */
/** the most shadow pips there can be, one a level */
#define MAX_SHADOWS 3
/** a licorice rope is its head and this many segments */
#define LICORICE_SEGMENTS 6

#define SLASH_FRAMES 14

typedef enum { STATE_TITLE, STATE_PLAY, STATE_PAUSE, STATE_LEVELUP, STATE_GAMEOVER, STATE_DEX, STATE_WIN } GameState;

typedef enum {
  ENEMY_GUMMY,
  ENEMY_JELLY,
  /** winds up, then dashes at where pip was */
  ENEMY_BONBON,
  /** keeps its distance and spits pellets */
  ENEMY_CORN,
  /** splits into gummies when popped */
  ENEMY_GUMBALL,
  /** arms when close, then explodes, hurting everything nearby */
  ENEMY_FIZZ,
  /** hops in arcs; can't be hit in the air, and lands with a shockwave */
  ENEMY_MACARON,
  /** drifts, leaving sticky patches that slow pip */
  ENEMY_FLOSS,
  /** three shells, each cracked by a hit, before it can be hurt */
  ENEMY_JAWBREAKER,
  /** a rope's head: only it can be hurt, and the rope goes with it */
  ENEMY_LICORICE,
  /** one of a licorice rope's segments */
  ENEMY_LICORICE_BODY,
  /** keeps its distance and blows bubbles that drift after pip */
  ENEMY_BLOWER,
  /** a stampede runner: crosses the screen in a straight line */
  ENEMY_SPRINKLE,
  /** the elite, every couple of minutes */
  ENEMY_CAKE,
  /** the boss: fires rings of pellets and calls in gummies */
  ENEMY_KING,
  // the nightmare (kept after the first phase's kinds, so saved counts stay put)
  /** a hollow shell; fast, and many */
  ENEMY_HUSK,
  /** drags itself along, leaving a trail of blood that hurts */
  ENEMY_CRAWLER,
  /** twitches, then lunges twice */
  ENEMY_LURCHER,
  /** keeps away and weeps spreads of blood */
  ENEMY_WEEPER,
  /** bursts into mites */
  ENEMY_BROOD,
  ENEMY_MITE,
  /** vanishes, comes back beside pip, and lunges */
  ENEMY_STALKER,
  /** the nightmare's elite: cleaves and charges */
  ENEMY_BUTCHER,
  /** the last thing in the nightmare */
  ENEMY_SWEETTOOTH,
  ENEMY_KINDS,
} EnemyKind;

/** things on the floor to grab, besides gems */
typedef enum {
  PICKUP_HEART,
  /** move faster for a while */
  PICKUP_SODA,
  /** double damage for a while */
  PICKUP_FIREBALL,
  /** every gem on the map flies to pip */
  PICKUP_VACUUM,
  /** every enemy stops for a while */
  PICKUP_FREEZE,
  /** blasts everything on screen */
  PICKUP_FIREWORK,
  /** can't be hurt for a while */
  PICKUP_STAR,
  PICKUP_KINDS,
} PickupKind;

/** the boosts that run on a timer, in the order they're shown */
typedef enum { BOOST_SODA, BOOST_FIREBALL, BOOST_FREEZE, BOOST_STAR, BOOSTS } Boost;

/** what a bonbon is doing */
typedef enum { BONBON_STALK, BONBON_WINDUP, BONBON_DASH, BONBON_REST } BonbonMode;
/** a fizz bomb chases, then arms and counts down */
typedef enum { FIZZ_CHASE, FIZZ_ARMED } FizzMode;
/** a macaron rests on the ground between hops */
typedef enum { MACARON_GROUND, MACARON_AIR } MacaronMode;

/** lunging things: stalking, winding up, lunging, resting; the sweet tooth also rears up to stomp */
typedef enum { LUNGE_STALK, LUNGE_WINDUP, LUNGE_DASH, LUNGE_REST, LUNGE_GONE, LUNGE_STOMP } LungeMode;

/** the sweet tooth's stomp: how close pip must be to set it off, and how far it reaches (pixels) */
#define STOMP_TRIGGER 56
#define STOMP_RADIUS 58
#define STOMP_RADIUS_WILD 66

typedef enum { SHOT_PELLET, SHOT_BUBBLE, SHOT_BLOOD, SHOT_TOOTH } ShotKind;

typedef enum { HAZARD_STICKY, HAZARD_BLOOD, HAZARD_HANDS } HazardKind;

typedef enum {
  UP_DAMAGE,
  UP_SPEED,
  UP_SIZE,
  UP_TWIN,
  UP_FEET,
  UP_HEART,
  UP_MAGNET,
  UP_ARMOR,
  UP_COCOA,
  UP_ORBIT,
  UP_POPROCKS,
  UP_SUGAR,
  /** a swirl hit may crunch for triple damage */
  UP_CRUNCH,
  /** pops in a row, without being hurt, build up pip's damage */
  UP_STREAK,
  // the nightmare's weapons, offered only once it's begun
  /** a huge bone blade swung all the way round pip every few seconds */
  UP_SCYTHE,
  /** teeth that fly out and hunt down monsters, biting through a few */
  UP_TEETH,
  /** pip bleeds as it goes, and its blood burns whatever stands in it */
  UP_POOL,
  /** shadows of pip circle round it, one a level, and swirl when pip does */
  UP_SHADOW,
  /** some of pip's hits crack bone, for triple damage */
  UP_BONEBREAK,
  /** pops may heal pip */
  UP_LIFEBLOOD,
  /** eyeballs circle pip and bite what they touch */
  UP_EYES,
  /** every few seconds pip wails, and a ring bursts out that hurts and pushes back */
  UP_WAIL,
  /** monsters close to pip slow down */
  UP_DREAD,
  UP_COUNT,
} Upgrade;

/** the first of the nightmare's weapons: from here to UP_COUNT */
#define UP_NIGHTMARE UP_SCYTHE

typedef struct {
  bool alive;
  uint8_t kind;
  uint8_t flavour;
  uint8_t flash;
  int32_t x, y;
  int32_t hp;
  /** serial of the last swirl that hit this enemy, so each swirl hits once */
  uint16_t hitBy;
  /** frames before a lollipop can hit this enemy again */
  uint8_t orbitCool;
  /** per-kind behaviour: a bonbon's mode, and a countdown for it or a corn's next shot */
  uint8_t mode;
  uint8_t timer;
  /** frames before the sweet tooth can stomp again (it sits in what was padding, so states still load) */
  uint8_t cooldown;
  /** a bonbon's dash, a macaron's hop or a sprinkle's run, fixed point pixels per frame */
  int16_t vx, vy;
  /** a jawbreaker's shells left; for a licorice segment, the enemy it follows; 1 once an elite's been hit */
  uint8_t aux;
  /** a licorice segment's head; for the sweet tooth, lunges left in a wild flurry */
  uint8_t head;
  /** where a macaron will land */
  int32_t tx, ty;
  /** the frame it arrived, or for an elite the frame it was first hit, to time the fight */
  uint32_t born;
} Enemy;

typedef struct {
  bool alive;
  uint8_t kind;
  uint8_t life;
  int32_t x, y;
  int16_t vx, vy;
} Shot;

/** one of pip's haunted teeth, hunting */
typedef struct {
  bool alive;
  /** monsters it can still bite through */
  uint8_t bites;
  uint8_t life;
  /** the last monster it bit, so it doesn't bite the same one twice running */
  uint8_t last;
  int32_t x, y;
  int16_t vx, vy;
} Bolt;

/** a puddle of pip's burning blood */
typedef struct {
  bool alive;
  uint16_t life;
  int32_t x, y;
} Puddle;

/** something on the floor that gets in pip's way: floss, a blood trail, or hands about to rise */
typedef struct {
  bool alive;
  uint8_t kind;
  uint16_t life;
  int32_t x, y;
} Hazard;

/** blood left on the floor in the nightmare; it's only for show */
typedef struct {
  bool alive;
  uint8_t variant;
  int32_t x, y;
} Decal;

typedef struct {
  bool alive;
  uint8_t kind;
  /** frames until it's gone */
  uint16_t life;
  int32_t x, y;
} Pickup;

typedef struct {
  bool alive;
  uint8_t size;
  int16_t value;
  int32_t x, y;
  bool pulled;
} Gem;

typedef struct {
  bool alive;
  uint8_t frame;
  /** a burst of blood rather than confetti */
  bool blood;
  int32_t x, y;
} Pop;

typedef struct {
  int32_t x, y;
  int16_t hp, maxHp;
  /** facing angle in fixed.h units (32768 per turn), screen y down */
  int16_t facing;
  bool facingLeft;
  bool moving;
  uint8_t invincible;
  uint16_t walk;
} Hero;

typedef struct {
  GameState state;
  uint32_t frames;
  uint32_t kills;
  uint16_t level;
  uint16_t xp, xpNext;
  /** sugar high's spare quarter points of xp */
  uint8_t xpQuarters;
  uint8_t pendingLevels;
  Upgrade choices[3];
  uint8_t choice;
  uint8_t upgrades[UP_COUNT];

  Hero hero;
  Enemy enemies[MAX_ENEMIES];
  Gem gems[MAX_GEMS];
  Pop pops[MAX_POPS];
  Shot shots[MAX_SHOTS];
  Pickup pickups[MAX_PICKUPS];
  Hazard hazards[MAX_HAZARDS];
  Decal decals[MAX_DECALS];
  uint8_t nextDecal;
  /** 1, then 2 once the nightmare begins */
  uint8_t phase;
  /** frames into the change to the nightmare, or 0 when not changing */
  uint16_t transition;
  /** frames until the next hands rise */
  uint16_t handsTimer;
  /** frames pip stays slowed after leaving sticky floss */
  uint8_t sticky;
  /** elites' and the boss's hit points are scaled by this (8.8 fixed), from how quickly the last one fell */
  uint16_t heavyScale;
  /** frames until a stampede arrives, and the side it comes from (0 left, 1 right, 2 top, 3 bottom) */
  uint8_t stampedeWarning;
  uint8_t stampedeSide;
  /** frames left on each boost, and how long it lasted when it started */
  uint16_t boosts[BOOSTS];
  uint16_t boostLength[BOOSTS];
  uint16_t pickupTimer;
  /** frames left to show the boss warning */
  uint8_t bossWarning;
  /** the boss's hit points when it arrived, for its health bar */
  int32_t bossMaxHp;
  /** kinds seen for the first time this run, for the game over page */
  uint8_t newSeen;
  /** the candydex entry picked, and its page (0, or 1 for the nightmare's) */
  uint8_t dexChoice;
  uint8_t dexPage;

  /** the lollipops' turn about pip, in fixed.h angle units */
  uint16_t orbitAngle;
  uint16_t cocoaTimer;
  /** pops since pip was last hurt, for the sweet streak */
  uint8_t streak;

  /** frames until the next swirl, and frames left on the current one (0 = none) */
  uint16_t swirlCooldown;
  uint8_t swirlTime;
  uint16_t swirlSerial;

  /** the frame the nightmare began on (its clock starts there), and frames left before it begins once the king's fallen */
  uint32_t nightmareFrom;
  uint8_t nightmareDue;

  /** the bone scythe: frames to its next swing, frames left in this one, and who it's already cut */
  uint16_t scytheCooldown;
  uint8_t scytheTime;
  uint8_t scytheHit[(MAX_ENEMIES + 7) / 8];
  /** the haunted teeth: frames to the next volley, and the teeth out hunting */
  uint16_t teethCooldown;
  Bolt bolts[MAX_BOLTS];
  /** pip's blood: frames to the next drop, and the puddles left behind */
  uint8_t poolTimer;
  Puddle puddles[MAX_PUDDLES];
  /** shadow pips: their ring's turn round pip, their swirl, and who each has hit with it */
  uint16_t shadowAngle;
  uint8_t shadowSwirlTime;
  uint8_t shadowHit[MAX_SHADOWS][(MAX_ENEMIES + 7) / 8];
  /** the watching eyes' turn round pip */
  uint16_t eyeAngle;
  /** the banshee wail: frames to the next, frames into the one ringing out (0 = none), and who it's hit */
  uint16_t wailCooldown;
  uint8_t wailTime;
  uint8_t wailHit[(MAX_ENEMIES + 7) / 8];

  uint16_t spawnTimer;
  uint32_t best;
  bool newBest;
  uint16_t stateTimer;
  /** the hud redraws when this changes */
  bool hudDirty;
} Game;

extern Game game;

/**
 * the candydex: which kinds of enemy pip has seen, and how many of each it's
 * popped, over every run. it's kept in the save, so it outlives a reset.
 */
typedef struct {
  uint32_t seen;
  /** REGISTRY_* */
  uint32_t flags;
  uint32_t popped[ENEMY_KINDS];
} Registry;

/** the nightmare has been reached, so the candydex shows its page */
#define REGISTRY_NIGHTMARE 1
/** the sweet tooth has been beaten */
#define REGISTRY_WON 2

extern Registry registry;

/** the candydex's pages, in the order things turn up in a run (licorice segments count as the rope) */
#define DEX_SIZE 14
#define DEX_NIGHTMARE_SIZE 9
extern const EnemyKind DEX_ORDER[DEX_SIZE];
extern const EnemyKind DEX_NIGHTMARE_ORDER[DEX_NIGHTMARE_SIZE];
int dexSeenCount(void);
int dexNightmareSeenCount(void);

/** after the sweet tooth: frames of "you win!!", then of sweet dreams before the game says it's finished */
#define WIN_CHEER 210
#define WIN_FINISHED 360

/** the change to the nightmare: how long it runs, and when pip is shown crying */
#define TRANSITION_FRAMES 570
bool heroCrying(void);
/** 0..256: how bright the top screen is, and how far it's zoomed in on pip (256 = not at all) */
int transitionLight(void);
int transitionZoom(void);

void gameReset(GameState state);
/** a run that starts at the nightmare, from pip waking in the dark (once it's been reached) */
void gameStartNightmare(void);
/** the sweet streak's bonus to pip's damage, in percent */
int streakBonus(void);
/** the random number generator's state, kept with save states */
uint32_t gameRngState(void);
void gameSetRngState(uint32_t state);
/** called by the game when a run ends, to store the best time and the candydex */
void gameRunEnded(void);
void gameUpdate(uint32_t held, uint32_t down);
/** the win screen and its fanfare, with nothing recorded: no best time, no win, no candydex */
void gameShowWin(void);
void gameApplyUpgrade(Upgrade up);
void gameRollChoices(void);
uint8_t upgradeMax(Upgrade up);

int swirlCount(void);
/** the bone scythe's blade, in fixed.h angle units, and its reach in pixels; 0 reach when not swinging */
int16_t scytheAngle(void);
int scytheReach(void);
/** how many shadow pips there are, and where shadow i stands */
int shadowCount(void);
void shadowPosition(int i, int32_t *x, int32_t *y);
/** how many watching eyes there are, and where eye i is */
int eyeCount(void);
void eyePosition(int i, int32_t *x, int32_t *y);
/** how far the banshee wail's ring has spread, in pixels; 0 when it isn't ringing */
int wailRadius(void);
/** how far from pip monsters are slowed by cold dread, in pixels; 0 without it */
int dreadRadius(void);
/** how far shadow pip's swirl has played, like swirlTime; 0 when it isn't swirling */
int shadowSwirl(void);
/** the boss on the field, or NULL */
const Enemy *gameBoss(void);
/** its hit points when it arrived, for the health bar */
int32_t gameBossMaxHp(void);
/** the music a run should have on: a boss's while one is about, otherwise its phase's */
MusicTrack gameMusic(void);
int lollyCount(void);
/** where lollipop i is, in world pixels (fixed point) */
void lollyPosition(int i, int32_t *x, int32_t *y);
/** swirl scale in 8.8 fixed point */
int32_t swirlScale(void);
int16_t swirlDamage(void);
uint32_t seconds(void);
