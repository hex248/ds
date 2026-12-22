#include "move_fx.h"

#include "bn_math.h"
#include "bn_optional.h"
#include "bn_span.h"
#include "bn_sprite_items_fx_claw.h"
#include "bn_sprite_items_fx_eyes.h"
#include "bn_sprite_items_fx_fire.h"
#include "bn_sprite_items_fx_ghost.h"
#include "bn_sprite_items_fx_hand.h"
#include "bn_sprite_items_fx_water.h"

#include "nk_data.h"
#include "sfx.h"

namespace nk
{

namespace
{
    // the middles of the two monsters, from the screen's middle: the player's back, and the foe's front
    constexpr int stand_x[] = { -56, 56 };
    constexpr int stand_y[] = { 12, -38 };
    constexpr int sprite_priority = 1;
    constexpr int front_z = -10;
    constexpr int behind_z = 10;
    // the scene darkens and clears again over this long
    constexpr int dim_frames = 14;
    constexpr int shake_reach = 2;

    enum class sheet : uint8_t { fire, water, ghost, claw, eyes, hand };

    enum class way : uint8_t
    {
        // straight there
        line,
        // thrown, up and over by `sway`
        arc,
        // weaving up and down by `sway`
        wave,
        // off quickly, then slowing: scattered
        burst,
        // slowly at first, then faster
        gather,
        // round its start, `sway` out, once and a half
        ring
    };
}

// a piece's part: it starts at `at`, from a point beside the user or the target to another, over `life`
// frames, showing `frames` cells of its sheet from `cell`, each for `hold` (the last one stays). x is
// towards the foe for the player's moves, and mirrored for the foe's.
struct fx_cue
{
    uint8_t at;
    sheet from_sheet;
    uint8_t cell;
    uint8_t frames;
    uint8_t hold;
    // goes round its cells again and again
    bool loop;
    way path;
    // 0 the user, 1 the target
    uint8_t from;
    int8_t x0;
    int8_t y0;
    uint8_t to;
    int8_t x1;
    int8_t y1;
    uint8_t life;
    int8_t sway;
    bool behind;
};

struct fx_stage
{
    bn::span<const fx_cue> cues;
    // frames before the hit follows
    uint8_t length;
    // when the target shakes, and for how long
    uint8_t shake_at;
    uint8_t shake_length;
    // how dark the scene goes, in tenths
    uint8_t dim;
    sfx::effect sound;
    uint8_t sound_at;
};

namespace
{
    constexpr bool on = true;
    constexpr bool off = false;

    // --- fire ---------------------------------------------------------------------------------------------

    constexpr fx_cue flick(int at, int y)
    {
        return { uint8_t(at), sheet::fire, 3, 2, 4, on, way::arc, 0, 20, -6, 1, 0, int8_t(y), 20, 16, off };
    }

    // a flame rising off the target, then its smoke
    constexpr fx_cue lick(int at, int x, int y, int first)
    {
        return { uint8_t(at), sheet::fire, uint8_t(first), 2, 5, on, way::gather, 1, int8_t(x), int8_t(y), 1,
                 int8_t(x), int8_t(y - 14), 20, 0, off };
    }

    constexpr fx_cue smoke(int at, int x, int y)
    {
        return { uint8_t(at), sheet::fire, 6, 2, 10, off, way::line, 1, int8_t(x), int8_t(y), 1, int8_t(x + 4),
                 int8_t(y - 16), 20, 0, off };
    }

    constexpr fx_cue spark(int at, int x, int y)
    {
        return { uint8_t(at), sheet::fire, 5, 1, 1, off, way::burst, 1, 0, 0, 1, int8_t(x), int8_t(y), 18, 0, off };
    }

    constexpr fx_cue ember[] = {
        flick(0, 8), flick(5, -6), flick(10, 4),
        spark(20, -18, -10), spark(20, 16, -14), lick(20, -4, 10, 0), spark(25, 4, -22), lick(25, 10, 4, 0),
        lick(30, -12, 6, 3), smoke(38, 2, -8), smoke(43, -10, -4),
    };

