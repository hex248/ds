#include "battle.h"

#include "bn_bg_palette_ptr.h"
#include "bn_bg_palettes.h"
#include "bn_display.h"
#include "bn_keypad.h"
#include "bn_math.h"
#include "bn_sprite_items_jar.h"
#include "bn_sprite_items_trainer_back.h"
#include "bn_sprite_palettes.h"

#include "combat.h"
#include "daylight.h"
#include "music.h"
#include "nk_assets.h"
#include "rng.h"
#include "sfx.h"
#include "state.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    using ui_text::tone;

    // the backdrop behind everything, the monsters over it, the ui over them
    constexpr int backdrop_priority = 3;
    constexpr int sprite_priority = 1;
    constexpr int foe_z = 2;
    constexpr int jar_z = 1;

    // where they stand: the foe's front centred on its pad, the player's back low on the left
    constexpr int foe_x = 128;
    constexpr int foe_feet = 64;
    constexpr int back_x = 32;
    constexpr int back_y = 58;
    // their middles, from the screen's: where moves start and land
    constexpr move_fx::spot middles[] = { { -56, 12 }, { 56, -38 } };
    constexpr int trainer_frames = 4;
    // the foe trainer's portrait stands where their monster will, in front of its pad: it's taller than
    // the screen above the pad, so its feet are just above the message box
    constexpr int portrait_x = foe_x + (96 - portrait::width) / 2;
    constexpr int portrait_y = 102 - portrait::height;
    // the prize money stops here
    constexpr int max_money = 999999;

    // panels, in tiles
    constexpr int message_y = 15;
    constexpr int message_height = 5;
    constexpr int screen_columns = 30;

    // the turn menu's prompt fits beside the menu
    constexpr int prompt_width = 128;

    // what follows a line of text: it's over with first; or it starts straight away; or the line stays up,
    // once it's typed, until there's another
    constexpr int text_carries_on = 1;
    constexpr int text_stays = 2;

    constexpr int intro_frames = 48;
    constexpr int fade_frames = 24;
    constexpr int sleep_min = 2;
    constexpr int sleep_limit = 6;
    constexpr int deepcaller_sleep = 5;
    constexpr int confusion_min = 2;
    constexpr int confusion_limit = 6;

    constexpr bn::string_view action_names[] = { "Fight", "Bag", "Party", "Run" };

    // a monster's max hp at another level, for showing it part way through levelling up
    [[nodiscard]] int max_hp_at(const monster& m, int level)
    {
        monster copy = m;
        copy.level = uint8_t(level);
        return copy.max_hp();
    }

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }
}

namespace
{
    [[nodiscard]] bn::vector<monster, party_size> foes_of(int trainer, int species, int level)
    {
        bn::vector<monster, party_size> result;

        if(trainer < 0)
        {
            result.push_back(make_monster(species, level));

            // it never did wake up properly
            if(species == data::monster::deepcaller)
            {
                result.back().status = data::status::sleep;
                result.back().sleep_turns = deepcaller_sleep;
            }
        }
        else
        {
            for(const data::trainer_member& member : data::trainers[trainer].party)
            {
                result.push_back(make_monster(member.monster, member.level));
            }
        }

        return result;
    }
}

battle::battle(int trainer, int species, int level, int backdrop) :
    _foes(foes_of(trainer, species, level)),
    _trainer_id(trainer),
    _active(first_able()),
    _backdrop_id(backdrop),
    _backdrop(assets::backdrops[backdrop]->create_bg(0, 0)),
    _layer(0, 0),
    _text(_layer, 0, message_y, screen_columns, message_height, true),
    _foe(_foes[0].data().front, -front_sprite::size, foe_feet - _foes[0].data().front_bottom),
    _jar(bn::sprite_items::jar.create_sprite(0, 0))
{
    fade(1);
    _backdrop.set_top_left_position(0, 0);
    _backdrop.set_priority(backdrop_priority);
    _foe.set_bg_priority(sprite_priority);
    _trainer = bn::sprite_items::trainer_back.create_sprite(0, 0);
    _trainer->set_top_left_position(bn::display::width(), back_y);
    _trainer->set_bg_priority(sprite_priority);
    _jar.set_bg_priority(sprite_priority);
    _jar.set_z_order(jar_z);
    _jar.set_visible(false);
    _shown_hp[1] = _enemy().hp;
    _update_daylight();

    if(_against_trainer())
    {
        // the trainer slides in where their monster will stand, then steps aside for it
        const data::trainer_data& t = _trainer_data();
        const data::trainer_class_data& kind = data::trainer_classes[t.kind];
        _foe.set_visible(false);
        _portrait.emplace(kind.portrait);
        _portrait->set_top_left_position(-portrait::width, portrait_y);
        _portrait->set_bg_priority(sprite_priority);
        _say(sentence(kind.name, " ", t.name, " wants to battle!"), true);
        _push(event_kind::portrait_out);
        _send_out_foe(0);
    }
    else
    {
        state().seen.set(species, true);
        _push(event_kind::refresh, 1);
        _say(sentence("A wild ", _enemy().data().name, " appeared!"), true);
    }

    _send_out(_active, true);
}

int battle::_next_foe() const
{
    for(int index = 0; index < _foes.size(); ++index)
    {
        if(! _foes[index].fainted())
        {
            return index;
        }
    }

    return -1;
}

void battle::_send_out_foe(int index)
{
    _foe_index = index;
    _fighters[1] = fighter();
    _fainted_said[1] = false;
    _foe_switched = false;
    // experience goes to whoever faces this one
    _participants = uint8_t(1 << _active);
    state().seen.set(_enemy().species, true);
    _push(event_kind::text, 0, text_carries_on, 0, sentence(_trainer_data().name, " sent out ", _enemy().data().name, "!"));
    _push(event_kind::foe_send_out, 1, index, _enemy().hp);
}

int battle::evolving() const
{
    if(_result == outcome::lost)
    {
        return 0;
    }

    const game_state& s = state();
    int result = 0;

    for(int index = 0; index < s.party_count; ++index)
    {
        const monster& m = s.party[index];
        const data::monster_data& data = m.data();

        if((_levelled & (1 << index)) && ! m.fainted() && data.evolves_into >= 0 && m.level >= data.evolve_level)
        {
            result |= 1 << index;
        }
    }

    return result;
}

monster& battle::_side(int side)
{
    return side ? _enemy() : state().party[_active];
}

bn::string<32> battle::_name(int side, bool starts_sentence)
{
    bn::string<32> result;

    if(side && _against_trainer())
    {
        result.append(_trainer_data().name);
        result.append("'s ");
    }
    else if(side)
    {
        result.append(starts_sentence ? "The wild " : "the wild ");
    }

    result.append(_side(side).data().name);
    return result;
}

