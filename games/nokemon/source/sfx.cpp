#include "sfx.h"

#include "bn_fixed.h"
#include "bn_keypad.h"

namespace nk::sfx
{

namespace
{
    constexpr bn::fixed cry_volume = 1;
    constexpr bn::fixed fainting_speed = 0.72;

    bool keys_done = false;
    // what has started this frame, so two of the same don't double up
    int last_played = -1;
}

void play(effect sound)
{
    if(int(sound) != last_played)
    {
        last_played = int(sound);
        music::effects[int(sound)].play();
    }
}

void cry(int species, bool fainting)
{
    music::cries[species].play(cry_volume, fainting ? fainting_speed : bn::fixed(1), 0);
}

void menu_keys()
{
    if(keys_done)
    {
        return;
    }

    keys_done = true;

    if(bn::keypad::a_pressed())
    {
        play(effect::choose);
    }
    else if(bn::keypad::b_pressed())
    {
        play(effect::back);
    }
    else if(bn::keypad::up_pressed() || bn::keypad::down_pressed() || bn::keypad::left_pressed() ||
            bn::keypad::right_pressed())
    {
        play(effect::move);
    }
}

void update()
{
    keys_done = false;
    last_played = -1;
}

}
