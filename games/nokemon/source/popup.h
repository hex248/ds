#ifndef NK_POPUP_H
#define NK_POPUP_H

#include "bn_optional.h"
#include "bn_sprite_ptr.h"
#include "bn_string_view.h"
#include "bn_vector.h"

namespace nk
{

// the sign with a place's name that slides down at the top left when the player arrives, holds a
// moment and slides away, as in gen 3.
class popup
{

public:
    explicit popup(const bn::string_view& name);

    void update();

    [[nodiscard]] bool done() const
    {
        return _frame >= _length;
    }

private:
    bn::sprite_ptr _panel;
    // names too long for the panel get a second one, for the right end
    bn::optional<bn::sprite_ptr> _right_end;
    int _right_x = 0;
    bn::vector<bn::sprite_ptr, 16> _text;
    int _frame = 0;
    int _length;
    int _y;

    void _move_to(int y);
};

}

#endif
