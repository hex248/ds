#ifndef NK_MOVE_FX_H
#define NK_MOVE_FX_H

#include "bn_fixed.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

#include "nk_data.h"

namespace nk
{

struct fx_cue;
struct fx_stage;

// a move played out between two monsters: a timed list of small pieces thrown, raised and scattered
// (tools/bible/fx.cjs), the target shaken where they land, and the scene behind darkened for some. most
// go by the move's type and kind; a few have a look of their own.
class move_fx
{

public:
    // whether there's anything to show for a move (or a condition)
    [[nodiscard]] static bool has(int id);

    // things that aren't moves, but happen to somebody: they go by numbers past the moves'
    enum condition
    {
        burn = 200,
        poison,
        paralysis,
        sleep,
        confusion,
        stat_up,
        stat_down,
        heal
    };

    [[nodiscard]] static condition of(data::status status);

    // the middle of a monster, from the screen's middle
    struct spot
    {
        int x;
        int y;
    };

    // from whoever uses it (or whoever it happens to) to its target. mirrored when it goes from right to left
    move_fx(int id, const spot& user, const spot& target, bool mirrored);

    // advances a frame; false once it's over
    bool update();

    // how far the target's shaken sideways, in pixels
    [[nodiscard]] int shake() const;

    // how far the whole scene's jolted up, for moves that shake the ground (0 or less)
    [[nodiscard]] int quake() const;

    // how dark the scene behind is, 0 to 1
    [[nodiscard]] bn::fixed dim() const;

private:
    struct piece
    {
        const fx_cue* cue;
        bn::sprite_ptr sprite;
        int age;
    };

    static constexpr int max_pieces = 32;

    const fx_stage* _stage;
    spot _spots[2];
    bool _mirrored;
    int _frame = 0;
    int _next = 0;
    bn::vector<piece, max_pieces> _pieces;

    void _start(const fx_cue& cue);
    void _place(piece& p) const;
};

}

#endif
