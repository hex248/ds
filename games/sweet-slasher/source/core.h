// sweet slasher's portable core: everything but the platform. a platform
// (platform/3ds, platform/web) calls ss_init once, ss_boot once the save is in
// place, then ss_frame 60 times a second, and shows ss_screens.
#pragma once

#include <stdbool.h>
#include <stdint.h>

/** the 3ds xl's screens: a wide top and a 4:3 touch screen below */
#define TOP_W 400
#define TOP_H 240
#define BOTTOM_W 320
#define BOTTOM_H 240

/**
 * both screens, top first then the bottom screen left-aligned below it, as
 * 0xaabbggrr pixels (r, g, b, a bytes in memory) with a row stride of TOP_W.
 */
#define SCREENS_STRIDE TOP_W
#define SCREENS_H (TOP_H + BOTTOM_H)
extern uint32_t ss_screens[SCREENS_STRIDE * SCREENS_H];
/** ss_screens, for hosts that can't see c symbols (the web build) */
uint32_t *ss_screens_pointer(void);

/** input bits, in the same order as the site's ds key mask (src/input/bindings.ts) */
enum {
  SS_KEY_RIGHT = 1 << 0,
  SS_KEY_LEFT = 1 << 1,
  SS_KEY_DOWN = 1 << 2,
  SS_KEY_UP = 1 << 3,
  SS_KEY_SELECT = 1 << 4,
  SS_KEY_START = 1 << 5,
  SS_KEY_B = 1 << 6,
  SS_KEY_A = 1 << 7,
  SS_KEY_Y = 1 << 8,
  SS_KEY_X = 1 << 9,
  SS_KEY_L = 1 << 10,
  SS_KEY_R = 1 << 11,
};

/**
 * the battery save: a tag, the best time in seconds, then the candydex (which
 * kinds have been seen, how far pip has got, and how many of each were
 * popped). older saves (just the best time, then a smaller candydex) still load.
 */
#define SS_SAVE_SIZE 144

void ss_init(int sampleRate);
/** where the platform puts the save it loaded, before ss_boot */
uint8_t *ss_save_buffer(void);
void ss_boot(void);
/**
 * jumps straight to the win screen (and so to the ending after it), from
 * anywhere, recording nothing: for showing the ending without playing to it
 */
void ss_skip_to_win(void);
/** runs one frame; touch is in bottom screen pixels */
void ss_frame(uint32_t keys, int touching, int touchX, int touchY);
/** mixes this many stereo frames into ss_audio_buffer, returning the count */
int ss_audio(int frames);
int16_t *ss_audio_buffer(void);
/** true once after each change to the save */
int ss_save_changed(void);
/** bytes in the save, for hosts that can't see c symbols */
int ss_save_size(void);
/** brings the save up to date mid-run (the candydex counts as it goes), for a host about to stop */
void ss_save_sync(void);
void ss_reset(void);
/** what the game has to tell its host, from ss_event */
enum {
  SS_EVENT_NONE = 0,
  /** the game has been beaten, and its ending has played: the site takes over from here */
  SS_EVENT_FINISHED = 1,
  /** the fanfare's over and has turned sour: something's coming */
  SS_EVENT_DREAD = 2,
};

/** the game's latest news for its host, once, then SS_EVENT_NONE */
int ss_event(void);

/** true on the title screen, where a platform may offer to quit */
int ss_on_title(void);

/** save states: the whole game, for the site's state slots */
int ss_state_save(void);
uint8_t *ss_state_buffer(void);
/** reads a state written into ss_state_buffer; 0 on success */
int ss_state_load(int size);