    // slow: it creeps along the ground, and catches under them
    constexpr fx_cue creep(int at, int x)
    {
        return { uint8_t(at), sheet::fire, 3, 2, 6, on, way::wave, 0, 18, 20, 1, int8_t(x), 20, 30, 2, off };
    }

    constexpr fx_cue smoulder[] = {
        creep(0, -18), creep(5, -6), creep(10, 6), creep(15, 18),
        lick(30, -18, 18, 0), lick(34, -6, 20, 1), lick(38, 6, 20, 0), lick(42, 18, 18, 1),
        smoke(46, -14, 2), lick(48, -10, 10, 3), smoke(50, 6, 0), lick(52, 10, 8, 3), smoke(56, 14, -6),
    };

    // a stream of it, then the target ringed in flame
    constexpr fx_cue stream(int at, int y)
    {
        return { uint8_t(at), sheet::fire, 0, 3, 3, on, way::wave, 0, 22, -4, 1, 0, int8_t(y), 16, 5, off };
    }

    constexpr fx_cue circle(int at, int x, int y, bool behind)
    {
        return { uint8_t(at), sheet::fire, 0, 3, 4, on, way::gather, 1, int8_t(x), int8_t(y), 1, int8_t(x / 2),
                 int8_t(y - 22), 24, 0, behind };
    }

    constexpr fx_cue blaze[] = {
        stream(0, 6), stream(3, -8), stream(6, 2), stream(9, 10), stream(12, -4), stream(15, 6), stream(18, 0),
        circle(22, -24, 16, off), circle(24, 24, 14, on), circle(26, -8, 22, off), circle(28, 10, 22, off),
        circle(30, 0, 10, on), circle(32, -18, 20, off), circle(34, 20, 18, off), smoke(44, -8, -10),
        circle(36, -2, 20, off), smoke(48, 10, -12), smoke(52, 0, -16),
    };

    constexpr fx_cue claws[] = {
        { 0, sheet::claw, 0, 3, 4, off, way::line, 1, 0, 0, 1, 0, 0, 15, 0, off },
        spark(5, -24, 14), spark(5, 22, -16), spark(6, -10, 20), spark(6, 12, 16), spark(7, -20, -8), spark(7, 4, -22),
        lick(8, -10, 10, 3), lick(11, 8, -2, 3), smoke(16, -8, -2), smoke(19, 8, -8),
    };

    // a light swinging out across the dark, and going away again
    constexpr fx_cue lure[] = {
        { 0, sheet::fire, 0, 3, 6, on, way::wave, 0, 20, -14, 1, -16, -12, 44, 7, off },
        { 44, sheet::fire, 0, 3, 6, on, way::ring, 1, -4, -8, 1, 0, 0, 30, 14, off },
        { 74, sheet::fire, 6, 2, 8, off, way::line, 1, -4, -10, 1, 0, -20, 16, 0, off },
    };

    // --- water --------------------------------------------------------------------------------------------

    constexpr fx_cue bubble(int at, int cell, int y, int sway)
    {
        return { uint8_t(at), sheet::water, uint8_t(cell), 1, 1, off, way::wave, 0, 22, -4, 1, 0, int8_t(y), 26,
                 int8_t(sway), off };
    }

    constexpr fx_cue popped(int at, int y)
    {
        return { uint8_t(at), sheet::water, 3, 1, 1, off, way::line, 1, 0, int8_t(y), 1, 0, int8_t(y), 6, 0, off };
    }

    constexpr fx_cue crown(int at, int x, int y)
    {
        return { uint8_t(at), sheet::water, 6, 3, 5, off, way::line, 1, int8_t(x), int8_t(y), 1, int8_t(x), int8_t(y),
                 15, 0, off };
    }

    constexpr fx_cue drip(int at, int x, int y)
    {
        return { uint8_t(at), sheet::water, 5, 1, 1, off, way::arc, 1, 0, 0, 1, int8_t(x), int8_t(y), 20, 16, off };
    }

