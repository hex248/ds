#include "clock.h"

#include "state.h"

namespace nk::clock
{

namespace
{
    constexpr int frames_per_minute = 60;
    constexpr int minutes_per_day = 24 * 60;
    constexpr int dusk = 18 * 60;
    constexpr int night = 20 * 60;
    constexpr int dawn = 5 * 60;
    constexpr int day = 7 * 60;
}

void tick()
{
    game_state& s = state();

    // once everyone has gone, it stays the middle of the night until it's over
    if(s.flags[script_data::flag::world_empty])
    {
        s.minutes = 23 * 60;
        return;
    }

    if(++s.frames == frames_per_minute)
    {
        s.frames = 0;
        s.minutes = (s.minutes + 1) % minutes_per_day;

        // knocked out, it's back in the bay by the next night
        if(s.minutes == day)
        {
            s.flags.set(script_data::flag::deepcaller_resting, false);
        }
    }
}

int hour()
{
    return state().minutes / 60;
}

int minute()
{
    return state().minutes % 60;
}

int darkness()
{
    int m = state().minutes;

    if(m >= night || m < dawn)
    {
        return darkest;
    }

    if(m < day)
    {
        return darkest - ((m - dawn) * darkest) / (day - dawn);
    }

    if(m >= dusk)
    {
        return ((m - dusk) * darkest) / (night - dusk);
    }

    return 0;
}

}
