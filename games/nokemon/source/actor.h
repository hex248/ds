#ifndef NK_ACTOR_H
#define NK_ACTOR_H

#include "bn_camera_ptr.h"
#include "bn_optional.h"
#include "bn_sprite_item.h"
#include "bn_sprite_ptr.h"

#include "direction.h"

namespace nk
{

// someone on the 16px grid: the player or an npc. 16x32, feet on their tile. steps a tile at a time,
// with a stride for the first half of a step and the passing pose for the rest, as gen 3 does; the
// player has other frames for running, and holds the stride longer.
class actor
{

public:
    actor(const bn::sprite_item& item, const bn::color* night, int x, int y, direction facing,
          const bn::camera_ptr& camera);

    [[nodiscard]] int x() const
    {
        return _x;
    }

    [[nodiscard]] int y() const
    {
        return _y;
    }

    [[nodiscard]] direction facing() const
    {
        return _facing;
    }

    [[nodiscard]] bool moving() const
    {
        return _moved || _hop;
    }

    // whether it stands on a cell or is stepping into it
    [[nodiscard]] bool occupies(int x, int y) const;

    // the top left of its feet's tile, in map pixels, part way through a step
    [[nodiscard]] int pixel_x() const;
    [[nodiscard]] int pixel_y() const;

    void face(direction facing);

    // a step: speed in pixels a frame (1 walking, 2 running)
    void step(direction facing, int speed);

    // a step it doesn't take itself: it stands, and is carried
    void slide(direction facing, int speed);

    // a hop down a ledge: two tiles
    void hop(direction facing);

    // a step backwards: it moves this way still facing the other
    void step_back(direction heading, int speed);

    // a start: a little jump on the spot
    void bounce();

    // the cell it's mostly in, part way through a step
    [[nodiscard]] int near_x() const
    {
        return (pixel_x() + 8) / 16;
    }

    [[nodiscard]] int near_y() const
    {
        return (pixel_y() + 8) / 16;
    }

    // in tall grass or out of it: blades go over its feet
    void wade(bool in_grass);

    // moves it to a cell, standing
    void place(int x, int y);

    // other clothes, or someone else: another sheet in the same place
    void dress(const bn::sprite_item& item, const bn::color* night);

    void set_visible(bool visible);

    [[nodiscard]] bool visible() const
    {
        return _sprite.visible();
    }

    void set_darkness(int darkness);

    // advances a step; returns true on the frame a step ends
    bool update();

private:
    const bn::sprite_item* _item;
    const bn::color* _night;
    bn::sprite_ptr _sprite;
    // on the ground under its feet, drawn in its own palette's outline colour
    bn::sprite_ptr _shadow;
    bn::optional<bn::sprite_ptr> _blades;
    int _x;
    int _y;
    direction _facing;
    // pixels into the current step; 0 when standing
    int _moved = 0;
    int _speed = 1;
    // a step has just ended, and another may follow straight on
    bool _landed = false;
    bool _carried = false;
    // frames into a hop down a ledge; 0 when not hopping
    int _hop = 0;
    // alternates the leg that strides
    bool _left_foot = false;
    bool _backwards = false;
    // frames left of a start
    int _bounce = 0;
    int _darkness = -1;
    int _blades_darkness = -1;

    void _show();
};

}

#endif
