// sweet slasher's portable core: everything but the platform. it implements
// the cart contract (games/shared/source/cart.h); this is what's its own.
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "cart.h"

/** both screens, as described at SCREENS_STRIDE */
extern uint32_t ss_screens[SCREENS_STRIDE * SCREENS_H];

/**
 * the battery save: a tag, the best time in seconds, then the candydex (which
 * kinds have been seen, how far pip has got, and how many of each were
 * popped). older saves (just the best time, then a smaller candydex) still load.
 */
#define SS_SAVE_SIZE 144

/** what the game has to tell its host, from game_event */
enum {
  SS_EVENT_NONE = 0,
  /** the game has been beaten, and its ending has played: the site takes over from here */
  SS_EVENT_FINISHED = 1,
  /** the fanfare's over and has turned sour: something's coming */
  SS_EVENT_DREAD = 2,
};
