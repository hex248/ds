#include "intro.h"

#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_keypad.h"
#include "bn_math.h"
#include "bn_regular_bg_items_evolution_fog.h"
#include "bn_sprite_items_cursor.h"
#include "bn_sprite_items_player_portrait.h"
#include "bn_sprite_items_portrait_edith.h"
#include "bn_sprite_palettes.h"

#include "sfx.h"
#include "state.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    using ui_text::tone;

    // --- the name entry's keys: three rows of letters, then the marks and the controls ---------------

    enum class action : uint8_t
    {
        letter,
        mark,
        space,
        shift,
        erase,
        finish
    };

    struct key
    {
        const char* label;
        action does;
        int8_t row;
        uint8_t x;
    };

    constexpr int keys_x = 98;
    constexpr int key_width = 15;
    constexpr int keys_y = 42;
    constexpr int key_height = 16;
    constexpr int letters_per_row = 9;
    constexpr int letter_keys = 27;

    // letter keys are worked out from their index; these follow them on the last row
    constexpr key last_row[] = {
        { "-", action::mark, 3, 98 },   { ".", action::mark, 3, 113 },      { "Space", action::space, 3, 128 },
        { "Aa", action::shift, 3, 166 }, { "Del", action::erase, 3, 186 }, { "OK", action::finish, 3, 212 },
    };

    constexpr int key_count = letter_keys + int(sizeof(last_row) / sizeof(last_row[0]));
    constexpr char default_name[] = "Rowan";

    [[nodiscard]] key key_at(int index, bool lower)
    {
        if(index >= letter_keys)
        {
            return last_row[index - letter_keys];
        }

        static char letters[2][letter_keys][2] = {};
        char& letter = letters[lower][index][0];
        letter = index == 26 ? '\'' : char((lower ? 'a' : 'A') + index);
        return key{ letters[lower][index], index == 26 ? action::mark : action::letter,
                    int8_t(index / letters_per_row), uint8_t(keys_x + (index % letters_per_row) * key_width) };
    }

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }

    // --- the intro ---------------------------------------------------------------------------------------

    constexpr bn::string_view intro_lines[] = {
        "Oh, hello there. Mind your feet: the fog's thick on the marsh this time of year.",
        "I'm Edith. I used to study the monsters that live out here, before my knees gave up on wet boardwalks.",
        "They're everywhere, if you look: in the reeds, under the jetty, in the fog itself.",
        "Some folk keep them. Some work with them. And some... well. Best not to wonder.",
        "Now, I'm sure I know you. Remind me of your name?",
    };

    constexpr int fade_frames = 32;
    constexpr int message_y = 14;
    constexpr int message_height = 6;
    constexpr int edith_x = 88;
    constexpr int edith_y = 100 - portrait::height;
    constexpr bn::fixed fog_alpha = 0.6;
    constexpr bn::fixed field_alpha = 0.375;
}

// --- the name entry ----------------------------------------------------------------------------------

name_entry::name_entry(ui_layer& layer) :
    _layer(layer),
    _cursor(bn::sprite_items::cursor.create_sprite(0, 0))
{
    for(int strip = 0; strip < 3; ++strip)
    {
        bn::sprite_ptr sprite = bn::sprite_items::player_portrait.create_sprite(0, 0, strip);
        sprite.set_top_left_position(12, 20 + strip * 32);
        sprite.set_bg_priority(0);
        _portrait.push_back(bn::move(sprite));
    }

    _cursor.set_bg_priority(0);
    _layer.panel(1, 1, 9, 13);
    _layer.panel(11, 1, 18, 3);
    _layer.panel(11, 4, 18, 10);
    _layer.panel(0, 14, 30, 6);
    ui_text::print(_prompt, 8, 118, "What's your name? B deletes, Start is done,");
    ui_text::print(_prompt, 8, 132, "and Select switches between capitals.");
    _draw_keys();
    _draw_name();
    _point();
}

name_entry::~name_entry()
{
    _layer.clear();
}

void name_entry::_draw_keys()
{
    _keys.clear();

    for(int index = 0; index < key_count; ++index)
    {
        key k = key_at(index, _lower);
        ui_text::print(_keys, k.x, keys_y + k.row * key_height, k.label, k.does >= action::space ? tone::dim :
                                                                                                    tone::bright);
    }
}

void name_entry::_draw_name()
{
    _typed.clear();
    ui_text::print(_typed, 96, 10, "Name", tone::dim);
    ui_text::print(_typed, 136, 10, _name);

    // where the next letter goes
    if(_name.size() < name_size)
    {
        ui_text::print(_typed, 136 + ui_text::width(_name), 10, "-", tone::dim);
    }
}

void name_entry::_point()
{
    key k = key_at(_selected, _lower);
    _cursor.set_top_left_position(k.x - 8, keys_y + k.row * key_height + 5);
}