// --- working out a turn ----------------------------------------------------------------------------------

void battle::_push(event_kind kind, int side, int value, int extra, const bn::string_view& text)
{
    BN_ASSERT(! _events.full(), "Too many battle events");
    _events.push_back(event{ kind, uint8_t(side), value, extra, bn::string<96>(text) });
}

void battle::_say(const bn::string_view& text, bool wait)
{
    _push(wait ? event_kind::wait_text : event_kind::text, 0, 0, 0, text);
}

void battle::_show(int side, int condition, const bn::string_view& text)
{
    _push(event_kind::text, 0, text_stays, 0, text);
    _push(event_kind::effect, side, condition);
}

void battle::_tell(const bn::string_view& text)
{
    _events.clear();
    _next_event = 0;
    _event_frame = 0;
    _say(text, true);
    _phase = phase::events;
}

void battle::_run_turn(const choice& player)
{
    _events.clear();
    _next_event = 0;
    _event_frame = 0;
    _phase = phase::events;
    choice foe = _foe_choice();
    bool foe_moves = foe.what == choice::kind::move;
    int foe_slot = foe.index;

    switch(player.what)
    {

    case choice::kind::run:
        if(_try_run())
        {
            _push(event_kind::sound, 0, int(sfx::effect::away));
            _say("You got away safely.");
            _ending = outcome::ran;
            _push(event_kind::finish);
            return;
        }

        _say("You couldn't get away!");
        break;

    case choice::kind::item:
        if(data::items[player.index].kind == data::use::capture)
        {
            _throw_jar();

            if(_ending != outcome::none)
            {
                return;
            }
        }
        else
        {
            game_state& s = state();
            monster& target = s.party[player.target];
            bn::string<64> message;
            use_item(player.index, target, message);
            --s.bag[player.index];
            _say(sentence("You used the ", data::items[player.index].name, "."));
            _push(event_kind::sound, 0, int(sfx::effect::heal));

            if(player.target == _active)
            {
                _push(event_kind::hp, 0, target.hp);
                _push(event_kind::refresh, 0);
            }

            _say(message);
        }

        break;

    case choice::kind::swap:
        _say(sentence("Come back, ", _side(0).data().name, "!"));
        _push(event_kind::recall);
        _send_out(player.index, false);
        break;

    case choice::kind::move:
    {
        if(! foe_moves)
        {
            // switching and items go before any move
            _foe_act(foe);

            if(_ending == outcome::none && ! _side(0).fainted())
            {
                _use_move(0, player.index);
            }

            if(_ending == outcome::none && ! _side(0).fainted())
            {
                _end_of_turn();
            }

            return;
        }

        bool player_first = _goes_first(player.index, foe_slot);
        int order[] = { player_first ? 0 : 1, player_first ? 1 : 0 };

        for(int side : order)
        {
            if(_ending != outcome::none || _side(0).fainted())
            {
                break;
            }

            _use_move(side, side ? foe_slot : player.index);
        }

        if(_ending == outcome::none && ! _side(0).fainted())
        {
            _end_of_turn();
        }

        return;
    }

    default:
        break;
    }

    if(_ending == outcome::none)
    {
        if(foe_moves)
        {
            _use_move(1, foe_slot);
        }
        else
        {
            _foe_act(foe);
        }
    }

    if(_ending == outcome::none && ! _side(0).fainted())
    {
        _end_of_turn();
    }
}

bool battle::_try_run()
{
    ++_run_attempts;
    int player = _speed(0);
    int foe = bn::max(_speed(1), 1);

    if(player >= foe)
    {
        return true;
    }

    // gen 3's odds: better the faster you are, and with every try
    int odds = ((player * 128) / foe + 30 * _run_attempts) % 256;
    return rng().get_int(256) < odds;
}

battle::choice battle::_foe_choice()
{
    choice result{ choice::kind::move, int8_t(_foe_move()), -1 };

    if(! _against_trainer() || data::trainer_classes[_trainer_data().kind].thinking != data::ai::leader)
    {
        return result;
    }

    // a leader heals once when it's low, and pulls a monster facing a weakness for one that isn't
    const monster& foe = _enemy();

    if(! _foe_salve_used && foe.hp * 3 < foe.max_hp())
    {
        _foe_salve_used = true;
        return choice{ choice::kind::item, int8_t(data::item::salve), -1 };
    }

    const monster& player = _side(0);

    auto weak = [&player](const monster& m) {
        for(int slot = 0; slot < max_moves; ++slot)
        {
            if(player.moves[slot] >= 0)
            {
                const data::move_data& move = data::moves[player.moves[slot]];

                if(move.group != data::category::status && effectiveness(move.kind, m) > 4)
                {
                    return true;
                }
            }
        }

        return false;
    };

    if(! _foe_switched && weak(foe) && rng().get_bool())
    {
        for(int index = 0; index < _foes.size(); ++index)
        {
            if(index != _foe_index && ! _foes[index].fainted() && ! weak(_foes[index]))
            {
                return choice{ choice::kind::swap, int8_t(index), -1 };
            }
        }
    }

    return result;
}

int battle::_move_score(int slot)
{
    const monster& foe = _enemy();
    const data::move_data& move = data::moves[foe.moves[slot]];

    if(move.group == data::category::status)
    {
        return 0;
    }

    return move.power * effectiveness(move.kind, _side(0)) * (has_type(foe, move.kind) ? 3 : 2);
}

int battle::_foe_move()
{
    const monster& foe = _enemy();
    int usable[max_moves];
    int count = 0;

    for(int slot = 0; slot < max_moves; ++slot)
    {
        if(foe.moves[slot] >= 0 && foe.pp[slot])
        {
            usable[count++] = slot;
        }
    }

    if(! count)
    {
        return -1;
    }

    // wild monsters do anything
    if(! _against_trainer())
    {
        return usable[rng().get_int(count)];
    }

    // gym trainers and leaders put a status on a monster that hasn't one, now and then
    data::ai thinking = data::trainer_classes[_trainer_data().kind].thinking;

    if(thinking != data::ai::route && _side(0).status == data::status::none && rng().get_int(3) == 0)
    {
        for(int index = 0; index < count; ++index)
        {
            const data::move_data& move = data::moves[foe.moves[usable[index]]];

            if(move.group == data::category::status && move.what == data::effect::status)
            {
                return usable[index];
            }
        }
    }

    // the best damage, three times in four
    int best = usable[0];

    for(int index = 1; index < count; ++index)
    {
        if(_move_score(usable[index]) > _move_score(best))
        {
            best = usable[index];
        }
    }

    return _move_score(best) && rng().get_int(4) ? best : usable[rng().get_int(count)];
}

