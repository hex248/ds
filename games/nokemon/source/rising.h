#ifndef NK_RISING_H
#define NK_RISING_H

#include "bn_fixed.h"
#include "bn_display.h"
#include "bn_regular_bg_position_hbe_ptr.h"
#include "bn_regular_bg_ptr.h"

#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the finale's close-up: the empty sea at night, then deepcaller coming up out of it, lamp first, still
// asleep. it roars, talks in its sleep, and the screen goes black again.
class rising
{

public:
    explicit rising(const char* text);

    rising(const rising&) = delete;
    rising& operator=(const rising&) = delete;

    void update();

    [[nodiscard]] bool done() const
    {
        return _done;
    }

private:
    const char* _said;
    ui_layer _layer;
    text_box _text;
    bn::regular_bg_ptr _back;
    bn::regular_bg_ptr _head;
    bn::regular_bg_ptr _front;
    // how far each line of the near sea sways
    alignas(int) bn::fixed _sway[bn::display::height()] = {};
    bn::regular_bg_position_hbe_ptr _swaying;
    int _frame = 0;
    int _fade_out = 0;
    bool _speaking = false;
    bool _done = false;

    void _place(bn::fixed sunk, int rumble);
    void _surface(bn::fixed amount);
};

}

#endif
