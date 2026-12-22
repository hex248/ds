#ifndef NK_RNG_H
#define NK_RNG_H

#include "bn_random.h"

namespace nk
{

// the game's one random generator. main advances it every frame, so when the player presses things
// changes what happens
[[nodiscard]] inline bn::random& rng()
{
    static bn::random result;
    return result;
}

}

#endif