    constexpr fx_cue bubbles[] = {
        bubble(0, 1, -8, 7), bubble(5, 0, 6, -8), bubble(10, 2, -2, 10), bubble(15, 1, 12, -6), bubble(20, 0, -10, 8),
        popped(26, -8), popped(31, 6), drip(31, -18, 16), bubble(25, 2, 4, -9), popped(36, -2), drip(36, 16, 18),
        popped(41, 12), drip(41, -10, 20), popped(46, -10), drip(46, 20, 14), popped(51, 4),
    };

    // drops of it come down all over them, and it breaks at their feet
    constexpr fx_cue fall(int at, int x)
    {
        return { uint8_t(at), sheet::water, 4, 1, 1, off, way::gather, 1, int8_t(x), -42, 1, int8_t(x - 6), 18, 16, 0,
                 off };
    }

    constexpr fx_cue flood[] = {
        fall(0, -14), fall(3, 12), fall(6, -2), fall(9, 22), fall(12, -22), fall(14, 6), fall(16, -10), fall(18, 16),
        crown(16, -20, 14), crown(19, 6, 16), crown(22, -4, 14), fall(20, 0), crown(25, 16, 14), fall(22, -18),
        fall(24, 10), crown(28, -28, 16), crown(30, -12, 18), crown(33, 10, 18), crown(36, 26, 16),
        crown(40, -4, 16),
    };

    constexpr fx_cue soaked[] = {
        crown(0, 0, 12), drip(2, -26, 18), drip(2, 26, 18), drip(4, -14, 22), drip(4, 16, 22), crown(5, -16, 14),
        crown(8, 16, 14), drip(8, -20, 14), drip(8, 8, 24),
    };

    // rises round the one who uses it
    constexpr fx_cue veil(int at, int x, int cell, bool behind)
    {
        return { uint8_t(at), sheet::water, uint8_t(cell), 1, 1, off, way::wave, 0, int8_t(x), 24, 0, int8_t(x), -26, 34,
                 4, behind };
    }

    constexpr fx_cue shell[] = {
        veil(0, -20, 1, off), veil(4, 14, 2, on), veil(8, -4, 0, off), veil(12, 24, 1, off), veil(16, -14, 2, on),
        veil(20, 8, 1, off), veil(24, -24, 0, off), veil(28, 18, 2, off),
    };

    // --- ghost --------------------------------------------------------------------------------------------

    // it comes on slowly, goes straight through them, and out the other side
    constexpr fx_cue haunt(int at, int y, int sway)
    {
        return { uint8_t(at), sheet::ghost, 0, 3, 7, on, way::wave, 0, 14, -4, 1, 40, int8_t(y), 48, int8_t(sway), off };
    }

    constexpr fx_cue wither(int at, int x, int y)
    {
        return { uint8_t(at), sheet::ghost, 4, 2, 9, off, way::line, 1, int8_t(x), int8_t(y), 1, int8_t(x + 3),
                 int8_t(y - 10), 18, 0, off };
    }

    constexpr fx_cue haunting[] = {
        haunt(8, -10, 9), haunt(16, 8, -11), haunt(24, -2, 8), wither(44, -8, 2), haunt(32, 14, -8), wither(50, 8, -8),
        wither(56, -4, 10), wither(64, 10, 4),
    };

    // a hand comes down out of the dark behind them, and closes
    constexpr fx_cue grasp[] = {
        { 10, sheet::hand, 0, 1, 1, off, way::burst, 1, 0, -72, 1, 0, -22, 26, 0, off },
        { 36, sheet::hand, 0, 1, 1, off, way::line, 1, 0, -22, 1, 0, -20, 10, 0, off },
        { 46, sheet::hand, 1, 2, 4, off, way::burst, 1, 0, -20, 1, 0, -12, 14, 0, off },
        wither(50, -12, 4), wither(52, 12, 0), wither(56, 0, 10),
        { 60, sheet::hand, 2, 1, 1, off, way::gather, 1, 0, -12, 1, 0, -72, 14, 0, off },
    };

