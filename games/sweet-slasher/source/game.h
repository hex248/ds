// sweet slasher: shared game state.
// positions are world pixels in 24.8 fixed point; the camera keeps the hero centred.
#pragma once

#include <stdbool.h>
#include <stdint.h>

#define FIX 8
#define TO_FIX(px) ((int32_t)(px) << FIX)
#define FROM_FIX(v) ((v) >> FIX)

#define MAX_ENEMIES 80
#define MAX_GEMS 32
#define MAX_POPS 8
#define MAX_SLASHES 4

#define SLASH_FRAMES 14

typedef enum { STATE_TITLE, STATE_PLAY, STATE_PAUSE, STATE_LEVELUP, STATE_GAMEOVER } GameState;

typedef enum { ENEMY_GUMMY, ENEMY_JELLY } EnemyKind;

typedef enum {
  UP_DAMAGE,
  UP_SPEED,
  UP_SIZE,
  UP_TWIN,
  UP_FEET,
  UP_HEART,
  UP_MAGNET,
  UP_COUNT,
} Upgrade;

typedef struct {
  bool alive;
  uint8_t kind;
  uint8_t flavour;
  uint8_t flash;
  int32_t x, y;
  int16_t hp;
  /** serial of the last swirl that hit this enemy, so each swirl hits once */
  uint16_t hitBy;
} Enemy;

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
  int32_t x, y;
} Pop;

typedef struct {
  int32_t x, y;
  int16_t hp, maxHp;
  /** facing angle in libnds units (32768 per turn), screen y down */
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
  uint8_t pendingLevels;
  Upgrade choices[3];
  uint8_t choice;
  uint8_t upgrades[UP_COUNT];

  Hero hero;
  Enemy enemies[MAX_ENEMIES];
  Gem gems[MAX_GEMS];
  Pop pops[MAX_POPS];

  /** frames until the next swirl, and frames left on the current one (0 = none) */
  uint16_t swirlCooldown;
  uint8_t swirlTime;
  uint16_t swirlSerial;

  uint16_t spawnTimer;
  uint32_t best;
  bool newBest;
  uint16_t stateTimer;
  /** the hud redraws when this changes */
  bool hudDirty;
} Game;

extern Game game;

void gameReset(GameState state);
void gameUpdate(uint32_t held, uint32_t down);
void gameApplyUpgrade(Upgrade up);
void gameRollChoices(void);
uint8_t upgradeMax(Upgrade up);

int swirlCount(void);
/** swirl scale in 8.8 fixed point */
int32_t swirlScale(void);
int16_t swirlDamage(void);
uint32_t seconds(void);
