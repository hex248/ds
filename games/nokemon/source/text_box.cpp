#include "text_box.h"

#include "bn_keypad.h"
#include "bn_sprite_items_arrow.h"

#include "sfx.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    constexpr int ui_priority = 0;
    constexpr int arrow_z = -1;
    // the lines' cell tops below the panel's top, and their indent
    constexpr int line_y[] = { 6, 20 };
    constexpr int text_inset = 8;
    constexpr int blink_frames = 16;
    // a timed page stays this long once typed
    constexpr int timed_frames = 48;

    [[nodiscard]] bool utf8_continuation(char c)
    {
        return (static_cast<unsigned char>(c) & 0xC0) == 0x80;
    }
}

text_box::text_box(ui_layer& layer, int x, int y, int width, int height, bool always_shown) :
    _layer(layer),
    _x(x),
    _y(y),
    _width(width),
    _height(height),
    _always_shown(always_shown),
    _arrow(bn::sprite_items::arrow.create_sprite(0, 0))
{
    reset_line_width();
    _arrow.set_top_left_position(layer.screen_x(x + width) - 12, layer.screen_y(y + height) - 10);
    _arrow.set_bg_priority(ui_priority);
    _arrow.set_z_order(arrow_z);
    _arrow.set_visible(false);

    if(always_shown)
    {
        redraw();
    }
}

void text_box::reset_line_width()
{
    _line_width = _width * ui_layer::tile - text_inset * 2 - 4;
}

void text_box::show(const bn::string_view& text, mode ending)
{
    ui_text::wrap(text, _line_width, _text);
    _mode = ending;
    _active = true;
    redraw();
    _start_page(0);
}

void text_box::redraw()
{
    if(_active || _always_shown)
    {
        _layer.panel(_x, _y, _width, _height);
    }
}

void text_box::close()
{
    _active = false;
    _arrow.set_visible(false);
    _clear_lines();

    if(! _always_shown)
    {
        _layer.clear(_x, _y, _width, _height);
    }
}

void text_box::update()
{
    if(! _active)
    {
        return;
    }

    bool pressed = bn::keypad::a_pressed() || bn::keypad::b_pressed();

    if(_shown < _page_length)
    {
        if(pressed)
        {
            _shown = _page_length;
        }
        else
        {
            // a letter a frame; two while a is held
            int letters = bn::keypad::a_held() ? 2 : 1;

            for(int index = 0; index < letters && _shown < _page_length; ++index)
            {
                ++_shown;

                while(_shown < _page_length && utf8_continuation(_text[_page_start + _shown]))
                {
                    ++_shown;
                }
            }
        }

        _draw();
        return;
    }

    bool last = _page_end >= _text.size();

    if(_mode == mode::hold && last)
    {
        return;
    }

    ++_frame;

    if(_mode == mode::wait)
    {
        _arrow.set_visible((_frame / blink_frames) % 2 == 0);
    }

    if(pressed || (_mode == mode::timed && _frame >= timed_frames))
    {
        if(pressed && _mode == mode::wait)
        {
            sfx::play(sfx::effect::page);
        }

        if(last)
        {
            close();
        }
        else
        {
            _start_page(_page_end + 1);
        }
    }
}

void text_box::_start_page(int start)
{
    _page_start = start;
    _page_end = start;

    while(_page_end < _text.size() && _text[_page_end] != '\f')
    {
        ++_page_end;
    }

    _page_length = _page_end - _page_start;
    _shown = 0;
    _drawn[0] = -1;
    _drawn[1] = -1;
    _frame = 0;
    _arrow.set_visible(false);
    _draw();
}

void text_box::_draw()
{
    const char* page = _text.data() + _page_start;
    int line_start = 0;
    int text_x = _layer.screen_x(_x) + text_inset;

    for(int line = 0; line < 2; ++line)
    {
        int line_end = line_start;

        while(line_end < _page_length && page[line_end] != '\n')
        {
            ++line_end;
        }

        int visible = bn::max(bn::min(line_end, _shown) - line_start, 0);

        if(visible != _drawn[line])
        {
            _drawn[line] = visible;
            _lines[line].clear();
            ui_text::print(_lines[line], text_x, _layer.screen_y(_y) + line_y[line],
                           bn::string_view(page + line_start, visible));
        }

        line_start = line_end + 1;

        if(line_end >= _page_length)
        {
            for(int rest = line + 1; rest < 2; ++rest)
            {
                _lines[rest].clear();
                _drawn[rest] = 0;
            }

            break;
        }
    }
}

void text_box::_clear_lines()
{
    for(bn::vector<bn::sprite_ptr, 16>& sprites : _lines)
    {
        sprites.clear();
    }
}

}
