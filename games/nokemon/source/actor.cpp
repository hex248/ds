#include "actor.h"

#include "bn_sprite_items_blades.h"
#include "bn_sprite_items_shadow.h"
#include "bn_sprite_palette_ptr.h"
#include "bn_sprite_tiles_ptr.h"

#include "nk_assets.h"

#include "daylight.h"

namespace nk
{

namespace
{
    constexpr int tile = 16;
    constexpr int frames_per_direction = 3;
    // the player's sheet goes on to the same nine frames running
    constexpr int walking_frames = 9;
    // how far into a step the stride's held, in pixels: half of it, or five frames of eight running
    constexpr int walk_stride = 8;
    constexpr int run_stride = 11;
    // the whole figure drops into its stride, and comes up as the legs pass
    constexpr int dip = 1;
    // a hop down a ledge: two tiles, rising and falling 8px
    constexpr int hop_frames = 32;
    constexpr int hop_height = 8;
    constexpr int bounce_frames = 14;
    constexpr int bounce_height = 5;
    // actors sit between the ground (3) and the over layer (1), with the fog (2) under them
    constexpr int actor_priority = 2;
    // the shadow is the foot of the tile, under everyone but over the lights' glows
    constexpr int shadow_top = 8;
    constexpr int shadow_z = 31000;

    // the sheet: down, up, right, three frames each; left is right flipped
    [[nodiscard]] int sheet_row(direction facing)
    {
        return facing == direction::down ? 0 : facing == direction::up ? 1 : 2;
    }
}

actor::actor(const bn::sprite_item& item, const bn::color* night, int x, int y, direction facing,
             const bn::camera_ptr& camera) :
    _item(&item),
    _night(night),
    _sprite(item.create_sprite(0, 0)),
    _shadow(bn::sprite_ptr::create(0, 0, bn::sprite_items::shadow.shape_size(),
                                   bn::sprite_items::shadow.tiles_item().create_tiles(), _sprite.palette())),
    _x(x),
    _y(y),
    _facing(facing)
{
    _sprite.set_camera(camera);
    _sprite.set_bg_priority(actor_priority);
    _shadow.set_camera(camera);
    _shadow.set_bg_priority(actor_priority);
    _shadow.set_z_order(shadow_z);
    _show();
}

bool actor::occupies(int x, int y) const
{
    if(x == _x && y == _y)
    {
        return true;
    }

    offset step = step_of(_facing);

    if(_moved)
    {
        return x == _x + step.x && y == _y + step.y;
    }

    if(_hop)
    {
        return (x == _x + step.x && y == _y + step.y) || (x == _x + step.x * 2 && y == _y + step.y * 2);
    }

    return false;
}

int actor::pixel_x() const
{
    if(_hop)
    {
        return _x * tile + step_of(_facing).x * _hop;
    }

    return _x * tile + step_of(_facing).x * _moved;
}

int actor::pixel_y() const
{
    if(_hop)
    {
        return _y * tile + step_of(_facing).y * _hop;
    }

    return _y * tile + step_of(_facing).y * _moved;
}

void actor::face(direction facing)
{
    _facing = facing;
    _show();
}

void actor::step(direction facing, int speed)
{
    _facing = facing;
    _speed = speed;
    _moved = speed;
    _carried = false;
    _left_foot = ! _left_foot;
    _show();
}

void actor::slide(direction facing, int speed)
{
    step(facing, speed);
    _carried = true;
    _show();
}

void actor::hop(direction facing)
{
    _facing = facing;
    _hop = 1;
    _speed = 1;
    _left_foot = ! _left_foot;
    _show();
}

void actor::step_back(direction heading, int speed)
{
    _backwards = true;
    step(heading, speed);
}

void actor::bounce()
{
    _bounce = bounce_frames;
}

void actor::wade(bool in_grass)
{
    if(! in_grass || ! _sprite.visible() || _hop)
    {
        _blades.reset();
        return;
    }

    if(! _blades)
    {
        // a crowd may have taken every sprite palette: then it goes without
        _blades = bn::sprite_items::blades.create_sprite_optional(0, 0);
        _blades_darkness = -1;

        if(! _blades)
        {
            return;
        }

        _blades->set_camera(_sprite.camera());
        _blades->set_bg_priority(actor_priority);
    }

    if(_blades_darkness != _darkness && _darkness >= 0)
    {
        _blades_darkness = _darkness;
        bn::sprite_palette_ptr palette = _blades->palette();
        daylight::tint(palette, bn::sprite_items::blades.palette_item().colors_ref(), assets::blades_night, _darkness);
    }

    // rooted to its cell, so they stay put as someone walks through
    _blades->set_top_left_position(near_x() * tile, near_y() * tile + shadow_top);
    _blades->set_z_order(_sprite.z_order() - 1);
}

void actor::place(int x, int y)
{
    _x = x;
    _y = y;
    _moved = 0;
    _hop = 0;
    _show();
}

void actor::dress(const bn::sprite_item& item, const bn::color* night)
{
    _item = &item;
    _night = night;
    _sprite.set_item(item);
    _shadow.set_palette(_sprite.palette());
    // so it's tinted afresh
    _darkness = -1;
    _show();
}

void actor::set_visible(bool visible)
{
    _sprite.set_visible(visible);
    _shadow.set_visible(visible);
}

void actor::set_darkness(int darkness)
{
    if(darkness != _darkness)
    {
        _darkness = darkness;
        bn::sprite_palette_ptr palette = _sprite.palette();
        daylight::tint(palette, _item->palette_item().colors_ref(), _night, darkness);
    }
}

bool actor::update()
{
    bool ended = false;
    _landed = false;

    if(_hop)
    {
        if(++_hop >= hop_frames)
        {
            _hop = 0;
            _x += step_of(_facing).x * 2;
            _y += step_of(_facing).y * 2;
            ended = true;
        }
    }
    else if(_moved)
    {
        _moved += _speed;

        if(_moved >= tile)
        {
            _moved = 0;
            _landed = true;
            _x += step_of(_facing).x;
            _y += step_of(_facing).y;

            if(_backwards)
            {
                _backwards = false;
                _facing = opposite(_facing);
            }

            ended = true;
        }
    }

    if(_bounce)
    {
        --_bounce;
    }

    _show();
    return ended;
}

void actor::_show()
{
    int frame = 0;
    int progress = _hop ? _hop / 2 : _moved;

    bool running = _speed > 1 && ! _carried && (progress || _landed) && _item->tiles_item().graphics_count() > walking_frames;

    if(progress && ! (_carried && ! _hop) && progress < (running && ! _hop ? run_stride : walk_stride))
    {
        frame = _left_foot ? 1 : 2;
    }

    bool striding = frame && ! _hop;

    if(running)
    {
        frame += walking_frames;
    }

    int lift = _hop ? (_hop * (hop_frames - _hop) * hop_height * 4) / (hop_frames * hop_frames) : 0;
    lift += (_bounce * (bounce_frames - _bounce) * bounce_height * 4) / (bounce_frames * bounce_frames);
    direction shown = _backwards ? opposite(_facing) : _facing;
    int x = pixel_x();
    int y = pixel_y() - tile - lift + (striding ? dip : 0);
    _sprite.set_tiles(_item->tiles_item(), sheet_row(shown) * frames_per_direction + frame);
    _sprite.set_horizontal_flip(shown == direction::left);
    _sprite.set_top_left_position(x, y);
    _shadow.set_top_left_position(x, pixel_y() + shadow_top);
    // further down the map is nearer: in front
    _sprite.set_z_order(-(pixel_y() + tile));
}

}
