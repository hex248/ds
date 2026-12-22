#include "sleeper_view.h"

#include "bn_bg_palette_ptr.h"
#include "bn_math.h"
#include "bn_regular_bg_items_deep_asleep.h"
#include "bn_regular_bg_items_deep_awake.h"
#include "bn_regular_bg_items_deep_awake_dark.h"
#include "bn_regular_bg_items_deep_awake_roar.h"
#include "bn_regular_bg_items_deep_back.h"
#include "bn_regular_bg_items_deep_dark.h"
#include "bn_regular_bg_items_deep_front.h"
#include "bn_regular_bg_items_deep_roar.h"

#include "nk_assets.h"

namespace nk
{

namespace
{
    // the near sea's first line, and how many lines of it there are before the beach
    constexpr int sea_top = 95;
    constexpr int sea_lines = 20;

    // by sleeper_view::pose
    constexpr const bn::regular_bg_item* heads[] = {
        &bn::regular_bg_items::deep_asleep, &bn::regular_bg_items::deep_roar, &bn::regular_bg_items::deep_dark,
        &bn::regular_bg_items::deep_awake, &bn::regular_bg_items::deep_awake_roar,
        &bn::regular_bg_items::deep_awake_dark
    };

    constexpr bn::color stain(17, 0, 2);
    constexpr bn::fixed back_glow = 0.6;
    constexpr bn::fixed front_glow = 0.45;
    constexpr bn::fixed head_glow = 0.3;

    void tint(bn::regular_bg_ptr& bg, bn::color color, bn::fixed amount)
    {
        bn::bg_palette_ptr palette = bg.palette();
        palette.set_fade(color, amount);
    }
}

sleeper_view::sleeper_view() :
    _back(bn::regular_bg_items::deep_back.create_bg(0, 0)),
    _head(bn::regular_bg_items::deep_asleep.create_bg(0, 0)),
    _front(bn::regular_bg_items::deep_front.create_bg(0, 0)),
    _swaying(bn::regular_bg_position_hbe_ptr::create_horizontal(_front, _sway))
{
    _back.set_priority(3);
    _head.set_priority(water_priority);
    _front.set_priority(beach_priority);
    place(0, 0);
}

void sleeper_view::set_pose(pose shown)
{
    if(shown != _pose)
    {
        _pose = shown;
        _head.set_item(*heads[int(shown)]);
        glow(_glow);
    }
}

void sleeper_view::place(bn::fixed sunk, int rumble)
{
    _back.set_top_left_position(rumble, 0);
    _head.set_top_left_position(rumble, sunk);
    _front.set_top_left_position(rumble, 0);
}

void sleeper_view::surface(bn::fixed amount)
{
    bn::bg_palette_ptr palette = _front.palette();

    for(const assets::surfacing_colour& colour : assets::deep_surfacing)
    {
        auto mix = [amount](int from, int to) { return from + (amount * (to - from)).round_integer(); };
        palette.set_color(colour.index, bn::color(mix(colour.calm.red(), colour.risen.red()),
                                                  mix(colour.calm.green(), colour.risen.green()),
                                                  mix(colour.calm.blue(), colour.risen.blue())));
    }
}

void sleeper_view::glow(bn::fixed amount)
{
    _glow = amount;
    tint(_back, stain, amount * back_glow);
    tint(_front, stain, amount * front_glow);
    tint(_head, stain, amount * head_glow);
}

void sleeper_view::flash(bn::fixed amount)
{
    if(amount > 0)
    {
        tint(_head, bn::color(31, 31, 31), amount);
    }
    else
    {
        tint(_head, stain, _glow * head_glow);
    }
}

void sleeper_view::dim(bn::fixed amount)
{
    if(amount > 0)
    {
        tint(_back, bn::color(0, 0, 0), amount);
        tint(_front, bn::color(0, 0, 0), amount);
    }
    else
    {
        glow(_glow);
    }
}

void sleeper_view::set_visible(bool visible)
{
    _back.set_visible(visible);
    _head.set_visible(visible);
    _front.set_visible(visible);
}

void sleeper_view::update()
{
    ++_frame;

    for(int near = 0; near < sea_lines; ++near)
    {
        // nearer lines sway further; the beach under them stays put
        int line = sea_top + near;
        _sway[line] = bn::degrees_lut_sin(bn::fixed((line * 23 + _frame * 2) % 360)) * (1 + near / 10);
    }

    _swaying.reload_deltas_ref();
}

}
