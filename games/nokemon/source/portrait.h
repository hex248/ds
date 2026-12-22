#ifndef NK_PORTRAIT_H
#define NK_PORTRAIT_H

#include "bn_sprite_item.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

namespace nk
{

// a trainer's portrait, 64x96: sprites stop at 64, so it's three 64x32 strips (the sprite item's
// frames, top to bottom) that move together
class portrait
{

public:
    static constexpr int width = 64;
    static constexpr int height = 96;
    static constexpr int strip = 32;

    explicit portrait(const bn::sprite_item& item)
    {
        for(int index = 0; index < height / strip; ++index)
        {
            _strips.push_back(item.create_sprite(0, 0, index));
        }
    }

    void set_top_left_position(int x, int y)
    {
        for(int index = 0; index < _strips.size(); ++index)
        {
            _strips[index].set_top_left_position(x, y + index * strip);
        }
    }

    // another of the item's figures, each three strips
    void set_frame(const bn::sprite_item& item, int frame)
    {
        for(int index = 0; index < _strips.size(); ++index)
        {
            _strips[index].set_tiles(item.tiles_item(), frame * _strips.size() + index);
        }
    }

    void set_z_order(int z_order)
    {
        for(bn::sprite_ptr& sprite : _strips)
        {
            sprite.set_z_order(z_order);
        }
    }

    void set_visible(bool visible)
    {
        for(bn::sprite_ptr& sprite : _strips)
        {
            sprite.set_visible(visible);
        }
    }

    void set_bg_priority(int priority)
    {
        for(bn::sprite_ptr& sprite : _strips)
        {
            sprite.set_bg_priority(priority);
        }
    }

private:
    bn::vector<bn::sprite_ptr, height / strip> _strips;
};

}

#endif
