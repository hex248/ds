#include "menu.h"

#include "bn_keypad.h"
#include "bn_sprite_items_cursor.h"

#include "sfx.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    constexpr int ui_priority = 0;
    constexpr int cursor_z = -1;
    // options start this far into the panel, with the cursor before them
    constexpr int inset_x = 14;
    constexpr int inset_y = 4;
    constexpr int row_height = 14;
    constexpr int cursor_gap = 10;
    constexpr int cursor_drop = 5;

    constexpr bn::string_view yes_no_options[] = { "Yes", "No" };
}

menu::menu(ui_layer& layer, int x, int y, int width, int height, bn::span<const bn::string_view> options,
           int columns, bool cancelable, int selected) :
    _layer(layer),
    _x(x),
    _y(y),
    _width(width),
    _height(height),
    _columns(columns),
    _count(options.size()),
    _cancelable(cancelable),
    _selected(selected),
    _cursor(bn::sprite_items::cursor.create_sprite(0, 0))
{
    BN_ASSERT(_count > 0 && _count <= max_options, "Invalid option count: ", _count);
    layer.panel(x, y, width, height);
    _cursor.set_bg_priority(ui_priority);
    _cursor.set_z_order(cursor_z);

    for(int index = 0; index < _count; ++index)
    {
        _labels.emplace_back();
        ui_text::print(_labels.back(), _option_x(index), _option_y(index), options[index], ui_text::tone::dim);
    }

    _select(selected);
}

menu::~menu()
{
    _layer.clear(_x, _y, _width, _height);
}

int menu::_option_x(int index) const
{
    int column_width = (_width * ui_layer::tile - inset_x) / _columns;
    return _layer.screen_x(_x) + inset_x + (index % _columns) * column_width;
}

int menu::_option_y(int index) const
{
    return _layer.screen_y(_y) + inset_y + (index / _columns) * row_height;
}

void menu::_select(int index)
{
    ui_text::set_tone(_labels[_selected], ui_text::tone::dim);
    _selected = index;
    ui_text::set_tone(_labels[_selected], ui_text::tone::bright);
    _cursor.set_top_left_position(_option_x(index) - cursor_gap, _option_y(index) + cursor_drop);
}

int menu::update()
{
    sfx::menu_keys();

    if(bn::keypad::a_pressed())
    {
        return _selected;
    }

    if(_cancelable && bn::keypad::b_pressed())
    {
        return cancelled;
    }

    int moved = _selected;

    if(bn::keypad::up_pressed())
    {
        moved -= _columns;
    }
    else if(bn::keypad::down_pressed())
    {
        moved += _columns;
    }
    else if(_columns > 1 && bn::keypad::left_pressed() && _selected % _columns)
    {
        --moved;
    }
    else if(_columns > 1 && bn::keypad::right_pressed() && _selected % _columns < _columns - 1)
    {
        ++moved;
    }

    if(moved != _selected)
    {
        // a single column wraps round; a grid stays put at its edges
        if(_columns == 1)
        {
            moved = (moved + _count) % _count;
        }

        if(moved >= 0 && moved < _count)
        {
            _select(moved);
        }
    }

    return waiting;
}

yes_no::yes_no(ui_layer& layer, int right, int bottom, int selected) :
    _menu(layer, right - 6, bottom - 4, 7, 5, yes_no_options, 1, true, selected)
{
}

}
