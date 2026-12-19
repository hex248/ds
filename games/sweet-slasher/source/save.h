#pragma once

#include <stdint.h>

/** reads the best time (in seconds) from the card's save memory, or 0 */
uint32_t saveLoadBest(void);
void saveStoreBest(uint32_t best);
