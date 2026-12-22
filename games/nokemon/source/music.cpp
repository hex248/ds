#include "music.h"

#include "bn_fixed.h"
#include "bn_music.h"

namespace nk::music
{

namespace
{
    constexpr int fade_frames = 40;

    track playing = track::none;
    track next = track::none;
    int fade_left = 0;

    void start(track wanted)
    {
        playing = wanted;
        next = wanted;
        fade_left = 0;

        if(wanted == track::none)
        {
            if(bn::music::playing())
            {
                bn::music::stop();
            }
        }
        else
        {
            tracks[int(wanted)].play(1);
        }
    }
}

void play(track wanted)
{
    if(wanted == next)
    {
        return;
    }

    if(playing == track::none)
    {
        start(wanted);
        return;
    }

    next = wanted;

    // changed its mind part way: the old one comes back up
    if(wanted == playing)
    {
        fade_left = 0;
        bn::music::set_volume(1);
    }
    else if(! fade_left)
    {
        fade_left = fade_frames;
    }
}

void cut(track wanted)
{
    if(wanted != playing || fade_left)
    {
        start(wanted);
    }
}

void update()
{
    if(! fade_left)
    {
        return;
    }

    if(--fade_left)
    {
        bn::music::set_volume(bn::fixed(fade_left) / fade_frames);
    }
    else
    {
        start(next);
    }
}

}
