#ifndef NK_TITLE_H
#define NK_TITLE_H

#include "bn_display.h"
#include "bn_fixed.h"
#include "bn_optional.h"
#include "bn_rect_window_boundaries_hbe_ptr.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_utility.h"
#include "bn_vector.h"

#include "menu.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the title screen: greywash at night in the fog, the lighthouse's beam coming round, lighting the name
// and whatever else is there. start opens the menu: carry on with the save, or begin again.
class title
{

public:
    title();
    ~title();

    title(const title&) = delete;
    title& operator=(const title&) = delete;

    void update();

    // it has faded out
    [[nodiscard]] bool done() const
    {
        return _phase == phase::done;
    }

    // whether to load the save, or start a new game
    [[nodiscard]] bool carrying_on() const
    {
        return _carrying_on;
    }

private:
    enum class phase : uint8_t
    {
        waiting,
        choosing,
        // there's a save, and they've asked for a new game
        sure,
        leaving,
        done
    };

    ui_layer _layer;
    text_box _text;
    bn::regular_bg_ptr _dark;
    bn::regular_bg_ptr _lit;
    bn::regular_bg_ptr _fog;
    bn::vector<bn::sprite_ptr, 2> _under;
    bn::vector<bn::sprite_ptr, 6> _start;
    // the beam's left and right on each line, from the screen's middle
    alignas(int) bn::pair<bn::fixed, bn::fixed> _edges[bn::display::height()];
    bn::rect_window_boundaries_hbe_ptr _beam;
    bn::optional<menu> _menu;
    bn::optional<yes_no> _question;
    phase _phase = phase::waiting;
    bool _carrying_on = false;
    int _frame = 0;
    int _fade = 0;

    void _sweep();
    void _open_menu();
    void _leave(bool carrying_on);
};

}

#endif
