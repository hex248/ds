#ifndef NK_INTRO_H
#define NK_INTRO_H

#include "bn_optional.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_vector.h"

#include "portrait.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the player's name: the portrait beside a grid of letters. d-pad and a type, b deletes, start jumps to
// done, select switches case (it switches to lower case by itself after the first letter)
class name_entry
{

public:
    explicit name_entry(ui_layer& layer);
    ~name_entry();

    name_entry(const name_entry&) = delete;
    name_entry& operator=(const name_entry&) = delete;

    // false once the name is done; it's then in the game state
    bool update();

private:
    ui_layer& _layer;
    bn::vector<bn::sprite_ptr, 3> _portrait;
    bn::vector<bn::sprite_ptr, 48> _keys;
    bn::vector<bn::sprite_ptr, 8> _typed;
    bn::vector<bn::sprite_ptr, 16> _prompt;
    bn::sprite_ptr _cursor;
    bn::string<16> _name;
    int _selected = 0;
    bool _lower = false;

    void _draw_keys();
    void _draw_name();
    void _point();
    void _press(int key);
};

// a new game's start: in the dark, fog rolls in and edith speaks to the player, asks their name, and
// lets them go. the field starts once it's done.
class intro
{

public:
    intro();
    ~intro();

    intro(const intro&) = delete;
    intro& operator=(const intro&) = delete;

    void update();

    [[nodiscard]] bool done() const
    {
        return _step == step::done;
    }

private:
    enum class step : uint8_t
    {
        fade_in,
        talk,
        name,
        farewell,
        fade_out,
        done
    };

    ui_layer _layer;
    text_box _text;
    bn::regular_bg_ptr _fog;
    portrait _edith;
    bn::optional<name_entry> _entry;
    step _step = step::fade_in;
    int _frame = 0;
    int _line = 0;

    void _hide_edith(bool hidden);
};

}

#endif
