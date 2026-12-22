#include "move_fx.h"

#include "bn_math.h"
#include "bn_optional.h"
#include "bn_span.h"
#include "bn_sprite_items_fx_bolt.h"
#include "bn_sprite_items_fx_bug.h"
#include "bn_sprite_items_fx_claw.h"
#include "bn_sprite_items_fx_cry.h"
#include "bn_sprite_items_fx_dark.h"
#include "bn_sprite_items_fx_earth.h"
#include "bn_sprite_items_fx_eyes.h"
#include "bn_sprite_items_fx_fire.h"
#include "bn_sprite_items_fx_ghost.h"
#include "bn_sprite_items_fx_grass.h"
#include "bn_sprite_items_fx_gust.h"
#include "bn_sprite_items_fx_hand.h"
#include "bn_sprite_items_fx_jaws.h"
#include "bn_sprite_items_fx_normal.h"
#include "bn_sprite_items_fx_poison.h"
#include "bn_sprite_items_fx_roots.h"
#include "bn_sprite_items_fx_sign.h"
#include "bn_sprite_items_fx_slab.h"
#include "bn_sprite_items_fx_slash.h"
#include "bn_sprite_items_fx_spark.h"
#include "bn_sprite_items_fx_water.h"
#include "bn_sprite_items_fx_web.h"
#include "bn_sprite_items_fx_wind.h"

#include "nk_data.h"
#include "sfx.h"

namespace nk
{

namespace
{
    constexpr int sprite_priority = 1;
    constexpr int front_z = -10;
    constexpr int behind_z = 10;
    // the scene darkens and clears again over this long
    constexpr int dim_frames = 14;
    constexpr int snore_cell = 2;
    // what has no sound of its own
    constexpr sfx::effect silent = sfx::effect(255);

    constexpr int shake_reach = 2;
    constexpr int quake_reach = 2;

    enum class sheet : uint8_t
    {
        bolt,
        bug,
        claw,
        cry,
        dark,
        earth,
        eyes,
        fire,
        ghost,
        grass,
        gust,
        hand,
        jaws,
        normal,
        poison,
        roots,
        sign,
        slab,
        slash,
        spark,
        water,
        web,
        wind
    };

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
    // the ground shakes with the target
    bool quakes = false;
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

    // --- for the rest: pieces put together the same few ways ------------------------------------------------