void battle::_foe_act(const choice& foe)
{
    if(foe.what == choice::kind::swap)
    {
        _say(sentence(_trainer_data().name, " called back ", _enemy().data().name, "!"));
        _push(event_kind::foe_recall, 1);
        _send_out_foe(foe.index);
        _foe_switched = true;
        return;
    }

    monster& m = _enemy();
    const data::item_data& item = data::items[foe.index];
    _push(event_kind::sound, 0, int(sfx::effect::heal));
    m.hp = uint16_t(bn::min(m.hp + item.amount, m.max_hp()));
    _say(sentence(_trainer_data().name, " used a ", item.name, "!"));
    _push(event_kind::hp, 1, m.hp);
}

int battle::_speed(int side)
{
    const monster& m = _side(side);
    int speed = apply_stage(m.stat(stat_id::speed), _fighters[side].stages[int(data::stat::speed)]);
    return m.status == data::status::paralysis ? speed / 4 : speed;
}

bool battle::_goes_first(int player_move, int foe_move)
{
    int player_priority = player_move >= 0 ? data::moves[_side(0).moves[player_move]].priority : 0;
    int foe_priority = foe_move >= 0 ? data::moves[_enemy().moves[foe_move]].priority : 0;

    if(player_priority != foe_priority)
    {
        return player_priority > foe_priority;
    }

    int player_speed = _speed(0);
    int foe_speed = _speed(1);
    return player_speed != foe_speed ? player_speed > foe_speed : rng().get_bool();
}

bool battle::_can_act(int side)
{
    monster& m = _side(side);
    fighter& f = _fighters[side];

    if(m.status == data::status::sleep)
    {
        if(m.sleep_turns)
        {
            --m.sleep_turns;
        }

        if(m.sleep_turns)
        {
            _show(side, move_fx::sleep, sentence(_name(side), " is fast asleep."));
            return false;
        }

        m.status = data::status::none;
        _push(event_kind::refresh, side);
        _say(sentence(_name(side), " woke up!"));
    }

    if(m.status == data::status::paralysis && rng().get_int(4) == 0)
    {
        _show(side, move_fx::paralysis, sentence(_name(side), " is paralysed! It can't move!"));
        return false;
    }

    if(f.confusion)
    {
        if(--f.confusion == 0)
        {
            _say(sentence(_name(side), " is no longer confused."));
            return true;
        }

        _show(side, move_fx::confusion, sentence(_name(side), " is confused!"));

        if(rng().get_bool())
        {
            // a typeless 40 power hit on itself
            int attack = apply_stage(m.stat(stat_id::attack), f.stages[int(data::stat::attack)]);
            int defense = apply_stage(m.stat(stat_id::defense), f.stages[int(data::stat::defense)]);
            int damage = base_damage(m.level, 40, attack, defense);
            _say("It hurt itself in its confusion!");
            _hurt(side, damage);
            _check_faint(side);
            return false;
        }
    }

    return true;
}

void battle::_use_move(int side, int slot)
{
    monster& user = _side(side);
    monster& target = _side(1 - side);

    if(user.fainted() || target.fainted() || ! _can_act(side))
    {
        return;
    }

    const data::move_data& move = slot >= 0 ? data::moves[user.moves[slot]] : struggle;

    if(slot >= 0 && user.pp[slot])
    {
        --user.pp[slot];
    }

    _push(event_kind::text, 0, text_stays, 0, sentence(_name(side), " used ", move.name, "!"));
    _push(event_kind::attack, side, move.group == data::category::status);

    if(move.accuracy)
    {
        const fighter& f = _fighters[side];
        int stage = f.stages[int(data::stat::accuracy)] - _fighters[1 - side].stages[int(data::stat::evasion)];
        int chance = hit_chance(move.accuracy, stage);

        if(rng().get_int(100) >= chance)
        {
            _say(sentence(_name(side), "'s attack missed!"));
            return;
        }
    }

    int id = slot >= 0 ? user.moves[slot] : -1;

    if(move.group == data::category::status)
    {
        if(move_fx::has(id))
        {
            _push(event_kind::effect, side, id);
        }

        _apply_effect(side, move, 0);
        return;
    }

    int effect = &move == &struggle ? 4 : effectiveness(move.kind, target);

    if(! effect)
    {
        _say(sentence("It doesn't affect ", _name(1 - side, false), "..."));
        return;
    }

    if(move_fx::has(id))
    {
        _push(event_kind::effect, side, id);
    }

    // gen 3's damage formula
    bool physical = move.group == data::category::physical;
    const fighter& uf = _fighters[side];
    const fighter& tf = _fighters[1 - side];
    int attack_stat = int(physical ? data::stat::attack : data::stat::sp_attack);
    int defense_stat = int(physical ? data::stat::defense : data::stat::sp_defense);
    bool critical = rng().get_int(move.keen ? 8 : 16) == 0;
    // a critical hit ignores the user's drops and the target's rises
    int attack_stage = critical ? bn::max(int(uf.stages[attack_stat]), 0) : uf.stages[attack_stat];
    int defense_stage = critical ? bn::min(int(tf.stages[defense_stat]), 0) : tf.stages[defense_stat];
    int attack = apply_stage(user.stat(stat_id(attack_stat + 1)), attack_stage);
    int defense = bn::max(apply_stage(target.stat(stat_id(defense_stat + 1)), defense_stage), 1);

    if(physical && user.status == data::status::burn)
    {
        attack /= 2;
    }

    int damage = base_damage(user.level, move.power, attack, defense);

    if(critical)
    {
        damage *= 2;
    }

    if(&move != &struggle && has_type(user, move.kind))
    {
        damage = (damage * 3) / 2;
    }

    damage = (damage * effect) / 4;
    damage = bn::max((damage * rng().get_int(85, 101)) / 100, 1);
    damage = bn::min(damage, int(target.hp));
    _hurt(1 - side, damage, critical || effect > 4 ? 1 : effect < 4 ? -1 : 0);

    if(critical)
    {
        _say("A critical hit!");
    }

    if(effect > 4)
    {
        _say("It's super effective!");
    }
    else if(effect < 4)
    {
        _say("It's not very effective...");
    }

    _apply_effect(side, move, damage);
    _check_faint(1 - side);
    _check_faint(side);
}

void battle::_hurt(int side, int damage, int force)
{
    monster& m = _side(side);
    m.hp = uint16_t(bn::max(int(m.hp) - damage, 0));
    _push(event_kind::hit, side, force);
    _push(event_kind::hp, side, m.hp);
}

