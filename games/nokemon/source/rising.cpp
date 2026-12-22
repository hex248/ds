#include "rising.h"

#include "bn_bg_palettes.h"
#include "bn_math.h"
#include "bn_sprite_palettes.h"

#include "music.h"

namespace nk
{

namespace
{
    constexpr int fade_frames = 48;
    // the sea is empty until this frame, then it comes up over this long
    constexpr int rise_start = 130;
    constexpr int rise_frames = 420;
    constexpr int risen = rise_start + rise_frames;
    constexpr int rumble_every = 80;
    constexpr int roar_start = risen + 70;
    constexpr int roar_frames = 100;
    constexpr int speech = roar_start + roar_frames + 40;

    void fade(bn::color color, bn::fixed amount)
    {
        bn::bg_palettes::set_fade(color, amount);
        bn::sprite_palettes::set_fade(color, amount);
    }
}

rising::rising(const char* text) :
    _said(text),
    _layer(4, 2),
    _text(_layer, 0, 14, 29, 5)
{
    _view.place(sleeper_view::depth, 0);
    _view.surface(0);
    fade(bn::color(0, 0, 0), 1);
    music::cut(music::track::none);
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

    bn::fixed sunk = sleeper_view::depth;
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
        sunk = 1 + (sleeper_view::depth - 1) * (1 - eased);
        rumble = _frame / 3 % 2;
        _view.surface(bn::clamp((eased - bn::fixed(0.15)) * 2, bn::fixed(0), bn::fixed(1)));
    }
    else if(_frame >= rise_start - 50)
    {
        rumble = _frame / 3 % 2;
    }

    if(_frame >= rise_start - 50 && _frame < risen - rumble_every / 2 && _frame % rumble_every == 0)
    {
        bn::sound_items::sting_rumble.play();
    }

    if(_frame == roar_start)
    {
        bn::sound_items::sting_roar.play();
        _view.set_pose(sleeper_view::pose::roar);
    }
    else if(_frame == roar_start + roar_frames)
    {
        _view.set_pose(sleeper_view::pose::asleep);
    }

    if(_frame >= roar_start && _frame < roar_start + roar_frames)
    {
        rumble = _frame / 2 % 2 ? 2 : -2;
    }

    _view.place(sunk, rumble);
    _view.update();

    if(_frame == speech)
    {
        _text.show(_said);
        music::play(music::track::sleeper);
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
