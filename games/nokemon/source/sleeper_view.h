#ifndef NK_SLEEPER_VIEW_H
#define NK_SLEEPER_VIEW_H

#include "bn_color.h"
#include "bn_display.h"
#include "bn_fixed.h"
#include "bn_regular_bg_position_hbe_ptr.h"
#include "bn_regular_bg_ptr.h"

namespace nk
{

// deepcaller the size of the screen: the night behind it, its head, and the near sea and beach in front,
// which it sinks behind. the rising and the boss battle share it.
class sleeper_view
{

public:
    enum class pose : uint8_t
    {
        asleep,
        roar,
        // the lamp's out
        dark,
        awake,
        awake_roar,
        awake_dark
    };

    // how far down it's wholly under the near sea, lamp and all
    static constexpr int depth = 104;
    // what stands on the beach goes in front of the sea, and what's in the water behind it
    static constexpr int beach_priority = 1;
    static constexpr int water_priority = 2;

    sleeper_view();

    sleeper_view(const sleeper_view&) = delete;
    sleeper_view& operator=(const sleeper_view&) = delete;

    void set_pose(pose shown);

    void place(bn::fixed sunk, int rumble);

    // how much of its reflection, the lamp's path and the foam round it show in the water
    void surface(bn::fixed amount);

    // the red tide's light, 0 to 1: on its face, and staining the sky and the sea
    void glow(bn::fixed amount);

    // a flash of white on the head, 0 to 1, over the glow
    void flash(bn::fixed amount);

    // the sky and the sea darkened, 0 to 1, over the glow: it stays lit
    void dim(bn::fixed amount);

    void set_visible(bool visible);

    // sways the near sea
    void update();

private:
    bn::regular_bg_ptr _back;
    bn::regular_bg_ptr _head;
    bn::regular_bg_ptr _front;
    pose _pose = pose::asleep;
    bn::fixed _glow = 0;
    // how far each line of the near sea sways
    alignas(int) bn::fixed _sway[bn::display::height()] = {};
    bn::regular_bg_position_hbe_ptr _swaying;
    int _frame = 0;
};

}

#endif