void battle::_apply_effect(int side, const data::move_data& move, int damage)
{
    monster& user = _side(side);
    bool status_move = move.group == data::category::status;

    if(move.chance < 100 && rng().get_int(100) >= move.chance)
    {
        return;
    }

    switch(move.what)
    {

    case data::effect::status:
        if(! _side(1 - side).fainted())
        {
            _give_status(1 - side, data::status(move.arg), status_move);
        }

        break;

    case data::effect::stat:
    {
        int target = move.self ? side : 1 - side;

        if(! _side(target).fainted())
        {
            _change_stage(target, move.arg, move.stages, status_move);
        }

        break;
    }

    case data::effect::heal:
    {
        int healed = bn::min((user.max_hp() * move.share) / 100, user.max_hp() - user.hp);

        if(healed <= 0)
        {
            _say("But it failed!");
            break;
        }

        _push(event_kind::effect, side, move_fx::heal);
        user.hp = uint16_t(user.hp + healed);
        _push(event_kind::hp, side, user.hp);
        _say(sentence(_name(side), " got some of its strength back."));
        break;
    }

    case data::effect::drain:
    {
        int healed = bn::min(bn::max((damage * move.share) / 100, 1), user.max_hp() - user.hp);

        if(healed > 0)
        {
            _push(event_kind::sound, 0, int(sfx::effect::heal));
            user.hp = uint16_t(user.hp + healed);
            _push(event_kind::hp, side, user.hp);
            _say(sentence(_name(1 - side), " had its strength drained!"));
        }

        break;
    }

    case data::effect::recoil:
        _hurt(side, bn::max((damage * move.share) / 100, 1));
        _say(sentence(_name(side), " is hit by the recoil!"));
        break;

    default:
        if(status_move)
        {
            _say("But nothing happened.");
        }

        break;
    }
}

bool battle::_give_status(int target, data::status status, bool said_on_fail)
{
    monster& m = _side(target);
    fighter& f = _fighters[target];

    if(status == data::status::confusion)
    {
        if(f.confusion)
        {
            if(said_on_fail)
            {
                _say(sentence(_name(target), " is already confused!"));
            }

            return false;
        }

        f.confusion = uint8_t(rng().get_int(confusion_min, confusion_limit));
        _push(event_kind::sound, 0, int(sfx::effect::ailment));
        _push(event_kind::effect, target, move_fx::confusion);
        _say(sentence(_name(target), " became confused!"));
        return true;
    }

    bool immune = (status == data::status::burn && has_type(m, data::type::fire)) ||
                  (status == data::status::poison && has_type(m, data::type::poison));

    if(m.status != data::status::none || immune)
    {
        if(said_on_fail)
        {
            _say("But it failed!");
        }

        return false;
    }

    m.status = status;
    _push(event_kind::sound, 0, int(sfx::effect::ailment));
    _push(event_kind::refresh, target);
    _push(event_kind::effect, target, move_fx::of(status));

    switch(status)
    {

    case data::status::burn:
        _say(sentence(_name(target), " was burned!"));
        break;

    case data::status::poison:
        _say(sentence(_name(target), " was poisoned!"));
        break;

    case data::status::paralysis:
        _say(sentence(_name(target), " is paralysed! It may not be able to move!"));
        break;

    default:
        m.sleep_turns = uint8_t(rng().get_int(sleep_min, sleep_limit));
        _say(sentence(_name(target), " fell asleep!"));
        break;
    }

    return true;
}

void battle::_change_stage(int target, int stat, int stages, bool said_on_fail)
{
    int8_t& stage = _fighters[target].stages[stat];

    if((stages > 0 && stage >= max_stage) || (stages < 0 && stage <= -max_stage))
    {
        if(said_on_fail)
        {
            _say(sentence(_name(target), "'s ", stat_names[stat], stages > 0 ? " won't go any higher!" :
                                                                                 " won't go any lower!"));
        }

        return;
    }

    stage = int8_t(bn::clamp(stage + stages, -max_stage, max_stage));
    _push(event_kind::effect, target, stages > 0 ? move_fx::stat_up : move_fx::stat_down);
    bn::string_view how = stages > 1 ? " rose sharply!" : stages > 0 ? " rose!" : stages < -1 ? " fell sharply!" :
                                                                                               " fell!";
    _say(sentence(_name(target), "'s ", stat_names[stat], how));
}

bool battle::_check_faint(int side)
{
    if(! _side(side).fainted() || _fainted_said[side])
    {
        return false;
    }

    _fainted_said[side] = true;
    _push(event_kind::faint, side);
    _say(sentence(_name(side), " fainted!"), true);

    if(side)
    {
        _award_exp();

        if(_against_trainer() && _next_foe() >= 0)
        {
            // the next one comes out once this turn has played
            return true;
        }

        if(_against_trainer())
        {
            const data::trainer_data& t = _trainer_data();
            const data::trainer_class_data& kind = data::trainer_classes[t.kind];
            game_state& s = state();
            s.mark_beaten(_trainer_id);
            _push(event_kind::portrait_in);
            bn::string<96> beat = sentence("You beat ", kind.name, " ", t.name);
            beat.push_back('!');
            _say(beat, true);
            _say(t.lose, true);
            int prize = kind.prize * _foes.back().level;

            if(prize)
            {
                s.money = int32_t(bn::min(int(s.money) + prize, max_money));
                _say(sentence("You got ", bn::to_string<8>(prize), " coins for winning."), true);
            }
        }

        _ending = outcome::won;
        _push(event_kind::finish);
    }
    else
    {
        _participants &= uint8_t(~(1 << _active));

        if(first_able() < 0)
        {
            _say("You have no monsters left that can fight!", true);
            _ending = outcome::lost;
            _push(event_kind::finish);
        }
    }

    return true;
}

void battle::_award_exp()
{
    const game_state& s = state();
    // 1.75 times gen 3's yield by the foe's level over 7, as there are few trainers and no reason to make
    // anyone go back and forth in the grass; everyone who fought gets it all, and the rest of the
    // party share in it (tuned with tools/balance.ts)
    int gained = (_enemy().data().yield * _enemy().level) / 4;

    // half as much again from a trainer's
    if(_against_trainer())
    {
        gained = (gained * 3) / 2;
    }

    for(int index = 0; index < s.party_count; ++index)
    {
        if((_participants & (1 << index)) && ! s.party[index].fainted())
        {
            _grow(index, gained, true);
        }
    }

    bool told = false;

    for(int index = 0; index < s.party_count; ++index)
    {
        if(! (_participants & (1 << index)) && ! s.party[index].fainted() && s.party[index].level < max_level)
        {
            if(! told)
            {
                told = true;
                _say("The others picked something up from it too.");
            }

            _grow(index, gained / 2, false);
        }
    }
}

