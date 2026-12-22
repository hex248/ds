#ifndef NK_ENDING_H
#define NK_ENDING_H

#include "bn_optional.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

#include "front_sprite.h"
#include "portrait.h"
#include "state.h"

namespace nk
{

// the morning after, on the beach: the sun comes up, the player dances with each of the party in turn
// while the credits rise out of the sea, then everyone dances together. holding a hurries the credits.
class ending
{

public:
    ending();

    ending(const ending&) = delete;
    ending& operator=(const ending&) = delete;

    void update();

    [[nodiscard]] bool done() const
    {
        return _done;
    }

private:
    struct line
    {
        bn::vector<bn::sprite_ptr, 8> letters;
        bn::fixed y;
    };

    bn::regular_bg_ptr _sky;
    bn::regular_bg_ptr _shore;
    bn::sprite_ptr _sun;
    portrait _player;
    // the one dancing now, or everyone at the end
    bn::vector<front_sprite, party_size> _partners;
    bn::vector<line, 12> _lines;
    int _next_line = 0;
    // how far the credits have risen, in pixels: the dances are timed by it
    bn::fixed _risen = 0;
    int _dancer = -1;
    int _solo_frame = 0;
    // frames since everyone came on, or -1
    int _together = -1;
    int _fade_out = 0;
    int _frame = 0;
    bool _done = false;

    void _roll();
    void _dance();
    void _bring_together();
};

}

#endif
