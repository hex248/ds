#ifndef NK_EVOLUTION_H
#define NK_EVOLUTION_H

#include "bn_optional.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"

#include "front_sprite.h"
#include "screens.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// a party member evolving, after a battle: fog rolls in round it until only its silhouette shows, the
// outline twitches between the old shape and the new, its eye's glint goes out and comes back somewhere
// else, and the fog thins away from what it is now. it can't be stopped. then any move the new form
// learns at its level, with the choice of one to forget.
class evolution
{

public:
    explicit evolution(int party_index);
    ~evolution();

    evolution(const evolution&) = delete;
    evolution& operator=(const evolution&) = delete;

    void update();

    // it has faded out at the end
    [[nodiscard]] bool done() const
    {
        return _phase == phase::done;
    }

private:
    enum class phase : uint8_t
    {
        scene,
        told,
        learning,
        learn_told,
        fade_out,
        done
    };

    int _index;
    int _from;
    int _to;
    ui_layer _layer;
    text_box _text;
    bn::regular_bg_ptr _fog;
    front_sprite _monster;
    bn::sprite_ptr _glint;
    bn::optional<learn_screen> _screen;
    phase _phase = phase::scene;
    int _frame = 0;
    // which shape is showing: the new one once true
    bool _changed = false;
    // the moves the new form learns now, and the one being offered
    int _learn[4] = {};
    int _learn_count = 0;
    int _learn_next = 0;
    // it knows four already, so the screen to choose on opens after the text
    bool _choosing = false;

    void _animate();
    void _show_shape(bool changed);
    void _place_glint(int species);
    void _offer_next();
    void _open_learn();
    void _update_learn();
    void _set_scene_visible(bool visible);
};

}

#endif