void battle::_grow(int index, int gained, bool said)
{
    monster& m = state().party[index];
    bool shown = index == _active;

    if(m.level >= max_level)
    {
        return;
    }

    if(said)
    {
        _say(sentence(m.data().name, " gained ", bn::to_string<8>(gained), " experience points!"));
    }

    m.exp += gained;

    // those on the bench only tell the level they end up at
    int reached = m.level;

    while(reached < max_level && m.exp >= exp_for_level(m.data(), reached + 1))
    {
        ++reached;
    }

    if(! shown && reached > m.level)
    {
        _say(sentence(m.data().name, " grew to level ", bn::to_string<4>(reached), "!"), true);
    }

    while(m.level < reached)
    {
        if(shown)
        {
            _push(event_kind::exp, 0, exp_for_level(m.data(), m.level + 1));
        }

        int old_max = m.max_hp();
        ++m.level;
        _levelled |= uint8_t(1 << index);
        m.hp = uint16_t(m.hp + m.max_hp() - old_max);

        if(shown)
        {
            _push(event_kind::level, 0, m.level, m.hp);
            _say(sentence(m.data().name, " grew to level ", bn::to_string<4>(m.level), "!"), true);
        }

        for(const data::learn& learn : m.learnable_now())
        {
            const char* move_name = data::moves[learn.move].name;

            if(m.knows(learn.move))
            {
                continue;
            }

            if(m.learn(learn.move))
            {
                _say(sentence(m.data().name, " learned ", move_name, "!"), true);
            }
            else
            {
                _say(sentence(m.data().name, " wants to learn ", move_name, ", but it already knows four moves."),
                     true);
                _push(event_kind::learn, index, learn.move);
            }
        }
    }

    if(shown)
    {
        _push(event_kind::exp, 0, m.exp);
    }
}

void battle::_throw_jar()
{
    game_state& s = state();
    const data::item_data& jar = data::items[data::item::jar];
    --s.bag[data::item::jar];
    _push(event_kind::text, 0, 1, 0, sentence("You threw a ", jar.name, "!"));
    _push(event_kind::jar_throw);

    // gen 3's catch formula
    int max = _enemy().max_hp();
    // the jar's bonus is in halves
    int odds = ((3 * max - 2 * _enemy().hp) * _enemy().data().catch_rate * jar.amount) / (6 * max);

    if(_enemy().status == data::status::sleep)
    {
        odds *= 2;
    }
    else if(_enemy().status != data::status::none)
    {
        odds = (odds * 3) / 2;
    }

    odds = bn::max(odds, 1);
    int shakes = 4;

    if(odds < 255)
    {
        int shake_odds = 1048560 / bn::sqrt(bn::sqrt(16711680 / odds));
        shakes = 0;

        while(shakes < 4 && rng().get_int(65536) < shake_odds)
        {
            ++shakes;
        }
    }

    _push(event_kind::jar_shake, 1, bn::min(shakes, 3));

    if(shakes < 4)
    {
        constexpr bn::string_view escapes[] = {
            "It burst straight back out!", "The lid rattled loose!", "So close... it slipped out!",
            "It was nearly in there!"
        };

        _push(event_kind::jar_break);
        _say(escapes[shakes]);
        return;
    }

    _push(event_kind::caught);
    _say(sentence("Got it! ", _enemy().data().name, " is in the jar!"), true);
    bool to_party = s.party_count < party_size;
    add_monster(_enemy());
    _say(sentence(_enemy().data().name, to_party ? " joined your party." : " was put in the box."), true);
    _ending = outcome::caught;
    _push(event_kind::finish);
}

void battle::_send_out(int index, bool first)
{
    _active = index;
    _participants |= uint8_t(1 << index);
    _fighters[0] = fighter();
    _fainted_said[0] = false;
    // said while the trainer throws; otherwise first
    _push(event_kind::text, 0, _trainer ? 1 : 0, 0,
          sentence(first ? "Go, " : "Your turn, ", state().party[index].data().name, "!"));
    _push(event_kind::send_out, 0, index, state().party[index].hp);
}

void battle::_end_of_turn()
{
    for(int side = 0; side < 2 && _ending == outcome::none; ++side)
    {
        monster& m = _side(side);

        if(m.fainted() || (m.status != data::status::burn && m.status != data::status::poison))
        {
            continue;
        }

        int damage = bn::max(m.max_hp() / 8, 1);
        _show(side, move_fx::of(m.status),
              sentence(_name(side), m.status == data::status::burn ? " is hurt by its burn!" : " is hurt by poison!"));
        m.hp = uint16_t(bn::max(int(m.hp) - damage, 0));
        _push(event_kind::hp, side, m.hp);
        _check_faint(side);
    }
}

// --- the phases ------------------------------------------------------------------------------------------

void battle::update()
{
    ++_frame;
    _update_daylight();

    switch(_phase)
    {

    case phase::intro:
        _animate_intro();
        break;

    case phase::events:
        _play();
        break;

    case phase::action:
        _update_action();
        break;

    case phase::moves:
        _update_moves();
        break;

    case phase::bag:
        _update_bag();
        break;

    case phase::item_target:
        _update_item_target();
        break;

    case phase::party:
    case phase::forced_party:
        _update_party();
        break;

    case phase::learn_ask:
    case phase::learn_pick:
        _update_learn();
        break;

    case phase::fade_out:
        fade(bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);

        if(_frame > fade_frames)
        {
            _result = _ending;
        }

        break;

    default:
        break;
    }

    // a breath every so often while it waits for the player
    if(_panel_shown[1])
    {
        _foe.set_frame((_frame / 32) % 4 == 3 ? 1 : 0);
    }

    _text.update();
    _layer.update();
}

void battle::_animate_intro()
{
    int f = bn::min(_frame, intro_frames);
    fade(bn::fixed(bn::max(16 - f, 0)) / 16);
    _foe.set_position(-front_sprite::size + ((foe_x + front_sprite::size) * f) / intro_frames, _foe.y());

    if(_portrait)
    {
        _portrait->set_top_left_position(-portrait::width + ((portrait_x + portrait::width) * f) / intro_frames,
                                         portrait_y);
    }
    _trainer->set_top_left_position(bn::display::width() - ((bn::display::width() - back_x) * f) / intro_frames,
                                    back_y);

    if(_frame >= intro_frames)
    {
        _phase = phase::events;

        if(! _against_trainer())
        {
            sfx::cry(_enemy().species);
        }
    }
}

void battle::_next_phase()
{
    if(_ending != outcome::none)
    {
        return;
    }

    if(_enemy().fainted())
    {
        _events.clear();
        _next_event = 0;
        _event_frame = 0;
        _send_out_foe(_next_foe());
        _phase = phase::events;
        return;
    }

    if(_side(0).fainted())
    {
        _hide_scene();
        _party.emplace(_layer, party_screen::mode::forced, _active);
        _phase = phase::forced_party;
        return;
    }

    if(_against_trainer() && _trainer_data().mid && ! _mid_said && _enemy().hp * 2 <= _enemy().max_hp())
    {
        // the trainer steps in front of their monster to say it
        _mid_said = true;
        _aside = true;
        _events.clear();
        _next_event = 0;
        _event_frame = 0;
        _push(event_kind::portrait_in);
        _say(_trainer_data().mid, true);
        _push(event_kind::portrait_out);
        _phase = phase::events;
        return;
    }

    _open_action();
}

