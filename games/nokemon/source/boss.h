#ifndef NK_BOSS_H
#define NK_BOSS_H

#include "bn_optional.h"
#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_vector.h"

#include "combat.h"
#include "menu.h"
#include "monster.h"
#include "move_fx.h"
#include "move_menu.h"
#include "screens.h"
#include "sfx.h"
#include "sleeper_view.h"
#include "state.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the battle with deepcaller: the whole party lined up on the beach against it. each round everyone who
// can is told what to do, they do it in order, then it makes one big move. each of those steps is worked
// out at once, as a list of events that then play one by one.
class boss
{

public:
    boss();

    boss(const boss&) = delete;
    boss& operator=(const boss&) = delete;

    void update();

    // it has ended and faded out
    [[nodiscard]] bool done() const
    {
        return _done;
    }

    [[nodiscard]] bool won() const
    {
        return _ending == ending::won;
    }

private:
    enum class ending : uint8_t
    {
        none,
        won,
        lost
    };

    enum class phase : uint8_t
    {
        fade_in,
        events,
        action,
        moves,
        bag,
        item_target,
        // a line said while choosing, then back to the choice
        told,
        fade_out
    };

    enum class big_move : uint8_t
    {
        none,
        riptide,
        roar,
        submerge,
        red_tide,
        undertow,
        call
    };

    enum class event_kind : uint8_t
    {
        // a line of text that moves on by itself
        text,
        // one that waits for a
        wait_text,
        // a move, or what has happened to somebody (move_fx); who: the party member's index, or itself
        effect,
        // who: party members, as bits by index
        attack,
        hit,
        faint,
        // one of the sound effects (sfx::effect)
        sound,
        drag,
        release,
        // everyone's bars drain (or fill) to where they are now
        hp,
        boss_hit,
        roar,
        sink,
        surface,
        // the red glow comes up (value 1) or goes (0)
        glow,
        // red if value is 1
        wave,
        wake,
        // beaten: down into the sea for good
        defeat,
        finish
    };

    struct event
    {
        event_kind kind;
        uint8_t who;
        uint8_t value;
        bn::string<96> text;
    };

    struct plan
    {
        enum class kind : uint8_t
        {
            none,
            move,
            brace,
            item
        };

        kind what = kind::none;
        // the move slot (-1 to struggle), or the item
        int8_t index = -1;
        // who an item is for
        int8_t target = -1;
    };

    struct member
    {
        // in data::stat's order
        int8_t stages[7] = {};
        plan next;
        bool braced = false;
        // it hears the voice: it may turn on the others
        bool called = false;
        // its faint has been told
        bool out = false;
        int last_move = 0;
        // the display
        bn::optional<bn::sprite_ptr> sprite;
        int shown_hp = 0;
        // dragged out into the water, 0 to drag_frames
        int dragged = 0;
        // a lunge or a hop, in pixels
        int lift = 0;
    };

    // the model
    bn::vector<member, party_size> _members;
    int _max_hp;
    int _hp;
    // in data::stat's order
    int8_t _stages[7] = {};
    data::status _status = data::status::none;
    int _round = 0;
    // what this round's done to it so far
    int _dealt = 0;
    big_move _last = big_move::none;
    bool _under = false;
    bool _warned = false;
    int _red_tide_wait = 0;
    // who it has in the water, or -1, and for how many rounds
    int _held = -1;
    int _held_rounds = 0;
    bool _stirred = false;
    bool _awake = false;
    // whose turn it is this round: the party in order, then it, then the round's end
    int _step;
    ending _ending = ending::none;
    bool _done = false;

    // the display
    sleeper_view _view;
    ui_layer _layer;
    text_box _text;
    bn::vector<bn::sprite_ptr, 4> _wave;
    bn::vector<bn::sprite_ptr, 6> _name;
    int _shown_hp;
    bn::fixed _sunk = 0;
    int _rumble = 0;
    bn::optional<move_fx> _fx;

    bn::vector<event, 44> _events;
    int _next_event = 0;
    int _event_frame = 0;

    phase _phase = phase::fade_in;
    int _frame = 0;
    // who's being told what to do, or -1
    int _choosing = -1;
    int _last_action = 0;
    int _pending_item = -1;
    bn::optional<menu> _menu;
    bn::optional<move_menu> _moves;
    bn::optional<bag_screen> _bag;
    bn::optional<party_screen> _party;

    [[nodiscard]] monster& _monster(int index) const
    {
        return state().party[index];
    }

    [[nodiscard]] bool _standing(int index) const
    {
        return ! _monster(index).fainted();
    }

    // everyone who hasn't fainted, as bits
    [[nodiscard]] int _all_standing() const;

    // one of them at random, leaving one out, or -1
    [[nodiscard]] int _any_standing(int except = -1) const;

    // working out a step
    void _push(event_kind kind, int who = 0, int value = 0);
    void _say(const bn::string_view& text, bool wait = false);
    // a line that stays up until there's another
    void _say_over(const bn::string_view& text);
    // a line that stays up while somebody's shown burning, asleep and so on (move_fx::condition)
    void _show(int who, int condition, const bn::string_view& text);
    void _advance();
    void _act(int index);
    void _use_item(int index);
    void _use_move(int index);
    void _strike(int index, int id, const data::move_data& move);
    void _apply_effect(int index, const data::move_data& move, int damage);
    void _give_status(data::status status, bool said_on_fail);
    void _change_stage(int index, int stat, int stages, bool said_on_fail);
    void _turn_on_ally(int index);
    [[nodiscard]] bool _can_act(int index);
    void _hurt_it(int damage, sfx::effect sound = sfx::effect::hit_weak);
    void _hurt(int index, int damage);
    void _check_faints();
    [[nodiscard]] bool _check_over();
    void _move_it();
    [[nodiscard]] big_move _choose_move() const;
    // whoever it hits, as bits: each may dodge if it can be dodged
    [[nodiscard]] int _hit_all(int who, int power, data::type type, bool physical, bool dodged);
    void _let_go();
    void _end_round();

    // telling the party what to do
    void _start_round();
    void _choose_after(int index);
    void _choose_before(int index);
    [[nodiscard]] bool _can_choose(int index) const;
    void _open_action();
    void _planned(const plan& chosen);
    void _tell(const bn::string_view& text);
    void _update_action();
    void _update_bag();
    void _update_item_target();

    // the display
    void _play();
    [[nodiscard]] bool _play_event(const event& current);
    void _set_scene_visible(bool visible);
    // the middle of a party member, or of its head
    [[nodiscard]] move_fx::spot _middle(int who) const;
    void _draw_bars();
    [[nodiscard]] sleeper_view::pose _resting_pose() const;
    void _place();
};

}

#endif
