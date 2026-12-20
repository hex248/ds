#include "text_box.h"

#include "bn_keypad.h"
#include "bn_regular_bg_items_text_box.h"
#include "bn_sprite_items_arrow.h"
#include "bn_string_view.h"

#include "nk_assets.h"
#include "nk_font.h"

namespace nk
{

namespace
{
    // the ui's layer, over everything; text over its panel
    constexpr int ui_priority = 0;
    constexpr int text_z = -1;
    // the lines' tops: each glyph sits 3px down its 16px cell (the bible's text at y 123 and 137)
    constexpr int text_x = assets::text_box_x + 8;
    constexpr int line_y[] = { assets::text_box_y + 6, assets::text_box_y + 20 };
    constexpr int arrow_x = assets::text_box_x + assets::text_box_width - 12;
    constexpr int arrow_y = assets::text_box_y + assets::text_box_height - 10;
    constexpr int blink_frames = 16;

    // the end of a page: the next \f or the end of the text
    [[nodiscard]] int page_length(const char* page)
    {
        int length = 0;

        while(page[length] && page[length] != '\f')
        {
            ++length;
        }

        return length;
    }

    [[nodiscard]] bool utf8_continuation(char c)
    {
        return (static_cast<unsigned char>(c) & 0xC0) == 0x80;
    }
}

text_box::text_box() :
    _panel(bn::regular_bg_items::text_box.create_bg(0, 0)),
    _arrow(bn::sprite_items::arrow.create_sprite(0, 0)),
    _generator(font)
{
    _panel.set_top_left_position(0, 0);
    _panel.set_priority(ui_priority);
    _panel.set_visible(false);
    _arrow.set_top_left_position(arrow_x, arrow_y);
    _arrow.set_bg_priority(ui_priority);
    _arrow.set_visible(false);
    _generator.set_left_alignment();
    _generator.set_bg_priority(ui_priority);
    _generator.set_z_order(text_z);
}

void text_box::show(const char* text)
{
    _text = text;
    _panel.set_visible(true);
    _start_page(text);
}

void text_box::update()
{
    if(! _text)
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

                while(_shown < _page_length && utf8_continuation(_page[_shown]))
                {
                    ++_shown;
                }
            }
        }

        _draw();
        return;
    }

    ++_frame;
    _arrow.set_visible((_frame / blink_frames) % 2 == 0);

    if(pressed)
    {
        if(_page[_page_length] == '\f')
        {
            _start_page(_page + _page_length + 1);
        }
        else
        {
            _close();
        }
    }
}

void text_box::_start_page(const char* page)
{
    _page = page;
    _page_length = page_length(page);
    _shown = 0;
    _drawn[0] = -1;
    _drawn[1] = -1;
    _frame = 0;
    _arrow.set_visible(false);
    _draw();
}

void text_box::_draw()
{
    int line_start = 0;

    for(int line = 0; line < 2; ++line)
    {
        int line_end = line_start;

        while(line_end < _page_length && _page[line_end] != '\n')
        {
            ++line_end;
        }

        int visible = bn::max(bn::min(line_end, _shown) - line_start, 0);

        if(visible != _drawn[line])
        {
            _drawn[line] = visible;
            bn::vector<bn::sprite_ptr, 16>& sprites = _lines[line];
            sprites.clear();

            if(visible)
            {
                _generator.generate_top_left(text_x, line_y[line], bn::string_view(_page + line_start, visible), sprites);
            }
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

void text_box::_close()
{
    _text = nullptr;
    _page = nullptr;
    _panel.set_visible(false);
    _arrow.set_visible(false);

    for(bn::vector<bn::sprite_ptr, 16>& sprites : _lines)
    {
        sprites.clear();
    }
}

}
