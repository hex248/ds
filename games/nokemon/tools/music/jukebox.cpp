// plays the songs and nothing else, for recording them (record.sh): right picks the next, a plays it
#include "bn_core.h"
#include "bn_keypad.h"
#include "bn_music_items_info.h"

int main()
{
    bn::core::init();
    int index = 0;

    while(true)
    {
        if(bn::keypad::a_pressed())
        {
            bn::music_items_info::span[index].first.play(1);
        }

        if(bn::keypad::right_pressed() && index < bn::music_items_info::span.size() - 1)
        {
            ++index;
        }

        bn::core::update();
    }
}
