#include "rising.h"

#include "bn_bg_palette_ptr.h"
#include "bn_bg_palettes.h"
#include "bn_math.h"
#include "bn_regular_bg_items_deep_asleep.h"
#include "bn_regular_bg_items_deep_back.h"
#include "bn_regular_bg_items_deep_front.h"
#include "bn_regular_bg_items_deep_roar.h"
#include "bn_sprite_palettes.h"

#include "nk_assets.h"

namespace nk
{

namespace
{
    constexpr int fade_frames = 48;
    // the sea is empty until this frame, then it comes up over this long
    constexpr int rise_start = 130;
    constexpr int rise_frames = 420;
    constexpr int risen = rise_start + rise_frames;
    constexpr int roar_start = risen + 70;
    constexpr int roar_frames = 100;
    constexpr int speech = roar_start + roar_frames + 40;
    // how far down it starts: under the near sea, lamp and all
    constexpr int depth = 104;
    // the near sea's first line
    constexpr int sea_top = 95;

    void fade(bn::color color, bn::fixed amount)
    {
        bn::bg_palettes::set_fade(color, amount);
        bn::sprite_palettes::set_fade(color, amount);
    }
}

rising::rising(const char* text) :
    _said(text),
    _layer(4, 2),
    _text(_layer, 0, 14, 29, 5),
    _back(bn::regular_bg_items::deep_back.create_bg(0, 0)),
    _head(bn::regular_bg_items::deep_asleep.create_bg(0, 0)),
    _front(bn::regular_bg_items::deep_front.create_bg(0, 0)),
    _swaying(bn::regular_bg_position_hbe_ptr::create_horizontal(_front, _sway))
{
    _back.set_priority(3);
    _head.set_priority(2);
    _front.set_priority(1);
    _place(depth, 0);
    _surface(0);
    fade(bn::color(0, 0, 0), 1);
}

void rising::_place(bn::fixed sunk, int rumble)
{
    _back.set_top_left_position(rumble, 0);
    _head.set_top_left_position(rumble, sunk);
    _front.set_top_left_position(rumble, 0);
}

void rising::_surface(bn::fixed amount)
{
    // its reflection, the lamp's path and the foam round it come through the water's own colours
    bn::bg_palette_ptr palette = _front.palette();

    for(const assets::surfacing_colour& colour : assets::deep_surfacing)
    {
        auto mix = [amount](int from, int to) { return from + (amount * (to - from)).round_integer(); };
        palette.set_color(colour.index, bn::color(mix(colour.calm.red(), colour.risen.red()),
                                                  mix(colour.calm.green(), colour.risen.green()),
                                                  mix(colour.calm.blue(), colour.risen.blue())));
    }
}

void rising::update()
{
    if(_done)
    {
        return;
    }

    ++_frame;

    if(_frame <= fade_frames)
    {
        fade(bn::color(0, 0, 0), 1 - bn::fixed(_frame) / fade_frames);
    }

    bn::fixed sunk = depth;
    int rumble = 0;

    if(_frame >= risen)
    {
        // it breathes
        sunk = 1 + bn::degrees_lut_sin(bn::fixed((_frame * 2) % 360));
    }
    else if(_frame >= rise_start)
    {
        bn::fixed t = bn::fixed(_frame - rise_start) / rise_frames;
        bn::fixed eased = t * t * (3 - 2 * t);
        sunk = 1 + (depth - 1) * (1 - eased);
        rumble = _frame / 3 % 2;
        _surface(bn::clamp((eased - bn::fixed(0.15)) * 2, bn::fixed(0), bn::fixed(1)));
    }
    else if(_frame >= rise_start - 50)
    {
        rumble = _frame / 3 % 2;
    }

    if(_frame == roar_start)
    {
        _head.set_item(bn::regular_bg_items::deep_roar);
    }
    else if(_frame == roar_start + roar_frames)
    {
        _head.set_item(bn::regular_bg_items::deep_asleep);
    }

    if(_frame >= roar_start && _frame < roar_start + roar_frames)
    {
        rumble = _frame / 2 % 2 ? 2 : -2;
    }

    _place(sunk, rumble);

    for(int line = sea_top; line < bn::display::height(); ++line)
    {
        // nearer lines sway further; the beach under them stays put
        int near = line - sea_top;
        _sway[line] = near < 20 ? bn::degrees_lut_sin(bn::fixed((line * 23 + _frame * 2) % 360)) * (1 + near / 10) : 0;
    }

    _swaying.reload_deltas_ref();

    if(_frame == speech)
    {
        _text.show(_said);
        _speaking = true;
    }
    else if(_speaking && ! _text.active())
    {
        ++_fade_out;
        fade(bn::color(0, 0, 0), bn::fixed(_fade_out) / fade_frames);
        _done = _fade_out == fade_frames;
    }

    _text.update();
    _layer.update();
}

}
