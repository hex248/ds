#ifndef NK_BATTLE_H
#define NK_BATTLE_H

#include "bn_optional.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_vector.h"

#include "front_sprite.h"
#include "menu.h"
#include "monster.h"
#include "move_fx.h"
#include "move_menu.h"
#include "screens.h"
#include "portrait.h"
#include "state.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// a battle: the player's party against a wild monster or a trainer's party. a turn is worked out all at
// once, as a list of events (lines of text, hp draining, sprites moving), which then play out one by one.
class battle
{

public:
    enum class outcome : uint8_t
    {
        // still going
        none,
        won,
        ran,
        caught,
        // the whole party fainted
        lost
    };

    // a trainer (data::trainers), or -1 for a wild monster of this species and level
    // backdrop: where it's fought (assets::backdrops)
    battle(int trainer, int species, int level, int backdrop);

    battle(const battle&) = delete;
    battle& operator=(const battle&) = delete;

    void update();

    // set once it has faded out at the end
    [[nodiscard]] outcome result() const
    {
        return _result;
    }

    // the party members who levelled up and can evolve now, as bits by party index (none if it was lost)
    [[nodiscard]] int evolving() const;

private:
    enum class phase : uint8_t
    {
        intro,
        events,
        action,
        moves,
        bag,
        item_target,
        party,
        forced_party,
        learn_ask,
        learn_pick,
        fade_out
    };

    enum class event_kind : uint8_t
    {
        // a line of text that moves on by itself
        text,
        // one that waits for a
        wait_text,
        hp,
        attack,
        // the move itself, between the two of them (move_fx), or what has happened to
        // one of them; value is the move or the condition
        effect,
        hit,
        faint,
        send_out,
        recall,
        // the trainer's next monster comes out; its index
        foe_send_out,
        foe_recall,
        // the trainer slides back in at the end, or away at the start
        portrait_in,
        portrait_out,
        exp,
        level,
        learn,
        jar_throw,
        jar_shake,
        jar_break,
        // one of the sound effects (sfx::effect)
        sound,
        // the lid stays on
        caught,
        // redraws a side's panel: its status has changed
        refresh,
        finish
    };

    struct event
    {
        event_kind kind;
        // 0 the player's side, 1 the foe's
        uint8_t side;
        int value;
        int extra;
        bn::string<96> text;
    };

    // what only lasts the battle: stat stages (in data::stat's order) and confusion
    struct fighter
    {
        int8_t stages[7] = {};
        uint8_t confusion = 0;
    };

    struct choice
    {
        enum class kind : uint8_t
        {
            move,
            item,
            swap,
            run
        };

        kind what;
        // the move slot (-1 to struggle), the item, or who to swap in
        int8_t index;
        // who an item is for
        int8_t target;
    };

    // the model
    bn::vector<monster, party_size> _foes;
    int _foe_index = 0;
    int _trainer_id;
    // a leader's one salve, and whether its monster out now has been switched in to dodge a weakness
    bool _foe_salve_used = false;
    bool _foe_switched = false;
    // the trainer's mid-battle line: said, and their portrait standing in front of their monster
    bool _mid_said = false;
    bool _aside = false;
    int _active;
    fighter _fighters[2];
    // party members who've been out against it, for the experience
    uint8_t _participants = 0;
    // party members who levelled up, who may evolve afterwards
    uint8_t _levelled = 0;
    int _run_attempts = 0;
    outcome _ending = outcome::none;
    outcome _result = outcome::none;
    // each side's faint has been told
    bool _fainted_said[2] = {};

    // the display
    int _backdrop_id;
    bn::regular_bg_ptr _backdrop;
    ui_layer _layer;
    text_box _text;
    front_sprite _foe;
    bn::optional<bn::sprite_ptr> _back;
    bn::optional<bn::sprite_ptr> _trainer;
    bn::optional<portrait> _portrait;
    bn::sprite_ptr _jar;
    bn::optional<move_fx> _fx;
    bn::vector<bn::sprite_ptr, 12> _foe_labels;
    bn::vector<bn::sprite_ptr, 16> _player_labels;
    bn::vector<bn::sprite_ptr, 4> _hp_labels;
    int _shown_active = -1;
    int _shown_hp[2] = {};
    int _shown_level = 0;
    int _shown_exp = 0;
    bool _panel_shown[2] = {};
    int _darkness = -1;

    // the turn's events
    // a strong foe's faint can take a whole weak party up many levels, each with moves to learn
    bn::vector<event, 96> _events;
    int _next_event = 0;
    bool _panel_under_choices = false;
    int _event_frame = 0;

    phase _phase = phase::intro;
    int _frame = 0;
    bn::optional<menu> _menu;
    bn::optional<move_menu> _moves;
    bn::optional<yes_no> _question;
    bn::optional<party_screen> _party;
    bn::optional<bag_screen> _bag;
    int _pending_item = -1;
    int _last_action = 0;
    int _last_move = 0;

    [[nodiscard]] monster& _side(int side);
    [[nodiscard]] bn::string<32> _name(int side, bool starts_sentence = true);

    [[nodiscard]] monster& _enemy()
    {
        return _foes[_foe_index];
    }

    [[nodiscard]] bool _against_trainer() const
    {
        return _trainer_id >= 0;
    }

    [[nodiscard]] const data::trainer_data& _trainer_data() const
    {
        return data::trainers[_trainer_id];
    }

    // the trainer's next monster that can fight, or -1
    [[nodiscard]] int _next_foe() const;

    // working out a turn
    void _push(event_kind kind, int side = 0, int value = 0, int extra = 0, const bn::string_view& text = "");
    void _say(const bn::string_view& text, bool wait = false);
    // a line that stays up while its monster's shown burning, asleep and so on (move_fx::condition)
    void _show(int side, int condition, const bn::string_view& text);
    // a line on its own, outside a turn, then back to the turn menu
    void _tell(const bn::string_view& text);
    [[nodiscard]] bool _try_run();
    void _run_turn(const choice& player);
    [[nodiscard]] choice _foe_choice();
    [[nodiscard]] int _foe_move();
    [[nodiscard]] int _move_score(int slot);
    void _foe_act(const choice& foe);
    void _send_out_foe(int index);
    [[nodiscard]] bool _goes_first(int player_move, int foe_move);
    [[nodiscard]] int _speed(int side);
    void _use_move(int side, int slot);
    [[nodiscard]] bool _can_act(int side);
    // force: 1 a strong hit, -1 a weak one, for how it sounds
    void _hurt(int side, int damage, int force = 0);
    void _apply_effect(int side, const data::move_data& move, int damage);
    bool _give_status(int target, data::status status, bool said_on_fail);
    void _change_stage(int target, int stat, int stages, bool said_on_fail);
    bool _check_faint(int side);
    void _award_exp();
    void _grow(int index, int gained, bool said);
    void _throw_jar(int item);
    void _send_out(int index, bool first);
    void _end_of_turn();

    // the phases
    void _next_phase();
    void _open_action();
    void _open_moves();
    void _update_action();
    void _update_moves();
    void _update_bag();
    void _update_item_target();
    void _update_party();
    void _update_learn();

    // the display
    void _play();
    [[nodiscard]] bool _play_event(event& current);
    void _draw_panel(int side);
    void _hide_panel(int side);
    void _draw_bars();
    void _hide_scene();
    void _show_scene();
    void _update_daylight();
    void _animate_intro();
};

}

#endif