    // eyes open in the dark behind them, and look down
    constexpr fx_cue stare[] = {
        { 14, sheet::eyes, 0, 3, 5, off, way::line, 1, 0, -22, 1, 0, -22, 34, 0, on },
        { 48, sheet::eyes, 3, 1, 1, off, way::line, 1, 0, -22, 1, 0, -20, 24, 0, on },
        { 72, sheet::eyes, 1, 1, 1, off, way::line, 1, 0, -20, 1, 0, -20, 4, 0, on },
        { 76, sheet::eyes, 0, 1, 1, off, way::line, 1, 0, -20, 1, 0, -20, 5, 0, on },
    };

    // it comes apart, and gathers again
    constexpr fx_cue shroud(int at, int x, int y)
    {
        return { uint8_t(at), sheet::ghost, 4, 2, 12, on, way::ring, 0, int8_t(x), int8_t(y), 0, 0, 0, 40, 18, x < 0 };
    }

    constexpr fx_cue shade[] = {
        shroud(6, 0, 0), shroud(12, -4, 8), shroud(18, 4, -6), shroud(24, -2, 4), shroud(30, 2, -2),
    };

    // --- which move has which -----------------------------------------------------------------------------

    using sfx::effect;

    constexpr fx_stage stage_ember = { ember, 48, 20, 22, 0, effect::fx_fire, 0 };
    constexpr fx_stage stage_smoulder = { smoulder, 66, 32, 28, 2, effect::fx_fire, 0 };
    constexpr fx_stage stage_blaze = { blaze, 62, 16, 38, 3, effect::fx_fire_big, 0 };
    constexpr fx_stage stage_claws = { claws, 26, 2, 14, 0, effect::fx_fire, 0 };
    constexpr fx_stage stage_lure = { lure, 90, 0, 0, 5, effect::fx_lure, 0 };
    constexpr fx_stage stage_bubbles = { bubbles, 58, 28, 26, 0, effect::fx_bubbles, 0 };
    constexpr fx_stage stage_flood = { flood, 56, 14, 36, 2, effect::fx_water_big, 0 };
    constexpr fx_stage stage_soaked = { soaked, 24, 0, 14, 0, effect::fx_water, 0 };
    constexpr fx_stage stage_shell = { shell, 58, 0, 0, 0, effect::fx_bubbles, 0 };
    constexpr fx_stage stage_haunting = { haunting, 82, 42, 26, 6, effect::fx_ghost, 0 };
    constexpr fx_stage stage_grasp = { grasp, 76, 46, 14, 6, effect::fx_ghost, 0 };
    constexpr fx_stage stage_stare = { stare, 84, 0, 0, 8, effect::fx_stare, 8 };
    constexpr fx_stage stage_shade = { shade, 72, 0, 0, 5, effect::fx_ghost, 0 };

    constexpr int strong = 85;

    [[nodiscard]] const fx_stage* stage_of(int id)
    {
        if(id < 0)
        {
            return nullptr;
        }

        const data::move_data& move = data::moves[id];
        bool physical = move.group == data::category::physical;
        bool status = move.group == data::category::status;

        switch(id)
        {

        case data::move::smolder:
            return &stage_smoulder;

        case data::move::afterimage:
            return &stage_shade;

        default:
            break;
        }

        switch(move.kind)
        {

        case data::type::fire:
            return status ? &stage_lure : physical ? &stage_claws : move.power >= strong ? &stage_blaze : &stage_ember;

        case data::type::water:
            return status ? &stage_shell : move.power >= strong ? &stage_flood : physical ? &stage_soaked :
                                                                                            &stage_bubbles;

        case data::type::ghost:
            return status ? &stage_stare : physical ? &stage_grasp : &stage_haunting;

        default:
            return nullptr;
        }
    }