    // from the user to the target, landing at a height
    constexpr fx_cue send(int at, sheet s, int cell, int frames, int hold, way path, int y, int life, int sway)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), uint8_t(hold), on, path, 0, 20, -4, 1, 0, int8_t(y),
                 uint8_t(life), int8_t(sway), off };
    }

    // on the target, where it's put
    constexpr fx_cue place(int at, sheet s, int cell, int frames, int hold, int x, int y, int life, bool behind = false)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), uint8_t(hold), off, way::line, 1, int8_t(x), int8_t(y),
                 1, int8_t(x), int8_t(y), uint8_t(life), 0, behind };
    }

    // out from the middle of the target
    constexpr fx_cue scatter(int at, sheet s, int cell, int x, int y, int life = 18)
    {
        return { uint8_t(at), s, uint8_t(cell), 1, 1, off, way::burst, 1, 0, 4, 1, int8_t(x), int8_t(y), uint8_t(life), 0,
                 off };
    }

    // thrown up from the ground under the target, and down again
    constexpr fx_cue toss(int at, sheet s, int cell, int x, int life = 24)
    {
        return { uint8_t(at), s, uint8_t(cell), 1, 1, off, way::arc, 1, int8_t(x / 3), 20, 1, int8_t(x), 22,
                 uint8_t(life), 26, off };
    }

    // down on the target from above, turning over
    constexpr fx_cue rain(int at, sheet s, int cell, int frames, int x, int y, int life)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), 6, on, way::gather, 1, int8_t(x), -46, 1, int8_t(x - 4),
                 int8_t(y), uint8_t(life), 0, off };
    }

    // drifting down, side to side
    constexpr fx_cue flutter(int at, sheet s, int cell, int frames, int hold, int x, int life)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), uint8_t(hold), on, way::line, 1, int8_t(x + 8), -40, 1,
                 int8_t(x - 6), 22, uint8_t(life), 0, off };
    }

    // puffing up off the target
    constexpr fx_cue waft(int at, sheet s, int cell, int x, int y, int life = 20)
    {
        return { uint8_t(at), s, uint8_t(cell), 2, uint8_t(life / 2), off, way::line, 1, int8_t(x), int8_t(y), 1,
                 int8_t(x + 3), int8_t(y - 12), uint8_t(life), 0, off };
    }

    // up past the user (or whoever it's happened to)
    constexpr fx_cue lift(int at, sheet s, int cell, int frames, int hold, int x, int life, int sway = 0)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), uint8_t(hold), on, way::wave, 0, int8_t(x), 20, 0,
                 int8_t(x), -24, uint8_t(life), int8_t(sway), off };
    }

    // round the user or the target
    constexpr fx_cue orbit(int at, sheet s, int cell, int frames, int hold, int who, int y, int life, int sway,
                           bool behind = false)
    {
        return { uint8_t(at), s, uint8_t(cell), uint8_t(frames), uint8_t(hold), on, way::ring, uint8_t(who), 0,
                 int8_t(y), uint8_t(who), 0, 0, uint8_t(life), int8_t(sway), behind };
    }

    // a sound going out: its front widens as it goes
    constexpr fx_cue ring(int at)
    {
        return { uint8_t(at), sheet::cry, 0, 3, 8, off, way::line, 0, 24, -6, 1, 0, 0, 26, 0, off };
    }

    // --- normal -------------------------------------------------------------------------------------------

    constexpr fx_cue blow[] = {
        place(0, sheet::normal, 0, 1, 1, 2, 0, 7), place(5, sheet::normal, 1, 1, 1, -12, 10, 6),
        waft(6, sheet::normal, 3, 10, 14, 16), waft(8, sheet::normal, 3, -10, 16, 16),
    };

    constexpr fx_cue blows[] = {
        place(0, sheet::normal, 0, 1, 1, -12, -8, 7), place(7, sheet::normal, 0, 1, 1, 12, 4, 7),
        waft(8, sheet::normal, 3, -14, 14, 16), place(14, sheet::normal, 0, 1, 1, -4, 12, 8),
        waft(15, sheet::normal, 3, 14, 16, 18), place(18, sheet::normal, 1, 1, 1, 10, -12, 6),
        waft(20, sheet::normal, 3, 0, 18, 18),
    };

    constexpr fx_cue voice[] = { ring(0), ring(8), ring(16), ring(24) };

    constexpr fx_cue glint[] = {
        { 2, sheet::normal, 5, 1, 1, off, way::line, 0, 14, -14, 0, 14, -14, 10, 0, off },
        { 5, sheet::normal, 5, 1, 1, off, way::line, 0, 2, -14, 0, 2, -14, 10, 0, off },
        place(18, sheet::normal, 1, 1, 1, 0, -4, 6),
    };

    // drawing itself in
    constexpr fx_cue draw_in(int at, int x, int y)
    {
        return { uint8_t(at), sheet::normal, 3, 1, 1, off, way::gather, 0, int8_t(x), int8_t(y), 0, 0, 4, 18, 0, off };
    }

    constexpr fx_cue curl[] = {
        draw_in(0, -30, -14), draw_in(3, 28, -10), draw_in(6, -24, 18), draw_in(9, 26, 16), draw_in(12, 0, -30),
    };

    constexpr fx_cue snooze(int at, int x)
    {
        return { uint8_t(at), sheet::normal, snore_cell, 1, 1, off, way::wave, 0, 8, -10, 0, int8_t(x), -36, 34, 3, off };
    }

    constexpr fx_cue snoring[] = { snooze(0, 22), snooze(12, 28), snooze(24, 18) };

    // --- grass --------------------------------------------------------------------------------------------

    constexpr fx_cue leaves[] = {
        send(0, sheet::grass, 0, 3, 3, way::wave, -10, 22, 8), send(3, sheet::grass, 2, 1, 3, way::wave, 8, 22, -9),
        send(6, sheet::grass, 0, 3, 4, way::wave, 0, 22, 12), send(9, sheet::grass, 1, 2, 3, way::wave, 12, 22, -6),
        send(12, sheet::grass, 0, 3, 3, way::wave, -6, 22, 10), send(15, sheet::grass, 0, 3, 4, way::wave, 6, 22, -11),
        scatter(23, sheet::grass, 0, -22, -14), scatter(26, sheet::grass, 2, 22, -10),
        scatter(29, sheet::grass, 1, -16, 18), scatter(33, sheet::grass, 0, 18, 16), scatter(36, sheet::grass, 2, 2, -24),
    };

    // pale petals coming down like snow, a great many of them
    constexpr fx_cue petal(int at, int x)
    {
        return flutter(at, sheet::grass, 4, 2, 8, x, 40);
    }

    constexpr fx_cue bloom[] = {
        petal(0, -20), petal(3, 14), petal(6, -4), petal(9, 24), petal(12, -28), petal(15, 6), petal(18, -14),
        petal(21, 20), petal(24, -2), petal(27, -22), petal(30, 12), petal(33, 0), scatter(44, sheet::grass, 4, -24, -8),
        scatter(44, sheet::grass, 5, 24, -8), scatter(46, sheet::grass, 4, -12, 20), scatter(46, sheet::grass, 4, 14, 20),
        scatter(48, sheet::grass, 5, 0, -26),
    };

    constexpr fx_cue snare[] = {
        place(0, sheet::roots, 0, 3, 5, -14, 10, 44), place(5, sheet::roots, 0, 3, 5, 16, 10, 40, on),
        place(9, sheet::roots, 0, 3, 4, 2, 14, 34), toss(0, sheet::earth, 1, -20), toss(3, sheet::earth, 1, 18),
        toss(7, sheet::earth, 1, 6),
    };

    constexpr fx_cue lash[] = {
        place(0, sheet::slash, 0, 3, 4, 0, 0, 14), scatter(4, sheet::grass, 0, -24, -10),
        scatter(5, sheet::grass, 2, 22, -14), scatter(6, sheet::grass, 1, -12, 18), scatter(7, sheet::grass, 0, 18, 14),
    };

    // what it takes comes back to it
    constexpr fx_cue drawn(int at, int x, int y)
    {
        return { uint8_t(at), sheet::grass, 6, 1, 1, off, way::arc, 1, int8_t(x), int8_t(y), 0, 6, -4, 26, 14, off };
    }

    constexpr fx_cue leech[] = {
        place(0, sheet::roots, 0, 2, 6, 0, 12, 52), drawn(14, -8, 0), drawn(20, 10, 6), drawn(26, 0, -10),
        drawn(32, -12, 8), drawn(38, 6, -4),
    };

    constexpr fx_cue spores[] = {
        flutter(0, sheet::grass, 3, 1, 1, -16, 46), flutter(4, sheet::grass, 3, 1, 1, 10, 50),
        flutter(8, sheet::grass, 3, 1, 1, -2, 44), flutter(12, sheet::grass, 3, 1, 1, 22, 48),
        flutter(16, sheet::grass, 3, 1, 1, -24, 46), flutter(20, sheet::grass, 3, 1, 1, 4, 50),
        flutter(24, sheet::grass, 3, 1, 1, 16, 44), flutter(28, sheet::grass, 3, 1, 1, -10, 46),
    };

    constexpr fx_cue fairies[] = {
        place(0, sheet::grass, 7, 1, 1, -28, 18, 62), place(5, sheet::grass, 7, 1, 1, -16, 26, 57),
        place(10, sheet::grass, 7, 1, 1, 2, 28, 52), place(15, sheet::grass, 7, 1, 1, 20, 24, 47),
        place(20, sheet::grass, 7, 1, 1, 28, 16, 42), place(25, sheet::grass, 7, 1, 1, 12, 10, 37, on),
        place(30, sheet::grass, 7, 1, 1, -12, 10, 32, on), orbit(34, sheet::grass, 3, 1, 1, 1, 0, 28, 24),
        orbit(38, sheet::grass, 3, 1, 1, 1, -8, 26, 16, on), orbit(42, sheet::grass, 3, 1, 1, 1, 4, 24, 28),
    };

    // --- ground -------------------------------------------------------------------------------------------

    constexpr fx_cue dug[] = {
        place(0, sheet::slash, 0, 3, 4, 0, 0, 14), toss(2, sheet::earth, 0, -26), toss(4, sheet::earth, 1, 22),
        toss(6, sheet::earth, 1, -10), waft(4, sheet::earth, 7, -12, 18), waft(8, sheet::earth, 7, 12, 18),
    };

    constexpr fx_cue mud[] = {
        send(0, sheet::earth, 2, 1, 1, way::arc, -6, 20, 14), send(6, sheet::earth, 2, 1, 1, way::arc, 8, 20, 18),
        send(12, sheet::earth, 2, 1, 1, way::arc, 0, 20, 12), place(20, sheet::earth, 3, 1, 1, -8, -6, 34),
        place(26, sheet::earth, 3, 1, 1, 10, 8, 28), place(32, sheet::earth, 3, 1, 1, 0, 0, 22),
        toss(20, sheet::earth, 1, -18, 20), toss(26, sheet::earth, 1, 20, 20),
    };

    constexpr fx_cue tremor[] = {
        toss(2, sheet::earth, 0, -26), toss(5, sheet::earth, 1, 14), toss(9, sheet::earth, 0, 28),
        waft(6, sheet::earth, 7, -20, 20), toss(14, sheet::earth, 1, -12), toss(18, sheet::earth, 0, 8),
        waft(16, sheet::earth, 7, 18, 20), toss(24, sheet::earth, 0, -30), toss(28, sheet::earth, 1, 22),
        waft(26, sheet::earth, 7, -4, 20), toss(33, sheet::earth, 0, 2), waft(36, sheet::earth, 7, 12, 20),
    };

    constexpr fx_cue burying[] = {
        rain(0, sheet::earth, 0, 1, -8, 14, 14), rain(5, sheet::earth, 1, 1, 12, 16, 14),
        rain(9, sheet::earth, 0, 1, 4, 10, 14), rain(13, sheet::earth, 0, 1, -18, 18, 14),
        rain(17, sheet::earth, 1, 1, 18, 14, 14), rain(21, sheet::earth, 0, 1, -2, 16, 14),
        waft(16, sheet::earth, 7, -10, 18), waft(22, sheet::earth, 7, 12, 18), waft(30, sheet::earth, 7, 0, 18),
        drawn(34, -8, 6), drawn(40, 8, 0),
    };

    // --- rock ---------------------------------------------------------------------------------------------

    constexpr fx_cue pebbles[] = {
        send(0, sheet::earth, 6, 1, 1, way::arc, -8, 16, 16), send(6, sheet::earth, 5, 1, 1, way::arc, 6, 16, 20),
        send(12, sheet::earth, 6, 1, 1, way::arc, 0, 16, 12), scatter(16, sheet::earth, 6, -18, 20),
        scatter(22, sheet::earth, 6, 20, 18), waft(22, sheet::earth, 7, 4, 6), scatter(28, sheet::earth, 6, -10, 22),
    };

    constexpr fx_cue rockfall[] = {
        rain(0, sheet::earth, 4, 2, -14, 12, 13), rain(5, sheet::earth, 5, 1, 12, 16, 13),
        rain(9, sheet::earth, 4, 2, 0, 6, 13), waft(13, sheet::earth, 7, -14, 16), rain(14, sheet::earth, 6, 1, 22, 18, 13),
        rain(18, sheet::earth, 4, 2, -22, 16, 13), waft(18, sheet::earth, 7, 12, 18), rain(22, sheet::earth, 5, 1, 8, 12, 13),
        scatter(23, sheet::earth, 6, -28, 14), rain(27, sheet::earth, 4, 2, -4, 14, 13), waft(32, sheet::earth, 7, -20, 18),
        scatter(36, sheet::earth, 6, 28, 16), waft(40, sheet::earth, 7, 2, 16),
    };

    constexpr fx_cue grit(int at, int cell, int y, int sway)
    {
        return send(at, sheet::earth, cell, 1, 1, way::wave, y, 18, sway);
    }

    constexpr fx_cue squall[] = {
        grit(0, 6, -10, 4), grit(3, 7, 6, -5), grit(6, 6, 0, 6), grit(9, 6, 12, -4), grit(12, 7, -6, 5), grit(15, 6, 8, -6),
        grit(18, 6, -12, 4), grit(21, 7, 2, -5), grit(24, 6, 10, 6), waft(24, sheet::earth, 7, -10, 4),
        grit(27, 6, -2, -4), waft(32, sheet::earth, 7, 12, 8),
    };

    // stones stand up out of the ground all round it
    constexpr fx_cue circle_of_stones[] = {
        place(0, sheet::slab, 0, 3, 4, 14, -6, 62, on), place(6, sheet::slab, 0, 3, 4, -14, -6, 56, on),
        place(12, sheet::slab, 0, 3, 4, -30, 6, 50, on), place(18, sheet::slab, 0, 3, 4, 30, 6, 44, on),
        place(24, sheet::slab, 0, 3, 4, -18, 16, 38), place(30, sheet::slab, 0, 3, 4, 18, 16, 32),
        toss(24, sheet::earth, 1, -26), toss(30, sheet::earth, 1, 26), waft(36, sheet::earth, 7, 0, 20),
    };

    constexpr fx_cue deep[] = {
        orbit(0, sheet::earth, 9, 1, 1, 0, -4, 34, 22), orbit(10, sheet::earth, 9, 1, 1, 0, -4, 30, 14, on),
        send(36, sheet::earth, 9, 1, 1, way::gather, 0, 24, 0), send(42, sheet::earth, 9, 1, 1, way::gather, -10, 24, 0),
        send(48, sheet::earth, 9, 1, 1, way::gather, 10, 24, 0), waft(60, sheet::earth, 7, -10, 6),
        waft(66, sheet::earth, 7, 10, 2), scatter(60, sheet::earth, 6, -24, 12), scatter(66, sheet::earth, 6, 24, 12),
    };

    constexpr fx_cue still[] = {
        { 0, sheet::slab, 0, 3, 5, off, way::line, 0, 0, 0, 0, 0, 0, 54, 0, on },
        { 8, sheet::slab, 0, 3, 5, off, way::line, 0, -26, 10, 0, -26, 10, 46, 0, on },
        { 14, sheet::slab, 0, 3, 5, off, way::line, 0, 26, 10, 0, 26, 10, 40, 0, on },
    };

    // --- poison -------------------------------------------------------------------------------------------

    constexpr fx_cue bile[] = {
        send(0, sheet::poison, 0, 1, 1, way::arc, -6, 20, 16), send(5, sheet::poison, 1, 1, 1, way::arc, 8, 20, 20),
        send(10, sheet::poison, 0, 1, 1, way::arc, 2, 20, 14), scatter(20, sheet::poison, 1, -20, 16),
        place(22, sheet::poison, 2, 2, 8, -8, 4, 14), scatter(25, sheet::poison, 1, 20, 18),
        place(28, sheet::poison, 2, 2, 8, 10, -4, 14), scatter(30, sheet::poison, 1, 4, 22),
        place(34, sheet::poison, 2, 2, 8, 0, 10, 14),
    };

    constexpr fx_cue fume(int at, int y, int sway)
    {
        return send(at, sheet::poison, 4, 2, 10, way::wave, y, 34, sway);
    }

    constexpr fx_cue reek[] = {
        fume(0, -8, 6), fume(6, 8, -7), fume(12, 0, 9), fume(18, 12, -5), fume(24, -4, 7),
        waft(34, sheet::poison, 4, -14, 10, 24), waft(40, sheet::poison, 4, 12, 4, 24), waft(46, sheet::poison, 4, 0, 14, 24),
    };

    // it comes up out of the ground all round them
    constexpr fx_cue miasmal[] = {
        waft(0, sheet::poison, 4, -22, 22, 30), waft(5, sheet::poison, 4, 18, 20, 30), waft(10, sheet::poison, 4, -4, 24, 30),
        waft(15, sheet::poison, 4, -16, 8, 30), waft(20, sheet::poison, 4, 22, 6, 30), waft(25, sheet::poison, 4, 4, 10, 30),
        waft(30, sheet::poison, 4, -10, -6, 30), waft(35, sheet::poison, 4, 12, -8, 30),
        place(18, sheet::poison, 2, 2, 9, -8, 16, 16), place(28, sheet::poison, 2, 2, 9, 12, 14, 16),
        place(38, sheet::poison, 2, 2, 9, 0, 4, 16),
    };

    constexpr fx_cue fangs[] = {
        place(0, sheet::jaws, 0, 1, 1, 0, 0, 10), place(10, sheet::jaws, 1, 2, 2, 0, 0, 14),
        scatter(13, sheet::poison, 1, -22, 14), scatter(14, sheet::poison, 0, 20, 16), scatter(16, sheet::poison, 1, 2, 24),
        place(20, sheet::poison, 2, 2, 7, -10, 4, 12), place(24, sheet::poison, 2, 2, 7, 10, 8, 12),
    };

    // --- dark ---------------------------------------------------------------------------------------------

    constexpr fx_cue bite[] = {
        place(4, sheet::jaws, 0, 1, 1, 0, 0, 14), place(18, sheet::jaws, 1, 2, 2, 0, 0, 16),
        waft(21, sheet::dark, 3, -20, 6), waft(23, sheet::dark, 3, 18, 8),
    };

    constexpr fx_cue snatch[] = {
        place(0, sheet::slash, 0, 3, 4, 0, 0, 14), waft(4, sheet::dark, 3, -12, 6), waft(7, sheet::dark, 3, 12, 0),
    };

    constexpr fx_cue omen[] = {
        flutter(4, sheet::dark, 0, 3, 7, -18, 50), flutter(10, sheet::dark, 1, 2, 8, 12, 54),
        flutter(16, sheet::dark, 0, 3, 7, 0, 50), flutter(22, sheet::dark, 0, 3, 8, 24, 48),
        flutter(28, sheet::dark, 1, 2, 7, -26, 48), flutter(34, sheet::dark, 0, 3, 7, 6, 46),
        flutter(38, sheet::dark, 0, 3, 8, -10, 44),
    };

    constexpr fx_cue wail[] = {
        orbit(0, sheet::dark, 3, 2, 8, 0, 0, 40, 18), ring(8), ring(15), ring(22), ring(29), ring(36),
        waft(40, sheet::dark, 3, -14, 6), waft(46, sheet::dark, 3, 12, 0), waft(52, sheet::dark, 3, 0, 10),
    };

    // eyes in the dark, behind the one that's waiting
    constexpr fx_cue gloom(int at, int x)
    {
        return { uint8_t(at), sheet::dark, 3, 2, 14, off, way::line, 0, int8_t(x), 14, 0, int8_t(x), -22, 40, 0, on };
    }

    constexpr fx_cue lurk[] = {
        gloom(0, -20), gloom(4, 18), gloom(8, -30), gloom(12, 28), gloom(16, 0),
        { 18, sheet::eyes, 0, 2, 6, off, way::line, 0, 0, -26, 0, 0, -26, 38, 0, on },
        gloom(20, -24), gloom(24, 24), { 56, sheet::eyes, 0, 1, 1, off, way::line, 0, 0, -26, 0, 0, -26, 5, 0, on },
    };

    // --- bug ----------------------------------------------------------------------------------------------

    constexpr fx_cue moths[] = {
        send(0, sheet::bug, 0, 2, 4, way::wave, -12, 36, 10), send(8, sheet::bug, 0, 2, 3, way::wave, 6, 36, -12),
        send(16, sheet::bug, 0, 2, 4, way::wave, -2, 36, 14), flutter(26, sheet::bug, 4, 1, 1, -10, 30),
        flutter(30, sheet::bug, 4, 1, 1, 12, 30), flutter(34, sheet::bug, 4, 1, 1, 0, 28),
        flutter(38, sheet::bug, 4, 1, 1, -18, 28), flutter(42, sheet::bug, 4, 1, 1, 18, 26),
        flutter(46, sheet::bug, 4, 1, 1, 6, 24),
    };

    constexpr fx_cue gnat(int at, int y, int sway)
    {
        return send(at, sheet::bug, 2, 2, 2, way::wave, y, 24, sway);
    }

    constexpr fx_cue cloud[] = {
        gnat(0, -10, 8), gnat(2, 6, -9), gnat(4, 0, 12), gnat(6, 12, -6), gnat(8, -4, 10), gnat(10, 8, -12), gnat(12, -12, 7),
        gnat(14, 2, -8), orbit(24, sheet::bug, 2, 2, 2, 1, -8, 30, 24), orbit(26, sheet::bug, 2, 2, 2, 1, 6, 28, 18),
        orbit(28, sheet::bug, 3, 1, 2, 1, 0, 30, 28), orbit(31, sheet::bug, 2, 2, 2, 1, 10, 28, 22),
        orbit(34, sheet::bug, 2, 2, 2, 1, -14, 26, 16), orbit(37, sheet::bug, 2, 2, 2, 1, 2, 26, 26),
        orbit(40, sheet::bug, 2, 2, 2, 1, -4, 24, 14), orbit(43, sheet::bug, 2, 2, 2, 1, 8, 22, 20),
    };

    constexpr fx_cue nipped[] = {
        place(0, sheet::slash, 0, 3, 3, 0, 0, 11), scatter(4, sheet::bug, 4, -16, 12), scatter(5, sheet::bug, 4, 16, 10),
    };

    // three knocks in the wall, with a wait between them
    constexpr fx_cue knocks[] = {
        place(10, sheet::normal, 0, 1, 1, -8, -6, 7), place(30, sheet::normal, 0, 1, 1, 8, 0, 7),
        place(50, sheet::normal, 0, 1, 1, 0, 6, 8), waft(52, sheet::normal, 3, -12, 14, 18), waft(54, sheet::normal, 3, 12, 14, 18),
    };

    constexpr fx_cue silk[] = {
        send(0, sheet::bug, 4, 1, 1, way::line, -8, 16, 0), send(4, sheet::bug, 4, 1, 1, way::line, 6, 16, 0),
        send(8, sheet::bug, 4, 1, 1, way::line, 0, 16, 0), send(12, sheet::bug, 4, 1, 1, way::line, -4, 16, 0),
        place(16, sheet::web, 0, 3, 6, -8, -6, 40), place(24, sheet::web, 0, 3, 6, 10, 8, 32),
    };

    constexpr fx_cue hushing[] = {
        flutter(0, sheet::bug, 0, 2, 6, -10, 56), flutter(10, sheet::bug, 0, 2, 7, 14, 54),
        flutter(20, sheet::bug, 0, 2, 6, 2, 50),
    };

    // --- flying -------------------------------------------------------------------------------------------

    constexpr fx_cue blast(int at, int y, int sway)
    {
        return { uint8_t(at), sheet::gust, 0, 3, 9, off, way::wave, 0, 18, -4, 1, 14, int8_t(y), 27, int8_t(sway), off };
    }

    constexpr fx_cue winds[] = {
        blast(0, -14, 4), blast(5, 8, -5), blast(10, -2, 6), send(8, sheet::wind, 0, 3, 5, way::wave, 6, 30, 9),
        blast(15, 14, -4), send(16, sheet::wind, 0, 3, 4, way::wave, -10, 30, -10), blast(20, -8, 5),
    };

    constexpr fx_cue gales[] = {
        blast(0, -16, 4), blast(3, 10, -5), blast(6, 0, 6), blast(9, 16, -4), send(6, sheet::wind, 0, 3, 3, way::wave, 6, 24, 9),
        blast(12, -8, 5), blast(15, 6, -6), send(12, sheet::wind, 1, 2, 3, way::wave, -10, 24, -10), blast(18, -14, 5),
        blast(21, 12, -4), blast(24, 2, 6), send(22, sheet::wind, 0, 3, 3, way::wave, 2, 24, 12), blast(27, -6, -5),
        scatter(30, sheet::wind, 0, 24, -18), scatter(36, sheet::wind, 2, 26, 10),
    };

    constexpr fx_cue dive[] = {
        rain(0, sheet::gust, 1, 1, -10, -4, 8), rain(3, sheet::gust, 1, 1, 10, 0, 8), place(9, sheet::normal, 0, 1, 1, 0, 0, 8),
        scatter(10, sheet::wind, 0, -26, -12, 24), scatter(10, sheet::wind, 2, 26, -10, 24),
        scatter(12, sheet::wind, 1, -16, 18, 24), scatter(12, sheet::wind, 0, 18, 16, 24), waft(14, sheet::normal, 3, 0, 18),
    };

    constexpr fx_cue dusk[] = {
        ring(0), ring(12), flutter(8, sheet::wind, 0, 3, 7, -14, 44), ring(24), flutter(18, sheet::wind, 1, 2, 8, 12, 46),
        ring(36), flutter(28, sheet::wind, 0, 3, 7, 0, 42), flutter(36, sheet::wind, 0, 3, 8, 22, 40),
    };

    // --- electric -----------------------------------------------------------------------------------------

    // jumping about on the target
    constexpr fx_cue jump(int at, int cell, int x, int y)
    {
        return place(at, sheet::spark, cell, 1, 1, x, y, 6);
    }

    constexpr fx_cue sparks[] = {
        send(0, sheet::spark, 0, 3, 2, way::wave, -4, 16, 9), send(6, sheet::spark, 0, 3, 2, way::wave, 6, 16, -9),
        jump(16, 0, -14, -8), jump(19, 1, 12, 4), jump(22, 2, -2, 14), jump(25, 0, 16, -12), jump(28, 1, -18, 8),
        jump(31, 2, 4, -4), jump(34, 0, -8, 12), scatter(20, sheet::spark, 3, -24, 14), scatter(26, sheet::spark, 3, 24, 12),
    };

    constexpr fx_cue strike(int at, int cell, int x)
    {
        return place(at, sheet::bolt, cell, 1, 1, x, -28, 5);
    }

    constexpr fx_cue struck(int at, int cell, int x)
    {
        return place(at, sheet::bolt, cell, 1, 1, x, 2, 5);
    }

    constexpr fx_cue wire[] = {
        strike(10, 0, -8), struck(11, 1, -8), jump(14, 0, -10, 16), strike(20, 2, 12), struck(21, 0, 12), jump(24, 1, 12, 18),
        strike(30, 1, 0), struck(31, 2, 0), jump(34, 2, 0, 16), strike(36, 0, 0), struck(37, 1, 0), jump(38, 0, -16, 6),
        jump(41, 1, 16, 2), scatter(38, sheet::spark, 3, -26, 10), scatter(38, sheet::spark, 3, 26, 10), jump(45, 2, -4, -10),
        jump(48, 0, 8, 12),
    };

    constexpr fx_cue jolted[] = {
        place(0, sheet::normal, 1, 1, 1, 0, 0, 6), jump(2, 0, -12, -8), jump(5, 1, 12, 2), jump(8, 2, -4, 14),
        jump(11, 0, 14, -10), scatter(3, sheet::spark, 3, -24, 10), scatter(4, sheet::spark, 3, 22, 14),
    };

    constexpr fx_cue charged_dust[] = {
        flutter(0, sheet::spark, 3, 1, 1, -14, 42), flutter(5, sheet::spark, 3, 1, 1, 12, 44),
        flutter(10, sheet::spark, 3, 1, 1, 0, 42), jump(20, 0, -12, 2), flutter(15, sheet::spark, 3, 1, 1, 22, 40),
        jump(28, 1, 10, 10), flutter(20, sheet::spark, 3, 1, 1, -22, 40), jump(36, 2, -4, -8), jump(44, 0, 14, 0),
    };

    // finding the station
    constexpr fx_cue tuning[] = {
        orbit(0, sheet::spark, 0, 3, 3, 0, -4, 44, 22), orbit(8, sheet::spark, 0, 3, 3, 0, -4, 40, 14, on),
        ring(10), ring(24), ring(38),
    };

    // a lamp, on and off and on: a long one, two short
    constexpr fx_cue shine(int at, int life)
    {
        return { uint8_t(at), sheet::spark, 4, 1, 1, off, way::line, 0, 16, -14, 0, 16, -14, uint8_t(life), 0, off };
    }

    constexpr fx_cue signalling[] = {
        shine(4, 16), place(8, sheet::spark, 4, 1, 1, 0, -2, 12), shine(26, 6), place(28, sheet::spark, 4, 1, 1, -8, 6, 6),
        shine(38, 6), place(40, sheet::spark, 4, 1, 1, 8, -8, 6), scatter(44, sheet::spark, 3, -24, 8),
        scatter(44, sheet::spark, 3, 24, 8), scatter(46, sheet::spark, 3, 0, -26),
    };

    // --- what happens to somebody ---------------------------------------------------------------------------

    constexpr fx_cue lick_self(int at, int x, int y)
    {
        return { uint8_t(at), sheet::fire, 3, 2, 5, on, way::line, 0, int8_t(x), int8_t(y), 0, int8_t(x), int8_t(y - 14),
                 18, 0, off };
    }

    constexpr fx_cue burning[] = { lick_self(0, -14, 14), lick_self(5, 12, 10), lick_self(10, -2, 16), lick_self(15, 18, 18) };

    constexpr fx_cue sick[] = {
        lift(0, sheet::poison, 2, 1, 1, -14, 26, 3), lift(6, sheet::poison, 1, 1, 1, 12, 26, -3),
        lift(12, sheet::poison, 2, 1, 1, 0, 26, 4), lift(18, sheet::poison, 1, 1, 1, -20, 24, -3),
    };

    constexpr fx_cue twitch(int at, int cell, int x, int y)
    {
        return { uint8_t(at), sheet::spark, uint8_t(cell), 1, 1, off, way::line, 0, int8_t(x), int8_t(y), 0, int8_t(x),
                 int8_t(y), 6, 0, off };
    }

    constexpr fx_cue numb[] = { twitch(0, 0, -16, 0), twitch(6, 1, 14, 10), twitch(12, 2, -6, -14), twitch(18, 0, 16, -8) };

    constexpr fx_cue dazed[] = {
        orbit(0, sheet::sign, 4, 1, 1, 0, -26, 40, 20), orbit(9, sheet::sign, 4, 1, 1, 0, -26, 40, 20),
        orbit(18, sheet::sign, 4, 1, 1, 0, -26, 38, 20),
    };

    constexpr fx_cue rising[] = {
        lift(0, sheet::sign, 0, 1, 1, -18, 22), lift(4, sheet::sign, 0, 1, 1, 16, 22), lift(8, sheet::sign, 0, 1, 1, -2, 22),
        lift(12, sheet::sign, 0, 1, 1, 24, 20), lift(16, sheet::sign, 0, 1, 1, -26, 20),
    };

    constexpr fx_cue sinking(int at, int x)
    {
        return { uint8_t(at), sheet::sign, 1, 1, 1, off, way::line, 0, int8_t(x), -24, 0, int8_t(x), 20, 22, 0, off };
    }

    constexpr fx_cue falling[] = { sinking(0, -18), sinking(4, 16), sinking(8, -2), sinking(12, 24), sinking(16, -26) };

    constexpr fx_cue mending[] = {
        lift(0, sheet::sign, 2, 1, 1, -14, 28, 3), lift(5, sheet::sign, 3, 1, 1, 10, 26, -3), lift(10, sheet::sign, 2, 1, 1, 20, 28, 3),
        lift(15, sheet::sign, 3, 1, 1, -24, 26, -3), lift(20, sheet::sign, 2, 1, 1, 0, 26, 3), lift(24, sheet::sign, 3, 1, 1, 14, 24, 3),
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

    constexpr fx_stage stage_blow = { blow, 20, 0, 12, 0, silent, 0 };
    constexpr fx_stage stage_blows = { blows, 34, 0, 26, 0, effect::fx_blows, 0 };
    constexpr fx_stage stage_voice = { voice, 50, 24, 26, 0, effect::fx_voice, 0 };
    constexpr fx_stage stage_toll = { voice, 50, 24, 26, 3, effect::fx_toll, 0 };
    constexpr fx_stage stage_glint = { glint, 30, 18, 9, 0, effect::fx_glint, 2 };
    constexpr fx_stage stage_curl = { curl, 32, 0, 0, 0, effect::fx_wind, 0 };
    constexpr fx_stage stage_snoring = { snoring, 58, 0, 0, 2, effect::fx_sleep, 0 };
    constexpr fx_stage stage_leaves = { leaves, 50, 22, 24, 0, effect::fx_leaves, 0 };
    constexpr fx_stage stage_bloom = { bloom, 66, 44, 18, 4, effect::fx_bloom, 0 };
    constexpr fx_stage stage_snare = { snare, 46, 6, 30, 0, effect::fx_roots, 0 };
    constexpr fx_stage stage_lash = { lash, 26, 0, 14, 0, effect::fx_slash, 0 };
    constexpr fx_stage stage_leech = { leech, 66, 10, 20, 0, effect::fx_roots, 0 };
    constexpr fx_stage stage_spores = { spores, 72, 0, 0, 0, effect::fx_spores, 0 };
    constexpr fx_stage stage_fairies = { fairies, 66, 40, 20, 4, effect::fx_bloom, 0 };
    constexpr fx_stage stage_dug = { dug, 30, 0, 14, 0, effect::fx_slash, 0 };
    constexpr fx_stage stage_mud = { mud, 54, 20, 18, 0, effect::fx_goo, 0 };
    constexpr fx_stage stage_tremor = { tremor, 58, 0, 48, 0, effect::fx_quake, 0, true };
    constexpr fx_stage stage_burying = { burying, 66, 12, 26, 2, effect::fx_quake, 0 };
    constexpr fx_stage stage_pebbles = { pebbles, 46, 16, 18, 0, effect::fx_rocks, 12 };
    constexpr fx_stage stage_rockfall = { rockfall, 58, 12, 34, 0, effect::fx_rocks, 6, true };
    constexpr fx_stage stage_squall = { squall, 52, 18, 28, 1, effect::fx_wind_big, 0 };
    constexpr fx_stage stage_stones = { circle_of_stones, 64, 4, 34, 5, effect::fx_quake, 0, true };
    constexpr fx_stage stage_deep = { deep, 84, 60, 20, 6, effect::fx_toll, 0 };
    constexpr fx_stage stage_still = { still, 56, 0, 0, 3, effect::fx_quake, 0 };
    constexpr fx_stage stage_bile = { bile, 50, 20, 20, 0, effect::fx_goo, 0 };
    constexpr fx_stage stage_reek = { reek, 70, 34, 24, 2, effect::fx_fumes, 0 };
    constexpr fx_stage stage_miasma = { miasmal, 66, 0, 0, 4, effect::fx_fumes, 0 };
    constexpr fx_stage stage_fangs = { fangs, 38, 12, 14, 0, effect::fx_bite, 8 };
    constexpr fx_stage stage_bite = { bite, 46, 20, 14, 5, effect::fx_bite, 16 };
    constexpr fx_stage stage_snatch = { snatch, 28, 0, 12, 4, effect::fx_slash, 0 };
    constexpr fx_stage stage_omen = { omen, 84, 0, 0, 7, effect::fx_stare, 4 };
    constexpr fx_stage stage_wail = { wail, 72, 32, 32, 6, effect::fx_wail, 4 };
    constexpr fx_stage stage_lurk = { lurk, 64, 0, 0, 7, effect::fx_stare, 0 };
    constexpr fx_stage stage_moths = { moths, 72, 40, 20, 2, effect::fx_moths, 0 };
    constexpr fx_stage stage_cloud = { cloud, 66, 26, 34, 0, effect::fx_swarm, 0 };
    constexpr fx_stage stage_nipped = { nipped, 22, 0, 10, 0, effect::fx_slash, 0 };
    constexpr fx_stage stage_knocks = { knocks, 72, 50, 12, 6, effect::fx_knocks, 10 };
    constexpr fx_stage stage_silk = { silk, 56, 0, 0, 0, effect::fx_silk, 0 };
    constexpr fx_stage stage_hush = { hushing, 74, 0, 0, 5, effect::fx_moths, 0 };
    constexpr fx_stage stage_winds = { winds, 46, 22, 18, 0, effect::fx_wind, 0 };
    constexpr fx_stage stage_gales = { gales, 56, 20, 30, 1, effect::fx_wind_big, 0 };
    constexpr fx_stage stage_dive = { dive, 34, 9, 14, 0, effect::fx_wind, 0 };
    constexpr fx_stage stage_dusk = { dusk, 76, 30, 24, 4, effect::fx_toll, 0 };
    constexpr fx_stage stage_sparks = { sparks, 40, 16, 22, 0, effect::fx_zap, 0 };
    constexpr fx_stage stage_wire = { wire, 56, 10, 40, 5, effect::fx_zap_big, 8 };
    constexpr fx_stage stage_jolted = { jolted, 22, 0, 14, 0, effect::fx_zap, 0 };
    constexpr fx_stage stage_charged = { charged_dust, 62, 0, 0, 0, effect::fx_zap, 16 };
    constexpr fx_stage stage_tuning = { tuning, 62, 0, 0, 3, effect::fx_tune, 0 };
    constexpr fx_stage stage_signal = { signalling, 62, 40, 14, 5, effect::fx_glint, 4 };

    constexpr fx_stage happens_burn = { burning, 30, 0, 0, 0, silent, 0 };
    constexpr fx_stage happens_poison = { sick, 38, 0, 0, 0, silent, 0 };
    constexpr fx_stage happens_paralysis = { numb, 36, 0, 0, 0, silent, 0 };
    constexpr fx_stage happens_sleep = { snoring, 50, 0, 0, 0, silent, 0 };
    constexpr fx_stage happens_confusion = { dazed, 50, 0, 0, 0, silent, 0 };
    constexpr fx_stage happens_up = { rising, 30, 0, 0, 0, effect::stat_up, 0 };
    constexpr fx_stage happens_down = { falling, 30, 0, 0, 0, effect::stat_down, 0 };
    constexpr fx_stage happens_heal = { mending, 40, 0, 0, 0, effect::heal, 0 };

    constexpr int strong = 85;

    [[nodiscard]] const fx_stage* happens(int condition)
    {
        switch(condition)
        {

        case move_fx::burn:
            return &happens_burn;

        case move_fx::poison:
            return &happens_poison;

        case move_fx::paralysis:
            return &happens_paralysis;

        case move_fx::sleep:
            return &happens_sleep;

        case move_fx::confusion:
            return &happens_confusion;

        case move_fx::stat_up:
            return &happens_up;

        case move_fx::stat_down:
            return &happens_down;

        case move_fx::heal:
            return &happens_heal;

        default:
            return nullptr;
        }
    }

    // the moves that don't look like the rest of their type
    [[nodiscard]] const fx_stage* own_stage(int id)
    {
        switch(id)
        {

        case data::move::smolder:
            return &stage_smoulder;

        case data::move::brine_fang:
        case data::move::grave_bite:
            return &stage_bite;

        case data::move::afterimage:
            return &stage_shade;

        case data::move::screech:
        case data::move::lost_cry:
            return &stage_voice;

        case data::move::bell_toll:
            return &stage_toll;

        case data::move::doze:
            return &stage_snoring;

        case data::move::glare:
        case data::move::tally:
            return &stage_glint;

        case data::move::leech_moss:
            return &stage_leech;

        case data::move::pale_bloom:
            return &stage_bloom;

        case data::move::fairy_ring:
            return &stage_fairies;

        case data::move::thorn_lash:
            return &stage_lash;

        case data::move::sod_slam:
            return &stage_dug;

        case data::move::mire_grip:
            return &stage_mud;

        case data::move::last_sod:
            return &stage_burying;

        case data::move::stone_circle:
            return &stage_stones;

        case data::move::deep_time:
            return &stage_deep;

        case data::move::bog_sting:
            return &stage_bile;

        case data::move::gall_spit:
            return &stage_bile;

        case data::move::pilfer:
            return &stage_snatch;

        case data::move::lie_in_wait:
            return &stage_lurk;

        case data::move::moth_dust:
            return &stage_moths;

        case data::move::death_knock:
            return &stage_knocks;

        case data::move::hush:
            return &stage_hush;

        case data::move::evensong:
            return &stage_dusk;

        case data::move::tune_in:
            return &stage_tuning;

        case data::move::lamp_signal:
        case data::move::lens_flare:
            return &stage_signal;

        default:
            return nullptr;
        }
    }

    [[nodiscard]] const fx_stage* stage_of(int id)
    {
        if(id < 0)
        {
            return nullptr;
        }

        if(id >= move_fx::burn)
        {
            return happens(id);
        }

        if(const fx_stage* own = own_stage(id))
        {
            return own;
        }

        const data::move_data& move = data::moves[id];
        bool physical = move.group == data::category::physical;
        bool status = move.group == data::category::status;
        bool big = move.power >= strong;

        switch(move.kind)
        {

        case data::type::normal:
            return status ? &stage_curl : move.power >= 70 ? &stage_blows : &stage_blow;

        case data::type::fire:
            return status ? &stage_lure : physical ? &stage_claws : big ? &stage_blaze : &stage_ember;

        case data::type::water:
            return status ? &stage_shell : big ? &stage_flood : physical ? &stage_soaked : &stage_bubbles;

        case data::type::grass:
            return status ? &stage_spores : physical ? &stage_snare : &stage_leaves;

        case data::type::electric:
            return status ? &stage_charged : physical ? &stage_jolted : big ? &stage_wire : &stage_sparks;

        case data::type::ground:
            return big ? &stage_tremor : physical ? &stage_dug : &stage_mud;

        case data::type::rock:
            return status ? &stage_still : physical ? (move.power >= 70 ? &stage_rockfall : &stage_pebbles) :
                                                      &stage_squall;

        case data::type::flying:
            return physical ? &stage_dive : move.power >= 70 ? &stage_gales : &stage_winds;

        case data::type::bug:
            return status ? &stage_silk : physical ? &stage_nipped : &stage_cloud;

        case data::type::poison:
            return status ? &stage_miasma : physical ? &stage_fangs : &stage_reek;

        case data::type::ghost:
            return status ? &stage_stare : physical ? &stage_grasp : &stage_haunting;

        case data::type::dark:
            return status ? &stage_omen : physical ? &stage_bite : &stage_wail;

        default:
            return nullptr;
        }
    }

    [[nodiscard]] const bn::sprite_item& item_of(sheet s)
    {
        switch(s)
        {

        case sheet::bolt:
            return bn::sprite_items::fx_bolt;

        case sheet::bug:
            return bn::sprite_items::fx_bug;

        case sheet::claw:
            return bn::sprite_items::fx_claw;

        case sheet::cry:
            return bn::sprite_items::fx_cry;

        case sheet::dark:
            return bn::sprite_items::fx_dark;

        case sheet::earth:
            return bn::sprite_items::fx_earth;

        case sheet::eyes:
            return bn::sprite_items::fx_eyes;

        case sheet::fire:
            return bn::sprite_items::fx_fire;

        case sheet::ghost:
            return bn::sprite_items::fx_ghost;

        case sheet::grass:
            return bn::sprite_items::fx_grass;

        case sheet::gust:
            return bn::sprite_items::fx_gust;

        case sheet::jaws:
            return bn::sprite_items::fx_jaws;

        case sheet::normal:
            return bn::sprite_items::fx_normal;

        case sheet::poison:
            return bn::sprite_items::fx_poison;

        case sheet::roots:
            return bn::sprite_items::fx_roots;

        case sheet::sign:
            return bn::sprite_items::fx_sign;

        case sheet::slab:
            return bn::sprite_items::fx_slab;

        case sheet::slash:
            return bn::sprite_items::fx_slash;

        case sheet::spark:
            return bn::sprite_items::fx_spark;

        case sheet::water:
            return bn::sprite_items::fx_water;

        case sheet::web:
            return bn::sprite_items::fx_web;

        case sheet::wind:
            return bn::sprite_items::fx_wind;

        default:
            return bn::sprite_items::fx_hand;
        }
    }
}

