#ifndef NK_PLAYER_H
#define NK_PLAYER_H

#include "bn_sprite_ptr.h"

namespace nk
{

enum class direction
{
    down,
    up,
    left,
    right
};

// the player on the 16px grid, walking like gen 3: a tap turns him on the spot, holding a direction
// walks him a tile at a time, holding b runs.
class player
{

public:
    player(int column, int row);

    void update();

private:
    bn::sprite_ptr _sprite;
    int _column;
    int _row;
    direction _facing = direction::down;
    // how far into the current step, in pixels; 0 when standing
    int _moved = 0;
    int _speed = 0;
    // frames left before a held direction walks, after a turn
    int _turn_delay = 0;
    // alternates the stepping foot
    bool _left_foot = false;

    void _start_step(direction facing);
    void _place();
};

}

#endif