void name_entry::_press(int index)
{
    key k = key_at(index, _lower);

    switch(k.does)
    {

    case action::letter:
    case action::mark:
    case action::space:
        if(_name.size() < name_size && ! (k.does == action::space && _name.empty()))
        {
            _name.push_back(k.does == action::space ? ' ' : k.label[0]);

            // a capital, then the rest in lower case
            if(_name.size() == 1 && k.does == action::letter && ! _lower)
            {
                _lower = true;
                _draw_keys();
            }
        }

        break;

    case action::shift:
        _lower = ! _lower;
        _draw_keys();
        break;

    case action::erase:
        if(! _name.empty())
        {
            _name.pop_back();
        }

        break;

    default:
        break;
    }

    _draw_name();
}

bool name_entry::update()
{
    sfx::menu_keys();

    if(bn::keypad::start_pressed())
    {
        _selected = key_count - 1;
        _point();
        return true;
    }

    if(bn::keypad::select_pressed())
    {
        _press(letter_keys + 3);
        return true;
    }

    if(bn::keypad::b_pressed())
    {
        _press(letter_keys + 4);
        return true;
    }

    if(bn::keypad::a_pressed())
    {
        if(key_at(_selected, _lower).does != action::finish)
        {
            _press(_selected);
            return true;
        }

        // trailing spaces go, and no name at all is the default
        while(! _name.empty() && _name.back() == ' ')
        {
            _name.pop_back();
        }

        bn::string_view name = _name.empty() ? bn::string_view(default_name) : bn::string_view(_name);
        char* out = state().name;

        for(int index = 0; index <= name_size; ++index)
        {
            out[index] = index < name.size() ? name[index] : 0;
        }

        return false;
    }

    key current = key_at(_selected, _lower);

    if(bn::keypad::left_pressed() || bn::keypad::right_pressed())
    {
        // along the row, round to its other end
        int first = 0;

        while(key_at(first, _lower).row != current.row)
        {
            ++first;
        }

        int count = 0;

        while(first + count < key_count && key_at(first + count, _lower).row == current.row)
        {
            ++count;
        }

        int step = bn::keypad::left_pressed() ? count - 1 : 1;
        _selected = first + (_selected - first + step) % count;
        _point();
    }
    else if(bn::keypad::up_pressed() || bn::keypad::down_pressed())
    {
        // the nearest key in the next row up or down
        int row = (current.row + (bn::keypad::up_pressed() ? 3 : 1)) % 4;
        int best = 0;
        int distance = 1000;

        for(int index = 0; index < key_count; ++index)
        {
            key k = key_at(index, _lower);
            int d = bn::abs(int(k.x) - int(current.x));

            if(k.row == row && d < distance)
            {
                best = index;
                distance = d;
            }
        }

        _selected = best;
        _point();
    }

    return true;
}

// --- the intro ---------------------------------------------------------------------------------------

intro::intro() :
    _layer(0, 0),
    _text(_layer, 0, message_y, 30, message_height),
    _fog(bn::regular_bg_items::evolution_fog.create_bg(0, 0)),
    _edith(bn::sprite_items::portrait_edith)
{
    fade(1);
    _fog.set_priority(2);
    _fog.set_blending_enabled(true);
    bn::blending::set_transparency_alpha(fog_alpha);
    _edith.set_top_left_position(edith_x, edith_y);
    _edith.set_bg_priority(1);
}

intro::~intro()
{
    bn::blending::set_transparency_alpha(field_alpha);
}

void intro::_hide_edith(bool hidden)
{
    _edith.set_visible(! hidden);
    _fog.set_visible(! hidden);
}

void intro::update()
{
    ++_frame;
    _fog.set_x(_fog.x() + bn::fixed(1) / 4);

    switch(_step)
    {

    case step::fade_in:
        fade(1 - bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);

        if(_frame >= fade_frames)
        {
            _step = step::talk;
            _text.show(intro_lines[0]);
        }

        break;

    case step::talk:
        if(! _text.active())
        {
            if(++_line < int(sizeof(intro_lines) / sizeof(intro_lines[0])))
            {
                _text.show(intro_lines[_line]);
            }
            else
            {
                _hide_edith(true);
                _entry.emplace(_layer);
                _step = step::name;
            }
        }

        break;

    case step::name:
        if(! _entry->update())
        {
            _entry.reset();
            _hide_edith(false);
            bn::string<96> farewell(state().name);
            farewell.append(". Of course it is. Off home with you, then. I expect I'll see you soon.");
            _text.show(farewell);
            _step = step::farewell;
        }

        break;

    case step::farewell:
        if(! _text.active())
        {
            _step = step::fade_out;
            _frame = 0;
        }

        break;

    case step::fade_out:
        fade(bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);

        if(_frame > fade_frames)
        {
            _step = step::done;
        }

        break;

    default:
        break;
    }

    _text.update();
    _layer.update();
}

}