bool move_fx::has(int id)
{
    return stage_of(id) != nullptr;
}

move_fx::condition move_fx::of(data::status status)
{
    switch(status)
    {

    case data::status::burn:
        return burn;

    case data::status::poison:
        return poison;

    case data::status::paralysis:
        return paralysis;

    case data::status::confusion:
        return confusion;

    default:
        return sleep;
    }
}

move_fx::move_fx(int id, const spot& user, const spot& target, bool mirrored) :
    _stage(stage_of(id)),
    _spots{ user, target },
    _mirrored(mirrored)
{
}

bool move_fx::update()
{
    if(_frame == _stage->sound_at && _stage->sound != silent)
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

int move_fx::quake() const
{
    int into = _frame - _stage->shake_at;
    return ! _stage->quakes || into < 0 || into >= _stage->shake_length ? 0 : (into / 2) % 2 ? 0 : -quake_reach;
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
    // letters read the same way round for either
    bool letter = cue.from_sheet == sheet::normal && cue.cell == snore_cell;
    sprite->set_horizontal_flip(_mirrored && ! letter);
    _pieces.push_back(piece{ &cue, *sprite, 0 });
    _place(_pieces.back());
}

void move_fx::_place(piece& p) const
{
    const fx_cue& cue = *p.cue;
    int flip = _mirrored ? -1 : 1;
    const spot& from = _spots[cue.from];
    const spot& to = _spots[cue.to];
    bn::fixed x0 = from.x + cue.x0 * flip;
    bn::fixed y0 = from.y + cue.y0;
    bn::fixed x1 = to.x + cue.x1 * flip;
    bn::fixed y1 = to.y + cue.y1;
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