void battle::_open_action()
{
    _phase = phase::action;
    _text.set_line_width(prompt_width);
    _text.show(sentence("What will ", _side(0).data().name, " do?"), text_box::mode::hold);
    _menu.emplace(_layer, 18, message_y, 12, message_height, action_names, 2, false, _last_action);
}

void battle::_update_action()
{
    int chosen = _menu->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _last_action = chosen;
    _menu.reset();
    _text.close();
    _text.reset_line_width();
    _text.redraw();
    const monster& m = _side(0);

    switch(chosen)
    {

    case 0:
    {
        bool any = false;

        for(int slot = 0; slot < max_moves; ++slot)
        {
            any = any || (m.moves[slot] >= 0 && m.pp[slot]);
        }

        if(any)
        {
            _open_moves();
        }
        else
        {
            _run_turn(choice{ choice::kind::move, -1, -1 });
        }

        break;
    }

    case 1:
        _hide_scene();
        _bag.emplace(_layer);
        _phase = phase::bag;
        break;

    case 2:
        _hide_scene();
        _party.emplace(_layer, party_screen::mode::battle, _active);
        _phase = phase::party;
        break;

    default:
        if(_against_trainer())
        {
            _tell("There's no running from a trainer battle!");
        }
        else
        {
            _run_turn(choice{ choice::kind::run, 0, -1 });
        }

        break;
    }
}

void battle::_open_moves()
{
    _phase = phase::moves;
    _moves.emplace(_layer, message_y, _side(0), _last_move);
}

void battle::_update_moves()
{
    int chosen = _moves->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _moves.reset();
    _text.redraw();

    if(chosen == menu::cancelled)
    {
        _open_action();
        return;
    }

    _last_move = chosen;
    _run_turn(choice{ choice::kind::move, int8_t(chosen), -1 });
}

void battle::_update_bag()
{
    int chosen = _bag->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _bag.reset();

    if(chosen == menu::cancelled)
    {
        _show_scene();
        _open_action();
        return;
    }

    const game_state& s = state();

    switch(data::items[chosen].kind)
    {

    case data::use::capture:
        _show_scene();

        if(_against_trainer())
        {
            _tell("That's someone else's monster. It isn't going in a jar.");
        }
        else if(s.party_count >= party_size && s.box_count >= box_size)
        {
            _tell("There's no room for another monster.");
        }
        else
        {
            _run_turn(choice{ choice::kind::item, int8_t(chosen), -1 });
        }

        break;

    case data::use::repel:
        _show_scene();
        _tell("That's no use in a battle.");
        break;

    default:
        _pending_item = chosen;
        _party.emplace(_layer, party_screen::mode::item);
        _phase = phase::item_target;
        break;
    }
}

void battle::_update_item_target()
{
    int chosen = _party->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _party.reset();
    _show_scene();

    if(chosen == menu::cancelled)
    {
        _open_action();
        return;
    }

    // tried on a copy first: an item that would do nothing isn't used up
    monster copy = state().party[chosen];
    bn::string<64> message;

    if(! use_item(_pending_item, copy, message))
    {
        _tell(message);
        return;
    }

    _run_turn(choice{ choice::kind::item, int8_t(_pending_item), int8_t(chosen) });
}

void battle::_update_party()
{
    int chosen = _party->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    bool forced = _phase == phase::forced_party;
    _party.reset();
    _show_scene();

    if(chosen == menu::cancelled)
    {
        _open_action();
        return;
    }

    if(forced)
    {
        _events.clear();
        _next_event = 0;
        _event_frame = 0;
        _send_out(chosen, true);
        _phase = phase::events;
        return;
    }

    _run_turn(choice{ choice::kind::swap, int8_t(chosen), -1 });
}

void battle::_update_learn()
{
    event& current = _events[_next_event];
    monster& m = state().party[current.side];
    const char* move_name = data::moves[current.value].name;
    bn::string<96> outcome_text;

    if(_phase == phase::learn_ask)
    {
        int answer = _question->update();

        if(answer == menu::waiting)
        {
            return;
        }

        _question.reset();

        if(answer == 0)
        {
            bn::string_view names[max_moves + 1];

            for(int slot = 0; slot < max_moves; ++slot)
            {
                names[slot] = data::moves[m.moves[slot]].name;
            }

            names[max_moves] = "Keep them";
            _text.show(sentence("Which move should ", m.data().name, " forget?"), text_box::mode::hold);
            _menu.emplace(_layer, 17, 4, 13, 10, bn::span<const bn::string_view>(names, max_moves + 1));
            _phase = phase::learn_pick;
            return;
        }

        outcome_text = sentence(m.data().name, " didn't learn ", move_name, ".");
    }
    else
    {
        int slot = _menu->update();

        if(slot == menu::waiting)
        {
            return;
        }

        _menu.reset();

        if(slot >= 0 && slot < max_moves)
        {
            outcome_text = sentence(m.data().name, " forgot ", data::moves[m.moves[slot]].name, " and learned ");
            outcome_text.append(move_name);
            outcome_text.append("!");
            m.moves[slot] = int8_t(current.value);
            m.pp[slot] = data::moves[current.value].pp;
        }
        else
        {
            outcome_text = sentence(m.data().name, " didn't learn ", move_name, ".");
        }
    }

    if(_panel_under_choices)
    {
        _draw_panel(0);
    }

    _text.close();
    _draw_panel(0);
    event said{ event_kind::wait_text, 0, 0, 0, outcome_text };
    _events.insert(_events.begin() + _next_event + 1, said);
    ++_next_event;
    _event_frame = 0;
    _phase = phase::events;
}

// --- the display -----------------------------------------------------------------------------------------

void battle::_play()
{
    if(_next_event >= _events.size())
    {
        _events.clear();
        _next_event = 0;
        _event_frame = 0;
        _next_phase();
        return;
    }

    if(_play_event(_events[_next_event]))
    {
        ++_next_event;
        _event_frame = 0;
    }
}

