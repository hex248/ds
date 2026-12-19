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

static const uint8_t SAVE_TAG[4] = { 'S', 'S', 'B', '3' };
/** the first saves held only the best time; the second, a candydex of sixteen kinds */
static const uint8_t SAVE_TAG_V1[4] = { 'S', 'S', 'B', '1' };
static const uint8_t SAVE_TAG_V2[4] = { 'S', 'S', 'B', '2' };
static uint8_t save[SS_SAVE_SIZE];
static int saveChanged;

static uint32_t lastKeys;
static int pendingEvent;
static int lastTouching;

/** frames pip can't be hurt after levelling up (2 seconds) */
#define LEVEL_UP_GRACE 120

void fixInit(void) {
  for (int i = 0; i < 4096; i++) fixSinTable[i] = (int16_t)lrintf(sinf((float)i * 6.2831853f / 4096.0f) * 4096.0f);
}

// --- actions ------------------------------------------------------------------------

static void startRun(void) {
  gameReset(STATE_PLAY);
  musicPlay(MUSIC_CANDY);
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

static void openDex(void) {
  game.state = STATE_DEX;
  game.dexChoice = 0;
  game.dexPage = 0;
  game.hudDirty = true;
  sfxPlay(SFX_SELECT);
}

static void handleDex(uint32_t down, bool tapped, int tx, int ty) {
  int choice = game.dexChoice;
  int columns = DEX_SIZE / 2;
  int size = game.dexPage ? DEX_NIGHTMARE_SIZE : DEX_SIZE;
  if (down & SS_KEY_LEFT && choice % columns > 0) choice--;
  if (down & SS_KEY_RIGHT && choice % columns < columns - 1 && choice + 1 < size) choice++;
  if (down & SS_KEY_UP && choice >= columns) choice -= columns;
  if (down & SS_KEY_DOWN && choice + columns < size) choice += columns;
  int page = game.dexPage;
  // the nightmare's page, once there's been a nightmare
  if (registry.flags & REGISTRY_NIGHTMARE) {
    if (down & (SS_KEY_L | SS_KEY_R)) page ^= 1;
  }
  if (tapped) {
    int at = hudDexAt(tx, ty);
    if (at == HUD_DEX_BACK) down |= SS_KEY_B;
    else if (at == HUD_DEX_PAGE && (registry.flags & REGISTRY_NIGHTMARE)) page ^= 1;
    else if (at >= 0 && at < size) choice = at;
  }
  if (page != game.dexPage) {
    game.dexPage = (uint8_t)page;
    game.dexChoice = 0;
    game.hudDirty = true;
    sfxPlay(SFX_SELECT);
    return;
  }
  if (choice != game.dexChoice) {
    game.dexChoice = (uint8_t)choice;
    game.hudDirty = true;
    sfxPlay(SFX_SELECT);
  }
  if (down & (SS_KEY_B | SS_KEY_Y | SS_KEY_START)) {
    game.state = STATE_TITLE;
    game.hudDirty = true;
    sfxPlay(SFX_SELECT);
  }
}

static void handleInput(uint32_t down, bool tapped, int tx, int ty) {
  switch (game.state) {
    case STATE_TITLE:
      if ((tapped && hudTitleDexAt(tx, ty)) || (down & SS_KEY_Y)) openDex();
      else if (tapped || (down & (SS_KEY_START | SS_KEY_A))) startRun();
      break;
    case STATE_DEX:
      handleDex(down, tapped, tx, ty);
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
    case STATE_WIN:
      // a moment to take it in, then back to the title
      if (game.stateTimer > WIN_FINISHED && (tapped || (down & (SS_KEY_START | SS_KEY_A)))) {
        ss_reset();
        sfxPlay(SFX_SELECT);
      }
      break;
  }
}

// --- saves --------------------------------------------------------------------------

// the save, little endian: tag, best, seen bits, flags, then a pop count per kind
#define SAVE_BEST 4
#define SAVE_SEEN 8
#define SAVE_FLAGS 12
#define SAVE_POPPED 16
#define SAVE_KINDS 32
/** kinds in the second version's save */
#define SAVE_KINDS_V2 16
_Static_assert(SAVE_POPPED + SAVE_KINDS * 4 == SS_SAVE_SIZE, "save layout");
_Static_assert(ENEMY_KINDS <= SAVE_KINDS, "every kind needs a slot in the save");

static void put32(int at, uint32_t v) {
  for (int i = 0; i < 4; i++) save[at + i] = (uint8_t)(v >> (i * 8));
}

static uint32_t get32(int at) {
  return save[at] | save[at + 1] << 8 | save[at + 2] << 16 | (uint32_t)save[at + 3] << 24;
}

/** writes the best time and the candydex into the save, flagging it if anything changed */
static void syncSave(void) {
  uint8_t before[SS_SAVE_SIZE];
  memcpy(before, save, sizeof(save));
  memset(save, 0, sizeof(save));
  memcpy(save, SAVE_TAG, 4);
  put32(SAVE_BEST, game.best);
  put32(SAVE_SEEN, registry.seen);
  put32(SAVE_FLAGS, registry.flags);
  for (int k = 0; k < ENEMY_KINDS; k++) put32(SAVE_POPPED + k * 4, registry.popped[k]);
  if (memcmp(before, save, sizeof(save)) != 0) saveChanged = 1;
}

void gameRunEnded(void) {
  syncSave();
}

/** reads the save the platform loaded into the game; returns the best time */
static uint32_t loadSave(void) {
  memset(&registry, 0, sizeof(registry));
  if (memcmp(save, SAVE_TAG_V1, 4) == 0) return get32(SAVE_BEST);
  // the second version is the same layout, with fewer kinds and no flags
  bool v2 = memcmp(save, SAVE_TAG_V2, 4) == 0;
  if (!v2 && memcmp(save, SAVE_TAG, 4) != 0) return 0;
  registry.seen = get32(SAVE_SEEN);
  registry.flags = v2 ? 0 : get32(SAVE_FLAGS);
  int kinds = v2 ? SAVE_KINDS_V2 : ENEMY_KINDS;
  for (int k = 0; k < kinds; k++) registry.popped[k] = get32(SAVE_POPPED + k * 4);
  return get32(SAVE_BEST);
}

int ss_save_size(void) {
  return SS_SAVE_SIZE;
}

void ss_save_sync(void) {
  syncSave();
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
  game.best = loadSave();
  musicPlay(MUSIC_TITLE);
  hudInvalidate();
  renderTop();
  hudDraw();
}

void ss_reset(void) {
  musicPlay(MUSIC_TITLE);
  musicVolume(60);
  uint32_t best = game.best;
  gameReset(STATE_TITLE);
  game.best = best;
  hudInvalidate();
}

int ss_event(void) {
  int event = pendingEvent;
  pendingEvent = SS_EVENT_NONE;
  return event;
}

void ss_skip_to_win(void) {
  if (game.state == STATE_WIN) return;
  // out of a run, there's no run to end: start one, so the win screen has one to show
  if (game.state == STATE_TITLE || game.state == STATE_DEX || game.state == STATE_GAMEOVER) gameReset(STATE_PLAY);
  gameShowWin();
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
  if (game.state == STATE_WIN && game.stateTimer == WIN_CHEER + 1) pendingEvent = SS_EVENT_DREAD;
  if (game.state == STATE_WIN && game.stateTimer == WIN_FINISHED) pendingEvent = SS_EVENT_FINISHED;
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
  if (game.state == STATE_GAMEOVER || game.state == STATE_WIN) {
    musicStop();
  } else {
    musicPlay(game.state == STATE_TITLE || game.state == STATE_DEX ? MUSIC_TITLE : gameMusic());
    musicVolume(game.state == STATE_PAUSE ? 20 : 60);
  }
  hudInvalidate();
  return 0;
}
