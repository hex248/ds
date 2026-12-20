// the contract between a native cart and what runs it: the 3ds
// (games/shared/platform/3ds) and the site (src/emu/native-worker.ts, which
// calls these functions by name; games/shared/cart.sh exports them). a
// platform calls game_init once, game_boot once the save is in place, then
// game_frame 60 times a second, and shows the screens.
#pragma once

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

/** input bits, in the same order as the site's ds key mask (src/input/bindings.ts) */
enum {
  CART_KEY_RIGHT = 1 << 0,
  CART_KEY_LEFT = 1 << 1,
  CART_KEY_DOWN = 1 << 2,
  CART_KEY_UP = 1 << 3,
  CART_KEY_SELECT = 1 << 4,
  CART_KEY_START = 1 << 5,
  CART_KEY_B = 1 << 6,
  CART_KEY_A = 1 << 7,
  CART_KEY_Y = 1 << 8,
  CART_KEY_X = 1 << 9,
  CART_KEY_L = 1 << 10,
  CART_KEY_R = 1 << 11,
};

void game_init(int sampleRate);
/** where the platform puts the save it loaded, before game_boot */
uint8_t *game_save_buffer(void);
/** bytes in the save */
int game_save_size(void);
void game_boot(void);
/** runs one frame; touch is in bottom screen pixels */
void game_frame(uint32_t keys, int touching, int touchX, int touchY);
/** both screens, as described at SCREENS_STRIDE */
uint32_t *game_screens_pointer(void);
/** mixes this many stereo frames into game_audio_buffer, returning the count */
int game_audio(int frames);
int16_t *game_audio_buffer(void);
/** true once after each change to the save */
int game_save_changed(void);
/** brings the save up to date mid-run, for a host about to stop */
void game_save_sync(void);
/** back to the title screen */
void game_reset(void);
/** true on the title screen, where a platform may offer to quit */
int game_on_title(void);
/**
 * the cart's latest news for its host, once, then 0. the codes are the cart's
 * own; the site reads them by cart (CartSpec.events in src/scene/carts.ts).
 */
int game_event(void);
/** jumps straight to the win and its ending, recording nothing: for showing the ending without playing to it */
void game_skip_to_win(void);

/** save states: the whole game, for the site's state slots */
int game_state_save(void);
uint8_t *game_state_buffer(void);
/** reads a state written into game_state_buffer; 0 on success */
int game_state_load(int size);
