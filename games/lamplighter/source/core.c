// lamplighter's side of the cart contract (games/shared/source/cart.h): input to actions, the
// save, save states and the frame. the rules are in game.c, the drawing in render.c and hud.c.
#include <string.h>

#include "audio.h"
#include "cart.h"
#include "draw.h"
#include "game.h"
#include "hud.h"
#include "render.h"

/** what the game has to tell its host, from game_event */
enum {
  EVENT_NONE = 0,
  /** dawn has broken and the score has been shown: the site's ending takes over */
  EVENT_DAWN = 1,
};

/** most audio one call can mix: a few frames' worth at any common rate */
#define AUDIO_MAX 4096
static int16_t audioBuffer[AUDIO_MAX * 2];

/** the save, little endian: a tag, the best score, flags, the fastest dawn in seconds */
#define SAVE_SIZE 16
#define SAVE_BEST 4
#define SAVE_FLAGS 8
#define SAVE_FASTEST 12
#define FLAG_DAWN 1
static const uint8_t SAVE_TAG[4] = { 'L', 'L', 'S', '1' };
static uint8_t save[SAVE_SIZE];
static int saveChanged;

static uint32_t lastKeys;
static int pendingEvent;

#define DIRECTIONS (CART_KEY_UP | CART_KEY_DOWN | CART_KEY_LEFT | CART_KEY_RIGHT)

// --- saves --------------------------------------------------------------------------------------

static void put32(int at, uint32_t v) {
  for (int i = 0; i < 4; i++) save[at + i] = (uint8_t)(v >> (i * 8));
}

static uint32_t get32(int at) {
  return save[at] | save[at + 1] << 8 | save[at + 2] << 16 | (uint32_t)save[at + 3] << 24;
}

static void syncSave(void) {
  uint8_t before[SAVE_SIZE];
  memcpy(before, save, sizeof(save));
  memcpy(save, SAVE_TAG, 4);
  put32(SAVE_BEST, game.best);
  put32(SAVE_FLAGS, game.dawnSeen ? FLAG_DAWN : 0);
  put32(SAVE_FASTEST, game.fastestDawn);
  if (memcmp(before, save, sizeof(save)) != 0) saveChanged = 1;
}

static void loadSave(void) {
  if (memcmp(save, SAVE_TAG, 4) != 0) return;
  game.best = get32(SAVE_BEST);
  game.dawnSeen = (get32(SAVE_FLAGS) & FLAG_DAWN) != 0;
  game.fastestDawn = get32(SAVE_FASTEST);
}

void gameRunEnded(void) {
  if (game.score > game.best) game.best = game.score;
  syncSave();
}

int game_save_size(void) {
  return SAVE_SIZE;
}

uint8_t *game_save_buffer(void) {
  return save;
}

void game_save_sync(void) {
  syncSave();
}

int game_save_changed(void) {
  int changed = saveChanged;
  saveChanged = 0;
  return changed;
}

// --- actions --------------------------------------------------------------------------------------

static void toTitle(void) {
  gameReset(STATE_TITLE);
  musicPlay(MUSIC_TITLE);
  musicVolume(60);
}

static void handleInput(uint32_t down) {
  switch (game.state) {
    case STATE_TITLE:
      if (game.stateTimer > 20 && (down & (CART_KEY_START | CART_KEY_A))) gameStart();
      break;
    case STATE_PLAY:
      if (down & CART_KEY_START) {
        game.state = STATE_PAUSE;
        musicVolume(20);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_PAUSE:
      if (down & CART_KEY_START) {
        game.state = STATE_PLAY;
        musicVolume(60);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_GAMEOVER:
      // straight back in: start, or a direction once the moment's passed
      if ((game.stateTimer > 40 && (down & (CART_KEY_START | CART_KEY_A))) || (game.stateTimer > 90 && (down & DIRECTIONS))) gameStart();
      break;
    case STATE_DAWN:
      if (game.stateTimer > DAWN_SCORE + 60 && (down & (CART_KEY_START | CART_KEY_A))) {
        toTitle();
        sfxPlay(SFX_SELECT);
      }
      break;
    default: break;
  }
}

// --- the platform's calls ---------------------------------------------------------------------

void game_init(int sampleRate) {
  audioInit(sampleRate);
  memset(save, 0, sizeof(save));
}

void game_boot(void) {
  gameReset(STATE_TITLE);
  loadSave();
  musicPlay(MUSIC_TITLE);
}

void game_reset(void) {
  toTitle();
}

int game_on_title(void) {
  return game.state == STATE_TITLE;
}

int game_event(void) {
  int event = pendingEvent;
  pendingEvent = EVENT_NONE;
  return event;
}

void game_skip_to_win(void) {
  gameSkipToDawn();
}

void game_frame(uint32_t keys, int touching, int touchX, int touchY) {
  (void)touching;
  (void)touchX;
  (void)touchY;
  uint32_t down = keys & ~lastKeys;
  lastKeys = keys;
  handleInput(down);
  gameUpdate(keys, down);
  if (game.state == STATE_DAWN && game.stateTimer == DAWN_EVENT) pendingEvent = EVENT_DAWN;
  if (game.state == STATE_TITLE) renderTitle();
  else renderTop();
  hudOverlay();
  hudDraw();
  drawPresent(IDENTITY, IDENTITY);
  audioFrame();
}

uint32_t *game_screens_pointer(void) {
  return screens;
}

int game_audio(int frames) {
  if (frames > AUDIO_MAX) frames = AUDIO_MAX;
  if (frames < 0) frames = 0;
  audioMix(audioBuffer, frames);
  return frames;
}

int16_t *game_audio_buffer(void) {
  return audioBuffer;
}

// --- save states ----------------------------------------------------------------------------------

#define STATE_TAG 0x4c4c5331u /* "LLS1" */

typedef struct {
  uint32_t tag;
  uint32_t size;
  Game game;
} State;

static State state;

uint8_t *game_state_buffer(void) {
  return (uint8_t *)&state;
}

int game_state_save(void) {
  state.tag = STATE_TAG;
  state.size = sizeof(State);
  state.game = game;
  return (int)sizeof(State);
}

static MusicTrack trackFor(GameState s) {
  switch (s) {
    case STATE_TITLE: return MUSIC_TITLE;
    case STATE_DAWN: return MUSIC_DAWN;
    case STATE_GAMEOVER: return MUSIC_GAMEOVER;
    default: return game.bossActive ? MUSIC_BOSS : MUSIC_NIGHT;
  }
}

int game_state_load(int size) {
  if (size != (int)sizeof(State) || state.tag != STATE_TAG || state.size != sizeof(State)) return -1;
  // the record belongs to the save, not to the state
  uint32_t best = game.best, fastest = game.fastestDawn;
  bool dawnSeen = game.dawnSeen;
  game = state.game;
  game.best = best;
  game.fastestDawn = fastest;
  game.dawnSeen = dawnSeen;
  if (game.state == STATE_REVEAL && !game.bossActive) musicStop();
  else {
    musicPlay(trackFor(game.state));
    musicVolume(game.state == STATE_PAUSE ? 20 : 60);
  }
  return 0;
}