bool battle::_play_event(event& current)
{
    int f = _event_frame++;
    int side = current.side;

    switch(current.kind)
    {

    case event_kind::text:
    case event_kind::wait_text:
        if(f == 0)
        {
            _text.show(current.text, current.kind == event_kind::wait_text ? text_box::mode::wait :
                                     current.value == text_stays ? text_box::mode::hold : text_box::mode::timed);
            return current.value == text_carries_on;
        }

        return current.value == text_stays ? _text.typed() : ! _text.active();

    case event_kind::refresh:
        _draw_panel(side);
        return true;

    case event_kind::hp:
    {
        int max = side ? _enemy().max_hp() : max_hp_at(state().party[_shown_active], _shown_level);
        int step = bn::max(max / 48, 1);
        int& shown = _shown_hp[side];
        shown = shown < current.value ? bn::min(shown + step, int(current.value)) :
                                        bn::max(shown - step, int(current.value));
        _draw_bars();
        return shown == current.value && f >= 8;
    }

    case event_kind::attack:
    {
        // a lunge at the other side, or a hop for a move that doesn't touch it
        int reach = f < 6 ? f : 12 - f;
        int dx = current.value ? 0 : (side ? -reach : reach);
        int dy = current.value ? -bn::min(reach, 4) : 0;

        if(side)
        {
            _foe.set_position(foe_x + dx, foe_feet - _enemy().data().front_bottom + dy);
        }
        else if(_back)
        {
            _back->set_top_left_position(back_x + dx, back_y + dy);
        }

        return f >= 12;
    }

    case event_kind::effect:
    {
        if(f == 0)
        {
            _fx.emplace(current.value, middles[side], middles[1 - side], side == 1);
        }

        bool playing = _fx->update();
        int shake = playing ? _fx->shake() : 0;
        int quake = playing ? _fx->quake() : 0;
        _foe.set_position(foe_x + (side ? 0 : shake), foe_feet - _enemy().data().front_bottom + quake);

        if(_back)
        {
            _back->set_top_left_position(back_x + (side ? shake : 0), back_y + quake);
        }

        _backdrop.set_top_left_position(0, quake);
        bn::bg_palette_ptr scene = _backdrop.palette();
        scene.set_fade(bn::color(0, 0, 0), playing ? _fx->dim() : bn::fixed(0));

        if(! playing)
        {
            _fx.reset();
        }

        return ! playing;
    }

    case event_kind::hit:
    {
        bool visible = (f / 3) % 2 == 1 || f >= 18;

        if(f == 0)
        {
            sfx::play(current.value > 0 ? sfx::effect::hit_strong : current.value < 0 ? sfx::effect::hit_weak :
                                                                                         sfx::effect::hit);
        }


        if(side)
        {
            _foe.set_visible(visible);
        }
        else if(_back)
        {
            _back->set_visible(visible);
        }

        return f >= 18;
    }

    case event_kind::sound:
        sfx::play(sfx::effect(current.value));
        return true;

    case event_kind::faint:
        if(f == 0)
        {
            sfx::cry(side ? _enemy().species : state().party[_shown_active].species, true);
        }
        else if(f == 12)
        {
            sfx::play(sfx::effect::faint);
        }

        if(side)
        {
            _foe.set_position(foe_x, foe_feet - _enemy().data().front_bottom + f * 2);
        }
        else if(_back)
        {
            _back->set_top_left_position(back_x, back_y + f * 4);
        }

        if(f < 16)
        {
            return false;
        }

        if(side)
        {
            _foe.set_visible(false);
        }
        else
        {
            _back.reset();
        }

        _hide_panel(side);
        return true;

    case event_kind::send_out:
    {
        // with the trainer still there: the throw, then they slide away as the monster appears
        int appear = _trainer ? 16 : 0;

        if(_trainer)
        {
            _trainer->set_tiles(bn::sprite_items::trainer_back.tiles_item(), bn::min(f / 8, trainer_frames - 1));

            if(f >= 16)
            {
                _trainer->set_top_left_position(back_x - (f - 16) * 4, back_y);
            }
        }

        if(f == appear)
        {
            const monster& m = state().party[current.value];
            _shown_active = current.value;
            _shown_hp[0] = current.extra;
            _shown_level = m.level;
            _shown_exp = m.exp;
            _back = m.data().back.create_sprite(0, 0);
            _back->set_top_left_position(back_x, back_y);
            _back->set_bg_priority(sprite_priority);
            _back->set_scale(bn::fixed(1) / 8);
            sfx::cry(m.species);
        }

        if(f >= appear && f < appear + 12)
        {
            _back->set_scale(bn::fixed(f - appear + 1) / 12);
        }

        if(f == appear + 12)
        {
            _back->remove_affine_mat();
            _draw_panel(0);
        }

        if(f < appear + 12 || (_trainer && f < 40))
        {
            return false;
        }

        _trainer.reset();
        return true;
    }

    case event_kind::foe_send_out:
    {
        constexpr int grow = 12;
        int top = foe_feet - _enemy().data().front_bottom;

        if(f == 0)
        {
            _foe.set_item(_enemy().data().front);
            _foe.set_position(foe_x, top);
            _foe.set_visible(true);
            _shown_hp[1] = current.extra;
            sfx::cry(_enemy().species);
        }

        if(f < grow)
        {
            _foe.set_scale(bn::fixed(f + 1) / grow);
            return false;
        }

        _foe.set_scale(1);
        _draw_panel(1);
        return true;
    }

    case event_kind::foe_recall:
        if(f < 12)
        {
            _foe.set_scale(bn::fixed(12 - f) / 12);
            return false;
        }

        _foe.set_scale(1);
        _foe.set_visible(false);
        _hide_panel(1);
        return true;

    case event_kind::portrait_out:
        _portrait->set_top_left_position(portrait_x + f * 6, portrait_y);

        if(portrait_x + f * 6 < bn::display::width())
        {
            return false;
        }

        if(_aside)
        {
            _aside = false;
            _foe.set_visible(true);
        }

        return true;

    case event_kind::portrait_in:
    {
        if(_aside)
        {
            _foe.set_visible(false);
        }

        int x = bn::max(bn::display::width() - f * 6, portrait_x);
        _portrait->set_top_left_position(x, portrait_y);
        _portrait->set_visible(true);
        return x == portrait_x;
    }

    case event_kind::recall:
        if(_back && f < 12)
        {
            _back->set_scale(bn::fixed(12 - f) / 12);
            return false;
        }

        _back.reset();
        _hide_panel(0);
        return true;

    case event_kind::exp:
    {
        const monster& m = state().party[_shown_active];
        int base = exp_for_level(m.data(), _shown_level);
        int next = exp_for_level(m.data(), _shown_level + 1);
        int target = bn::min(int(current.value), next);
        _shown_exp = bn::min(_shown_exp + bn::max((next - base) / 32, 1), target);
        _draw_bars();
        return _shown_exp >= target;
    }

    case event_kind::level:
        _shown_level = current.value;
        _shown_hp[0] = current.extra;
        _shown_exp = exp_for_level(state().party[_shown_active].data(), _shown_level);
        _draw_panel(0);
        bn::sound_items::sting_level_up.play();
        return true;

    case event_kind::caught:
        bn::sound_items::sting_caught.play();
        return true;

    case event_kind::learn:
        if(f == 0)
        {
            _text.show(sentence("Forget a move to make room for ", data::moves[current.value].name, "?"),
                       text_box::mode::hold);
            // the choices open over the player's panel, whose text would show through them
            _panel_under_choices = _panel_shown[0];

            if(_panel_under_choices)
            {
                _hide_panel(0);
            }

            _question.emplace(_layer, 29, message_y - 1);
            _phase = phase::learn_ask;
        }

        return false;

    case event_kind::jar_throw:
    {
        // an arc from the bottom left onto the wild monster, which goes in in a flash
        constexpr int flight = 24;

        if(f == 0)
        {
            sfx::play(sfx::effect::jar_throw);
        }
        int target_x = foe_x + front_sprite::size / 2 - 8;
        int target_y = 36;

        if(f < flight)
        {
            _jar.set_visible(true);
            _jar.set_tiles(bn::sprite_items::jar.tiles_item(), 0);
            int x = 40 + ((target_x - 40) * f) / flight;
            int y = 100 + ((target_y - 100) * f) / flight - (f * (flight - f)) / 4;
            _jar.set_top_left_position(x, y);
            return false;
        }

        if(f < flight + 12)
        {
            _jar.set_tiles(bn::sprite_items::jar.tiles_item(), 3);
            // it blinks white, then it's gone
            _foe.set_flash((f - flight) % 6 < 3);
            return false;
        }

        if(f == flight + 12)
        {
            _foe.set_visible(false);
            _foe.set_flash(false);
            _jar.set_tiles(bn::sprite_items::jar.tiles_item(), 0);
        }

        // it drops onto the pad
        int fall = f - flight - 12;
        int landed = foe_feet - 16;
        _jar.set_top_left_position(target_x, bn::min(target_y + fall * fall / 4, landed));
        return target_y + fall * fall / 4 >= landed && fall > 16;
    }

    case event_kind::jar_shake:
    {
        // a pause, then each wobble: left, right, still
        constexpr int wobble = 36;
        int shake = (f - 20) / wobble;
        int into = (f - 20) % wobble;
        int frame = f < 20 || shake >= current.value ? 0 : into < 8 ? 1 : into < 16 ? 2 : 0;
        _jar.set_tiles(bn::sprite_items::jar.tiles_item(), frame);

        if(f >= 20 && shake < current.value && into == 0)
        {
            sfx::play(sfx::effect::jar_shake);
        }

        return f >= 20 + current.value * wobble + 12;
    }

    case event_kind::jar_break:
        if(f == 0)
        {
            sfx::play(sfx::effect::jar_break);
            _jar.set_visible(false);
            _foe.set_visible(true);
        }

        _foe.set_flash(f < 8 && f % 4 < 2);
        return f >= 8;

    case event_kind::finish:
        _phase = phase::fade_out;
        _frame = 0;
        return false;

    default:
        break;
    }

    return true;
}

