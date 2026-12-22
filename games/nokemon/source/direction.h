#ifndef NK_DIRECTION_H
#define NK_DIRECTION_H

#include "bn_common.h"

namespace nk
{

// in the order the tools number them (tools/script.ts)
enum class direction : uint8_t
{
    down,
    up,
    left,
    right
};

struct offset
{
    int x;
    int y;
};

// one tile's step in each direction
[[nodiscard]] constexpr offset step_of(direction facing)
{
    constexpr offset steps[] = { { 0, 1 }, { 0, -1 }, { -1, 0 }, { 1, 0 } };
    return steps[int(facing)];
}

[[nodiscard]] constexpr direction opposite(direction facing)
{
    constexpr direction opposites[] = { direction::up, direction::down, direction::right, direction::left };
    return opposites[int(facing)];
}

}

#endif
