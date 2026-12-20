#include "front_sprite.h"

#include "bn_sprite_palette_items_flash.h"

namespace nk
{

namespace
{
    constexpr int cell = 32;
    constexpr int cells_a_frame = 9;
}

front_sprite::front_sprite(const bn::sprite_item& item, int x, int y) :
    _item(item),
    _x(x),
    _y(y)
{
    for(int index = 0; index < cells_a_frame; ++index)
    {
        _cells.push_back(item.create_sprite(0, 0, index));
    }

    set_position(x, y);
}

void front_sprite::set_position(int x, int y)
{
    _x = x;
    _y = y;

    for(int index = 0; index < cells_a_frame; ++index)
    {
        _cells[index].set_top_left_position(x + (index % 3) * cell, y + (index / 3) * cell);
    }
}

void front_sprite::set_frame(int frame)
{
    if(frame == _frame)
    {
        return;
    }

    _frame = frame;

    for(int index = 0; index < cells_a_frame; ++index)
    {
        _cells[index].set_tiles(_item.tiles_item(), frame * cells_a_frame + index);
    }
}

void front_sprite::set_visible(bool visible)
{
    _visible = visible;

    for(bn::sprite_ptr& sprite : _cells)
    {
        sprite.set_visible(visible);
    }
}

void front_sprite::set_bg_priority(int priority)
{
    for(bn::sprite_ptr& sprite : _cells)
    {
        sprite.set_bg_priority(priority);
    }
}

void front_sprite::set_flash(bool white)
{
    const bn::sprite_palette_item& palette = white ? bn::sprite_palette_items::flash : _item.palette_item();

    for(bn::sprite_ptr& sprite : _cells)
    {
        sprite.set_palette(palette);
    }
}

}