void battle::_draw_panel(int side)
{
    _panel_shown[side] = true;

    if(side)
    {
        _foe_labels.clear();
        _layer.panel(1, 1, 13, 4);
        ui_text::print(_foe_labels, 14, 10, _enemy().data().name);
        bn::string<8> level = "Lv";
        level.append(bn::to_string<4>(_enemy().level));
        ui_text::print_right(_foe_labels, 106, 10, level, tone::dim);
        ui_text::print(_foe_labels, 62, 10, status_tag(_enemy().status), tone::dim);
        ui_text::print(_foe_labels, 14, 21, "HP", tone::dim);
    }
    else
    {
        const monster& m = state().party[_shown_active];
        _player_labels.clear();
        _layer.panel(16, 9, 13, 6);
        ui_text::print(_player_labels, 134, 74, m.data().name);
        bn::string<8> level = "Lv";
        level.append(bn::to_string<4>(_shown_level));
        ui_text::print_right(_player_labels, 226, 74, level, tone::dim);
        ui_text::print(_player_labels, 134, 85, "HP", tone::dim);
        ui_text::print(_player_labels, 134, 96, status_tag(m.status), tone::dim);
    }

    _draw_bars();
}

void battle::_hide_panel(int side)
{
    _panel_shown[side] = false;

    if(side)
    {
        _foe_labels.clear();
        _layer.clear(1, 1, 13, 4);
    }
    else
    {
        _player_labels.clear();
        _hp_labels.clear();
        _layer.clear(16, 9, 13, 6);
    }
}

void battle::_draw_bars()
{
    if(_panel_shown[1])
    {
        _layer.bar(4, 3, 9, _shown_hp[1], _enemy().max_hp(), bar_kind::hp);
    }

    if(_panel_shown[0])
    {
        const monster& m = state().party[_shown_active];
        int max = max_hp_at(m, _shown_level);
        _layer.bar(19, 11, 9, _shown_hp[0], max, bar_kind::hp);
        _hp_labels.clear();
        bn::string<16> numbers = bn::to_string<8>(_shown_hp[0]);
        numbers.push_back('/');
        numbers.append(bn::to_string<8>(max));
        ui_text::print_right(_hp_labels, 226, 96, numbers);

        int base = exp_for_level(m.data(), _shown_level);
        int next = exp_for_level(m.data(), _shown_level + 1);
        _layer.bar(17, 13, 11, _shown_level >= max_level ? 1 : _shown_exp - base,
                   _shown_level >= max_level ? 1 : next - base, bar_kind::exp);
    }
}

void battle::_hide_scene()
{
    _backdrop.set_visible(false);
    _foe.set_visible(false);

    if(_back)
    {
        _back->set_visible(false);
    }

    _jar.set_visible(false);
    _foe_labels.clear();
    _player_labels.clear();
    _hp_labels.clear();
    _text.close();
}

void battle::_show_scene()
{
    _backdrop.set_visible(true);
    _foe.set_visible(_panel_shown[1]);

    if(_back)
    {
        _back->set_visible(true);
    }

    _text.redraw();

    for(int side = 0; side < 2; ++side)
    {
        if(_panel_shown[side])
        {
            _draw_panel(side);
        }
    }
}

void battle::_update_daylight()
{
    int darkness = clock::darkness();

    if(darkness == _darkness)
    {
        return;
    }

    _darkness = darkness;
    bn::bg_palette_ptr palette = _backdrop.palette();
    daylight::tint(palette, assets::backdrops[_backdrop_id]->palette_item().colors_ref(),
                   assets::backdrop_nights[_backdrop_id], darkness);
}

}
