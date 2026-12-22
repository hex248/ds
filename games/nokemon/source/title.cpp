#include "title.h"

#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_keypad.h"
#include "bn_math.h"
#include "bn_rect_window.h"
#include "bn_regular_bg_items_fog.h"
#include "bn_regular_bg_items_title_dark.h"
#include "bn_regular_bg_items_title_lit.h"
#include "bn_sprite_items_title_under.h"
#include "bn_sprite_palette_ptr.h"
#include "bn_sprite_palettes.h"
#include "bn_window.h"

#include "nk_assets.h"
#include "save.h"
#include "sfx.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    constexpr int dark_priority = 3;
    constexpr int lit_priority = 2;
    constexpr int fog_priority = 1;
    // the haze in the beam and the fog are both half see-through; the field's own is put back after
    constexpr bn::fixed haze_alpha = 0.45;
    constexpr bn::fixed field_alpha = 0.375;

    constexpr int fade_in_frames = 90;
    constexpr int fade_out_frames = 48;
    // once round, and how far round it is when the screen opens (degrees; 0 is straight at us, 90 right)
    constexpr int turn_frames = 600;
    constexpr int first_angle = 250;
    // how fast the beam widens, a pixel across for each pixel out: from the side, and more as it faces us
    constexpr bn::fixed narrow = 0.3;
    constexpr bn::fixed wider = 2.2;
    constexpr int reach = 260;
    constexpr int lamp_half_height = 2;

    // the red under the water comes up and goes, slower than the beam
    constexpr int breath_frames = 1500;
    constexpr bn::color still_water(2, 4, 7);

    constexpr int start_y = 134;
    constexpr int blink_frames = 40;

    constexpr bn::string_view options[] = { "Continue", "New game" };

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }

    [[nodiscard]] bn::rect_window beam_window()
    {
        bn::rect_window result = bn::rect_window::internal();
        result.set_boundaries(-bn::display::height() / 2, 0, bn::display::height() / 2, 0);
        return result;
    }
}

title::title() :
    _layer(0, 0),
    _text(_layer, 0, 15, 30, 5),
    _dark(bn::regular_bg_items::title_dark.create_bg(0, 0)),
    _lit(bn::regular_bg_items::title_lit.create_bg(0, 0)),
    _fog(bn::regular_bg_items::fog.create_bg(0, 0)),
    _beam(bn::rect_window_boundaries_hbe_ptr::create_horizontal(beam_window(), _edges))
{
    fade(1);
    _dark.set_priority(dark_priority);
    _dark.set_top_left_position(0, 0);
    _lit.set_priority(lit_priority);
    _lit.set_top_left_position(0, 0);
    _lit.set_blending_enabled(true);
    _fog.set_priority(fog_priority);
    _fog.set_blending_enabled(true);
    bn::blending::set_transparency_alpha(haze_alpha);
    bn::window::outside().set_show_bg(_lit, false);

    for(int half = 0; half < 2; ++half)
    {
        bn::sprite_ptr sprite = bn::sprite_items::title_under.create_sprite(0, 0, half);
        sprite.set_top_left_position(assets::title_under_x + half * 64, assets::title_under_y);
        sprite.set_bg_priority(dark_priority);
        _under.push_back(bn::move(sprite));
    }

    constexpr bn::string_view press = "Press Start";
    ui_text::print(_start, (bn::display::width() - ui_text::width(press)) / 2, start_y, press);
    _sweep();
}

title::~title()
{
    bn::window::outside().set_show_bg(_lit, true);
    bn::rect_window::internal().set_boundaries(0, 0, 0, 0);
    bn::blending::set_transparency_alpha(field_alpha);
}

void title::_sweep()
{
    int angle = (first_angle + (_frame * 360) / turn_frames) % 360;
    bn::fixed right = bn::degrees_lut_sin(angle);
    bn::fixed towards = bn::max(bn::degrees_lut_cos(angle), bn::fixed(0));
    int middle = bn::display::width() / 2;
    // facing the other way, there's nothing to see
    // it reaches right out as soon as it clears the tower
    int out = right > 0 ? (bn::sqrt(right) * reach).round_integer() : 0;
    // across for each line up or down
    bn::fixed across = 1 / (narrow + towards * towards * wider);
    for(int line = 0; line < bn::display::height(); ++line)
    {
        int off = bn::max(bn::abs(line - assets::title_lamp_y) - lamp_half_height, 0);
        int first = assets::title_lamp_x + (across * off).round_integer();
        // its far end is round
        int end = off < out ? bn::sqrt(out * out - off * off) : 0;
        int last = bn::min(assets::title_lamp_x + end, bn::display::width());
        bool shown = first < last;
        _edges[line] = shown ? bn::make_pair(bn::fixed(first - middle), bn::fixed(last - middle)) :
                               bn::make_pair(bn::fixed(-middle), bn::fixed(-middle));
    }

    _beam.reload_deltas_ref();
}

void title::_open_menu()
{
    _phase = phase::choosing;
    _menu.emplace(_layer, 10, 14, 10, 5, options, 1, true);
}

void title::_leave(bool carrying_on)
{
    _carrying_on = carrying_on;
    _phase = phase::leaving;
}

void title::update()
{
    ++_frame;
    _fog.set_position(_fog.x() + bn::fixed(1) / 5, _fog.y() + bn::fixed(1) / 24);
    _sweep();

    if(_frame <= fade_in_frames)
    {
        fade(1 - bn::fixed(_frame) / fade_in_frames);
    }

    // nothing at first, and never for long
    bn::fixed breath = bn::max(bn::degrees_lut_sin(bn::fixed(((_frame % breath_frames) * 360) / breath_frames)),
                               bn::fixed(0));
    bn::sprite_palette_ptr glow = _under[0].palette();
    glow.set_fade(still_water, 1 - breath);

    for(bn::sprite_ptr& sprite : _under)
    {
        sprite.set_visible(breath > 0);
    }

    bool prompting = _phase == phase::waiting && _frame > fade_in_frames && (_frame / blink_frames) % 3;

    for(bn::sprite_ptr& letters : _start)
    {
        letters.set_visible(prompting);
    }

    switch(_phase)
    {

    case phase::waiting:
        if(bn::keypad::start_pressed() || bn::keypad::a_pressed())
        {
            sfx::play(sfx::effect::choose);

            if(save::exists())
            {
                _open_menu();
            }
            else
            {
                _leave(false);
            }
        }

        break;

    case phase::choosing:
    {
        int chosen = _menu->update();

        if(chosen == menu::waiting)
        {
            break;
        }

        _menu.reset();

        if(chosen == 0)
        {
            _leave(true);
        }
        else if(chosen == 1)
        {
            _phase = phase::sure;
            _text.show("Start again? The old game is kept until you next save.", text_box::mode::hold);
            _question.emplace(_layer, 29, 14);
        }
        else
        {
            _phase = phase::waiting;
        }

        break;
    }

    case phase::sure:
    {
        int answer = _question->update();

        if(answer == menu::waiting)
        {
            break;
        }

        _question.reset();
        _text.close();

        if(answer == 0)
        {
            _leave(false);
        }
        else
        {
            _open_menu();
        }

        break;
    }

    case phase::leaving:
        ++_fade;
        fade(bn::fixed(bn::min(_fade, fade_out_frames)) / fade_out_frames);

        if(_fade > fade_out_frames)
        {
            _phase = phase::done;
        }

        break;

    default:
        break;
    }

    _text.update();
    _layer.update();
}

}
