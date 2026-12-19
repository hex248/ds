// sweet slasher: a tiny survive-the-swarm game for the 3ds xl. the top screen
// is the arena, the touch screen holds stats and upgrade cards. this file
// turns input into game actions and is the whole of what a platform calls.
#include "core.h"

#include <math.h>
#include <string.h>

#include "audio.h"
#include "fixed.h"
#include "game.h"
#include "hud.h"
#include "render.h"

uint32_t ss_screens[SCREENS_STRIDE * SCREENS_H];
int16_t fixSinTable[4096];

/** most audio one call can mix: a few frames' worth at any common rate */
#define AUDIO_MAX 4096
static int16_t audioBuffer[AUDIO_MAX * 2];

static const uint8_t SAVE_TAG[4] = { 'S', 'S', 'B', '1' };
static uint8_t save[SS_SAVE_SIZE];
static int saveChanged;

static uint32_t lastKeys;
static int lastTouching;

/** frames pip can't be hurt after levelling up (2 seconds) */
#define LEVEL_UP_GRACE 120

void fixInit(void) {
  for (int i = 0; i < 4096; i++) fixSinTable[i] = (int16_t)lrintf(sinf((float)i * 6.2831853f / 4096.0f) * 4096.0f);
}

// --- actions ------------------------------------------------------------------------

static void startRun(void) {
  gameReset(STATE_PLAY);
  musicStart();
  musicVolume(60);
  sfxPlay(SFX_START);
}

static void pickUpgrade(int card) {
  gameApplyUpgrade(game.choices[card]);
  sfxPlay(SFX_SELECT);
  game.pendingLevels--;
  if (game.pendingLevels > 0) {
    gameRollChoices();
  } else {
    game.state = STATE_PLAY;
    // a moment to get clear of the crowd before it can bite again
    if (game.hero.invincible < LEVEL_UP_GRACE) game.hero.invincible = LEVEL_UP_GRACE;
    musicVolume(60);
  }
  game.hudDirty = true;
}

static void handleInput(uint32_t down, bool tapped, int tx, int ty) {
  switch (game.state) {
    case STATE_TITLE:
      if (tapped || (down & (SS_KEY_START | SS_KEY_A))) startRun();
      break;
    case STATE_PLAY:
      if (down & SS_KEY_START) {
        game.state = STATE_PAUSE;
        musicVolume(20);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_PAUSE:
      if (down & SS_KEY_START) {
        game.state = STATE_PLAY;
        musicVolume(60);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_LEVELUP:
      if (down & SS_KEY_LEFT && game.choice > 0) {
        game.choice--;
        sfxPlay(SFX_SELECT);
      }
      if (down & SS_KEY_RIGHT && game.choice < 2) {
        game.choice++;
        sfxPlay(SFX_SELECT);
      }
      if (down & SS_KEY_A) pickUpgrade(game.choice);
      else if (tapped) {
        int card = hudCardAt(tx, ty);
        if (card >= 0) pickUpgrade(card);
      }
      break;
    case STATE_GAMEOVER:
      if (game.stateTimer > 60 && (tapped || (down & (SS_KEY_START | SS_KEY_A)))) startRun();
      break;
  }
}

// --- saves --------------------------------------------------------------------------

void gameBestChanged(void) {
  memcpy(save, SAVE_TAG, 4);
  for (int i = 0; i < 4; i++) save[4 + i] = (uint8_t)(game.best >> (i * 8));
  saveChanged = 1;
}

static uint32_t savedBest(void) {
  if (memcmp(save, SAVE_TAG, 4) != 0) return 0;
  return save[4] | save[5] << 8 | save[6] << 16 | (uint32_t)save[7] << 24;
}

uint32_t *ss_screens_pointer(void) {
  return ss_screens;
}

uint8_t *ss_save_buffer(void) {
  return save;
}

int ss_save_changed(void) {
  int changed = saveChanged;
  saveChanged = 0;
  return changed;
}

// --- the platform's calls -------------------------------------------------------------

void ss_init(int sampleRate) {
  fixInit();
  audioInit(sampleRate);
  hudInit();
  memset(save, 0, sizeof(save));
}

void ss_boot(void) {
  gameReset(STATE_TITLE);
  game.best = savedBest();
  hudInvalidate();
  renderTop();
  hudDraw();
}

void ss_reset(void) {
  musicStop();
  uint32_t best = game.best;
  gameReset(STATE_TITLE);
  game.best = best;
  hudInvalidate();
}

int ss_on_title(void) {
  return game.state == STATE_TITLE;
}

void ss_frame(uint32_t keys, int touching, int touchX, int touchY) {
  uint32_t down = keys & ~lastKeys;
  bool tapped = touching && !lastTouching;
  lastKeys = keys;
  lastTouching = touching;
  handleInput(down, tapped, touchX, touchY);
  gameUpdate(keys, down);
  renderTop();
  hudDraw();
  audioFrame();
}

int ss_audio(int frames) {
  if (frames > AUDIO_MAX) frames = AUDIO_MAX;
  if (frames < 0) frames = 0;
  audioMix(audioBuffer, frames);
  return frames;
}

int16_t *ss_audio_buffer(void) {
  return audioBuffer;
}

// --- save states ----------------------------------------------------------------------

#define STATE_TAG 0x53535331u /* "SSS1" */

typedef struct {
  uint32_t tag;
  uint32_t size;
  uint32_t rng;
  Game game;
} State;

static State state;

uint8_t *ss_state_buffer(void) {
  return (uint8_t *)&state;
}

int ss_state_save(void) {
  state.tag = STATE_TAG;
  state.size = sizeof(State);
  state.rng = gameRngState();
  state.game = game;
  return (int)sizeof(State);
}

int ss_state_load(int size) {
  if (size != (int)sizeof(State) || state.tag != STATE_TAG || state.size != sizeof(State)) return -1;
  // the best time belongs to the save, not to the state
  uint32_t best = game.best;
  game = state.game;
  game.best = best;
  gameSetRngState(state.rng);
  if (game.state == STATE_TITLE || game.state == STATE_GAMEOVER) musicStop();
  else {
    musicStart();
    musicVolume(game.state == STATE_PAUSE ? 20 : 60);
  }
  hudInvalidate();
  return 0;
}
