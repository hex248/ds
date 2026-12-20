#ifndef NK_FRONT_SPRITE_H
#define NK_FRONT_SPRITE_H

#include "bn_fixed.h"
#include "bn_sprite_item.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

namespace nk
{

// a monster's 96x96 front: 3x3 sprites of 32x32 (sprites stop at 64x64), with two idle frames
class front_sprite
{

public:
    static constexpr int size = 96;

    front_sprite(const bn::sprite_item& item, int x, int y);

    [[nodiscard]] int x() const
    {
        return _x;
    }

    [[nodiscard]] int y() const
    {
        return _y;
    }

    // its top left on the screen
    void set_position(int x, int y);

    void set_frame(int frame);

    // another monster in the same place: a trainer's next one
    void set_item(const bn::sprite_item& item);

    // its size, from its centre: 1 is full size
    void set_scale(bn::fixed scale);

    void set_visible(bool visible);

    [[nodiscard]] bool visible() const
    {
        return _visible;
    }

    void set_bg_priority(int priority);

    // its colours faded towards one: a silhouette at 1
    void set_fade(bn::color color, bn::fixed amount);

    // all white, for a flash: only this monster, even if the other side shares its palette
    void set_flash(bool white);

private:
    const bn::sprite_item* _item;
    bn::vector<bn::sprite_ptr, 9> _cells;
    int _x;
    int _y;
    int _frame = 0;
    bool _visible = true;
};

}

#endif
