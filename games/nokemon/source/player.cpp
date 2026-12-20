#include "player.h"

#include "bn_keypad.h"
#include "bn_sprite_items_player.h"

#include "nk_assets.h"

namespace nk
{

namespace
{
    constexpr int tile = 16;
    constexpr int walk_speed = 1;
    constexpr int run_speed = 2;
    // a held direction after a turn waits this many frames, so a tap only turns
    constexpr int turn_frames = 6;
    // the sheet: down, up, right, three frames each (stand, step, step); left is right flipped
    constexpr int frames_per_direction = 3;

    struct offset
    {
        int x;
        int y;
    };

    // one tile's step in each direction, in the order of nk::direction
    constexpr offset steps[] = { { 0, 1 }, { 0, -1 }, { -1, 0 }, { 1, 0 } };

    [[nodiscard]] constexpr offset step_of(direction facing)
    {
        return steps[int(facing)];
    }

    [[nodiscard]] int sheet_row(direction facing)
    {
        switch(facing)
        {
        case direction::down:
            return 0;
        case direction::up:
            return 1;
        default:
            return 2;
        }
    }

    [[nodiscard]] bool held_direction(direction& result)
    {
        // a direction pressed this frame wins over one still held
        constexpr bn::keypad::key_type keys[] = {
            bn::keypad::key_type::DOWN, bn::keypad::key_type::UP, bn::keypad::key_type::LEFT, bn::keypad::key_type::RIGHT
        };
        constexpr direction directions[] = { direction::down, direction::up, direction::left, direction::right };

        for(int index = 0; index < 4; ++index)
        {
            if(bn::keypad::pressed(keys[index]))
            {
                result = directions[index];
                return true;
            }
        }

        for(int index = 0; index < 4; ++index)
        {
            if(bn::keypad::held(keys[index]))
            {
                result = directions[index];
                return true;
            }
        }

        return false;
    }
}

player::player(int column, int row) :
    _sprite(bn::sprite_items::player.create_sprite(0, 0)),
    _column(column),
    _row(row)
{
    _place();
}

void player::update()
{
    if(_moved)
    {
        _moved += _speed;

        if(_moved >= tile)
        {
            _moved = 0;
            _column += step_of(_facing).x;
            _row += step_of(_facing).y;
        }
    }

    if(! _moved)
    {
        direction wanted;

        if(held_direction(wanted))
        {
            if(wanted != _facing)
            {
                _facing = wanted;
                _turn_delay = turn_frames;
            }
            else if(_turn_delay)
            {
                --_turn_delay;
            }
            else
            {
                _start_step(wanted);
            }
        }
        else
        {
            _turn_delay = 0;
        }
    }

    _place();
}

void player::_start_step(direction facing)
{
    int column = _column + step_of(facing).x;
    int row = _row + step_of(facing).y;

    // no collision yet: only the screen's edges stop him (row 0 would put his head off screen)
    if(column < 0 || column >= assets::map_columns || row < 1 || row >= assets::map_rows)
    {
        return;
    }

    _speed = bn::keypad::held(bn::keypad::key_type::B) ? run_speed : walk_speed;
    _moved = _speed;
    _left_foot = ! _left_foot;
}

void player::_place()
{
    int x = _column * tile + step_of(_facing).x * _moved;
    int y = _row * tile - tile + step_of(_facing).y * _moved;

    // the stepping foot for the first half of a step, then standing
    int frame = 0;

    if(_moved && _moved < tile / 2)
    {
        frame = _left_foot ? 1 : 2;
    }

    _sprite.set_tiles(bn::sprite_items::player.tiles_item(), sheet_row(_facing) * frames_per_direction + frame);
    _sprite.set_horizontal_flip(_facing == direction::left);
    _sprite.set_top_left_position(x, y);
    // further down the screen is nearer: in front
    _sprite.set_z_order(-(y + 32));
}

}
