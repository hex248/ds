#ifndef NK_STATE_H
#define NK_STATE_H

#include "bn_array.h"
#include "bn_bitset.h"

#include "nk_script_data.h"

namespace nk
{

// everything a save keeps
struct game_state
{
    bn::bitset<script_data::flags_count> flags;
    bn::array<int16_t, script_data::vars_count> vars = {};
    // the clock: minutes since midnight, and frames into the current minute
    int minutes = 8 * 60;
    int frames = 0;
};

[[nodiscard]] game_state& state();

}

#endif