    [[nodiscard]] const bn::sprite_item& item_of(sheet s)
    {
        switch(s)
        {

        case sheet::fire:
            return bn::sprite_items::fx_fire;

        case sheet::water:
            return bn::sprite_items::fx_water;

        case sheet::ghost:
            return bn::sprite_items::fx_ghost;

        case sheet::claw:
            return bn::sprite_items::fx_claw;

        case sheet::eyes:
            return bn::sprite_items::fx_eyes;

        default:
            return bn::sprite_items::fx_hand;
        }
    }
}

bool move_fx::has(int move)
{
    return stage_of(move) != nullptr;
}

move_fx::move_fx(int move, int side) :
    _stage(stage_of(move)),
    _side(side)
{
}

bool move_fx::update()
{
    if(_frame == _stage->sound_at)
    {
        sfx::play(_stage->sound);
    }

    for(auto it = _pieces.begin(); it != _pieces.end();)
    {
        if(++it->age >= it->cue->life)
        {
            it = _pieces.erase(it);
        }
        else
        {
            _place(*it);
            ++it;
        }
    }

    // each list is roughly in order; a cue that's late by its place in it starts late, which doesn't show
    while(_next < _stage->cues.size() && _stage->cues[_next].at <= _frame)
    {
        _start(_stage->cues[_next]);
        ++_next;
    }

    return ++_frame < _stage->length || ! _pieces.empty();
}

int move_fx::shake() const
{
    int into = _frame - _stage->shake_at;
    return into < 0 || into >= _stage->shake_length ? 0 : (into / 3) % 2 ? shake_reach : -shake_reach;
}

bn::fixed move_fx::dim() const
{
    int in = bn::min(_frame, dim_frames);
    int out = bn::clamp(int(_stage->length) - _frame, 0, dim_frames);
    return (bn::fixed(_stage->dim) / 10) * bn::min(in, out) / dim_frames;
}

void move_fx::_start(const fx_cue& cue)
{
    if(_pieces.full())
    {
        return;
    }

    // with every palette or sprite taken, the move goes on without it
    bn::optional<bn::sprite_ptr> sprite = item_of(cue.from_sheet).create_sprite_optional(0, 0, cue.cell);

    if(! sprite)
    {
        return;
    }

    sprite->set_bg_priority(sprite_priority);
    sprite->set_z_order(cue.behind ? behind_z : front_z);
    sprite->set_horizontal_flip(_side == 1);
    _pieces.push_back(piece{ &cue, *sprite, 0 });
    _place(_pieces.back());
}

void move_fx::_place(piece& p) const
{
    const fx_cue& cue = *p.cue;
    int flip = _side ? -1 : 1;
    int from = cue.from ? 1 - _side : _side;
    int to = cue.to ? 1 - _side : _side;
    bn::fixed x0 = stand_x[from] + cue.x0 * flip;
    bn::fixed y0 = stand_y[from] + cue.y0;
    bn::fixed x1 = stand_x[to] + cue.x1 * flip;
    bn::fixed y1 = stand_y[to] + cue.y1;
    bn::fixed t = bn::fixed(p.age) / cue.life;
    bn::fixed lift = 0;

    switch(cue.path)
    {

    case way::arc:
        lift = bn::degrees_lut_sin(t * 180) * cue.sway;
        break;

    case way::wave:
        lift = bn::degrees_lut_sin((t * 540) - (t * 540 >= 360 ? 360 : 0)) * cue.sway;
        break;

    case way::burst:
        t = 1 - (1 - t) * (1 - t);
        break;

    case way::gather:
        t = t * t;
        break;

    case way::ring:
    {
        bn::fixed turn = t * 540;
        turn -= turn >= 360 ? 360 : 0;
        x1 = x0 + bn::degrees_lut_cos(turn) * cue.sway * flip;
        lift = bn::degrees_lut_sin(turn) * cue.sway * bn::fixed(0.6);
        y1 = y0;
        t = 1;
        break;
    }

    default:
        break;
    }

    p.sprite.set_position(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - lift);

    if(cue.frames > 1)
    {
        int step = p.age / cue.hold;
        step = cue.loop ? step % cue.frames : bn::min(step, cue.frames - 1);
        p.sprite.set_tiles(item_of(cue.from_sheet).tiles_item(), cue.cell + step);
    }
}

}
