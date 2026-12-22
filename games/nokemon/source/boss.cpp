#include "boss.h"

#include "bn_bg_palettes.h"
#include "bn_math.h"
#include "bn_sprite_items_red_wave.h"
#include "bn_sprite_items_wave.h"
#include "bn_sprite_palettes.h"

#include "music.h"
#include "rng.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    // what it is. tuned by simulating the battle: a party around level 34 should lose once or twice
    constexpr int boss_level = 40;
    constexpr int boss_attack = 95;
    // against physical and special moves alike
    constexpr int boss_defense = 95;
    constexpr int boss_sp_attack = 100;
    // its hp against a whole party, and against fewer: a part, and as much again for each of them
    constexpr int full_hp = 1250;
    constexpr int hp_parts = party_size + 1;
    constexpr data::type boss_types[] = { data::type::water, data::type::dark };

    constexpr int riptide_power = 37;
    constexpr int surfacing_power = 100;
    constexpr int red_tide_power = 95;
    constexpr int undertow_power = 40;
    constexpr int ally_power = 40;
    // the share of its hp, in percent, that breaks the red tide or its grip in one round
    constexpr int red_tide_break = 9;
    constexpr int grip_break = 5;
    constexpr int grip_rounds = 2;
    constexpr int red_tide_rest = 4;
    // it's too vast for its stats to fall further, or for a burn or poison to do much
    constexpr int boss_max_drop = 2;
    constexpr int boss_status_share = 50;
    // its roar takes the party's attacks down no further
    constexpr int roar_max_drop = 2;

    // panels, in tiles
    constexpr int message_y = 15;
    constexpr int message_height = 5;
    constexpr int screen_columns = 30;
    constexpr int prompt_width = 128;
    constexpr int boss_bar_x = 9;
    constexpr int boss_bar_y = 1;
    constexpr int boss_bar_width = 20;
    constexpr int bar_y = 12;
    constexpr int bar_width = 5;

    // where the party stands
    constexpr int back_size = 64;
    constexpr int spacing = 60;
    constexpr int stand_y = 101;
    // in the water, only its head is above the near sea
    constexpr int water_y = 66;
    constexpr int choosing_lift = 22;
    constexpr int drag_frames = 24;

    // who a move or a condition is on, when it's the deepcaller itself; and the middle of its head
    constexpr int itself = party_size;
    constexpr move_fx::spot head_middle = { 0, -28 };
    constexpr int member_middle_y = 18;

    constexpr int text_stays = 1;

    constexpr int fade_frames = 32;
    constexpr int sink_frames = 60;
    constexpr int surface_frames = 14;
    constexpr int roar_frames = 60;
    constexpr int defeat_frames = 200;
    constexpr int glow_frames = 40;
    constexpr int wave_frames = 54;
    constexpr int wave_size = 64;

    constexpr bn::string_view action_names[] = { "Fight", "Bag", "Brace", "Run" };

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }

    // gen 3's stat formula, as monster::stat
    [[nodiscard]] int boss_stat(int base)
    {
        return (2 * base * boss_level) / 100 + 5;
    }

    // a party of this many stands evenly about the middle
    [[nodiscard]] int stand_x(int index, int count)
    {
        return bn::display::width() / 2 + (index * 2 - (count - 1)) * spacing / 2 - back_size / 2;
    }

    [[nodiscard]] int bar_x(int index, int count)
    {
        int middle = stand_x(index, count) + back_size / 2;
        return (middle - bar_width * ui_layer::tile / 2 + ui_layer::tile / 2) / ui_layer::tile;
    }

    [[nodiscard]] bool can_use_any(const monster& m)
    {
        for(int slot = 0; slot < max_moves; ++slot)
        {
            if(m.moves[slot] >= 0 && m.pp[slot])
            {
                return true;
            }
        }

        return false;
    }
}

boss::boss() :
    _max_hp((full_hp * (state().party_count + 1)) / hp_parts),
    _hp(_max_hp),
    _step(state().party_count + 2),
    _layer(0, 0),
    _text(_layer, 0, message_y, screen_columns, message_height),
    _shown_hp(_max_hp)
{
    fade(1);
    int count = state().party_count;

    for(int index = 0; index < count; ++index)
    {
        _members.emplace_back();
        member& m = _members.back();
        m.shown_hp = _monster(index).hp;
        m.out = ! _standing(index);

        if(! m.out)
        {
            m.sprite = _monster(index).data().back.create_sprite(0, 0);
        }
    }

    for(int index = 0; index * wave_size < bn::display::width(); ++index)
    {
        _wave.push_back(bn::sprite_items::wave.create_sprite(0, 0));
        _wave.back().set_bg_priority(sleeper_view::beach_priority);
        _wave.back().set_z_order(-1);
        _wave.back().set_visible(false);
    }

    ui_text::print(_name, 8, 5, "Deepcaller");
    _draw_bars();
    _place();
    _say("Deepcaller is fast asleep. It's dreaming about you.", true);
}

// --- working out a step ----------------------------------------------------------------------------------

int boss::_all_standing() const
{
    int result = 0;

    for(int index = 0; index < _members.size(); ++index)
    {
        if(_standing(index))
        {
            result |= 1 << index;
        }
    }

    return result;
}

int boss::_any_standing(int except) const
{
    bn::vector<int, party_size> able;

    for(int index = 0; index < _members.size(); ++index)
    {
        if(index != except && _standing(index))
        {
            able.push_back(index);
        }
    }

    return able.empty() ? -1 : able[rng().get_int(able.size())];
}

void boss::_push(event_kind kind, int who, int value)
{
    BN_ASSERT(! _events.full(), "Too many boss events");
    _events.push_back(event{ kind, uint8_t(who), uint8_t(value), "" });
}

void boss::_say(const bn::string_view& text, bool wait)
{
    _push(wait ? event_kind::wait_text : event_kind::text);
    _events.back().text = text;
}

void boss::_say_over(const bn::string_view& text)
{
    _push(event_kind::text, 0, text_stays);
    _events.back().text = text;
}

void boss::_show(int who, int condition, const bn::string_view& text)
{
    _say_over(text);
    _push(event_kind::effect, who, condition);
}

void boss::_advance()
{
    int count = _members.size();

    while(_events.empty())
    {
        int step = _step++;

        if(step < count)
        {
            _act(step);
        }
        else if(step == count)
        {
            _move_it();
        }
        else if(step == count + 1)
        {
            _end_round();
        }
        else
        {
            _start_round();
            return;
        }

        if(_check_over())
        {
            return;
        }
    }
}

bool boss::_check_over()
{
    if(_hp <= 0)
    {
        _ending = ending::won;
        _push(event_kind::defeat);
        _say("The sea closes over it.", true);
        _push(event_kind::finish);
        return true;
    }

    if(! _all_standing())
    {
        _ending = ending::lost;
        _say("You have no monsters left that can fight!", true);
        _push(event_kind::finish);
        return true;
    }

    return false;
}

void boss::_act(int index)
{
    member& m = _members[index];
    plan next = m.next;
    m.next = plan();

    // an item was taken out of the bag when it was chosen, so it's used or put back whatever happens
    if(next.what == plan::kind::item && ! _standing(index))
    {
        ++state().bag[next.index];
        return;
    }

    if(! _standing(index) || next.what == plan::kind::none)
    {
        return;
    }

    m.next = next;

    if(next.what == plan::kind::item)
    {
        _use_item(index);
    }
    else if(next.what == plan::kind::brace)
    {
        m.braced = true;
        _push(event_kind::attack, 1 << index, 1);
        _say(sentence(_monster(index).data().name, " braces itself."));
    }
    else if(_can_act(index))
    {
        if(m.called && rng().get_bool())
        {
            _turn_on_ally(index);
        }
        else
        {
            _use_move(index);
        }

        m.called = false;
    }

    m.next = plan();
    _check_faints();
}

void boss::_use_item(int index)
{
    const plan& next = _members[index].next;
    const data::item_data& item = data::items[next.index];
    monster& target = _monster(next.target);
    bn::string<64> message;

    if(use_item(next.index, target, message))
    {
        _say(sentence("You used the ", item.name, "."));
        _push(event_kind::sound, 0, int(sfx::effect::heal));
        _push(event_kind::hp);
        _say(message);
    }
    else
    {
        // it fainted, or got better, since
        ++state().bag[next.index];
        _say(sentence("The ", item.name, " wouldn't do any good now."));
    }
}

bool boss::_can_act(int index)
{
    monster& m = _monster(index);
    const char* name = m.data().name;

    if(m.status == data::status::sleep)
    {
        if(m.sleep_turns)
        {
            --m.sleep_turns;
        }

        if(m.sleep_turns)
        {
            _show(index, move_fx::sleep, sentence(name, " is fast asleep."));
            return false;
        }

        m.status = data::status::none;
        _say(sentence(name, " woke up!"));
    }

    if(m.status == data::status::paralysis && rng().get_int(4) == 0)
    {
        _show(index, move_fx::paralysis, sentence(name, " is paralysed! It can't move!"));
        return false;
    }

    return true;
}

void boss::_turn_on_ally(int index)
{
    const monster& m = _monster(index);
    int target = _any_standing(index);
    _say(sentence(m.data().name, " is listening to something."));
    _push(event_kind::attack, 1 << index);

    if(target < 0)
    {
        target = index;
        _say("It hurt itself, still asleep!");
    }
    else
    {
        _say(sentence("It turned on ", _monster(target).data().name, "!"));
    }

    int attack = apply_stage(m.stat(stat_id::attack), _members[index].stages[int(data::stat::attack)]);
    int defense = apply_stage(_monster(target).stat(stat_id::defense),
                              _members[target].stages[int(data::stat::defense)]);
    _hurt(target, base_damage(m.level, ally_power, attack, defense));
    _push(event_kind::hit, 1 << target);
    _push(event_kind::hp);
}

void boss::_use_move(int index)
{
    monster& m = _monster(index);
    int slot = _members[index].next.index;
    const data::move_data& move = slot >= 0 ? data::moves[m.moves[slot]] : struggle;

    if(slot >= 0 && m.pp[slot])
    {
        --m.pp[slot];
    }

    bool status_move = move.group == data::category::status;
    // healing and raising its own stats still work with nothing to aim at
    bool aimed = ! status_move || ! (move.self || move.what == data::effect::heal);
    _say_over(sentence(m.data().name, " used ", move.name, "!"));
    _push(event_kind::attack, 1 << index, status_move);

    if(aimed && _under)
    {
        _say("There's nothing there but black water.");
        return;
    }

    if(aimed && move.accuracy)
    {
        int stage = _members[index].stages[int(data::stat::accuracy)] - _stages[int(data::stat::evasion)];

        if(rng().get_int(100) >= hit_chance(move.accuracy, stage))
        {
            _say(sentence(m.data().name, "'s attack missed!"));
            return;
        }
    }

    int id = slot >= 0 ? m.moves[slot] : -1;

    if(status_move)
    {
        if(move_fx::has(id))
        {
            _push(event_kind::effect, index, id);
        }

        _apply_effect(index, move, 0);
    }
    else
    {
        _strike(index, id, move);
    }
}

void boss::_strike(int index, int id, const data::move_data& move)
{
    const monster& m = _monster(index);
    const member& user = _members[index];
    bool struggling = &move == &struggle;
    int effect = struggling ? 4 : effectiveness(move.kind, boss_types[0], boss_types[1]);

    if(! effect)
    {
        _say("It doesn't seem to feel it...");
        return;
    }

    if(move_fx::has(id))
    {
        _push(event_kind::effect, index, id);
    }

    bool physical = move.group == data::category::physical;
    int attack_stat = int(physical ? data::stat::attack : data::stat::sp_attack);
    int defense_stat = int(physical ? data::stat::defense : data::stat::sp_defense);
    bool critical = rng().get_int(move.keen ? 8 : 16) == 0;
    // as in any battle, a critical hit ignores the user's drops and the target's rises
    int attack_stage = critical ? bn::max(int(user.stages[attack_stat]), 0) : user.stages[attack_stat];
    int defense_stage = critical ? bn::min(int(_stages[defense_stat]), 0) : _stages[defense_stat];
    int attack = apply_stage(m.stat(stat_id(attack_stat + 1)), attack_stage);
    int defense = apply_stage(boss_stat(boss_defense), defense_stage);

    if(physical && m.status == data::status::burn)
    {
        attack /= 2;
    }

    int damage = base_damage(m.level, move.power, attack, defense) * (critical ? 2 : 1);

    if(! struggling && has_type(m, move.kind))
    {
        damage = (damage * 3) / 2;
    }

    damage = (damage * effect) / 4;
    damage = bn::clamp((damage * rng().get_int(85, 101)) / 100, 1, _hp);
    _hurt_it(damage, critical || effect > 4 ? sfx::effect::hit_strong :
                     effect < 4 ? sfx::effect::hit_weak : sfx::effect::hit);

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

    if(_hp > 0)
    {
        _apply_effect(index, move, damage);
    }
}

void boss::_hurt_it(int damage, sfx::effect sound)
{
    _hp = bn::max(_hp - damage, 0);
    _dealt += damage;
    _push(event_kind::boss_hit, 0, int(sound));
    _push(event_kind::hp);
}

void boss::_apply_effect(int index, const data::move_data& move, int damage)
{
    monster& m = _monster(index);
    const char* name = m.data().name;
    bool status_move = move.group == data::category::status;

    if(move.chance < 100 && rng().get_int(100) >= move.chance)
    {
        return;
    }

    switch(move.what)
    {

    case data::effect::status:
        _give_status(data::status(move.arg), status_move);
        break;

    case data::effect::stat:
        _change_stage(move.self ? index : -1, move.arg, move.stages, status_move);
        break;

    case data::effect::heal:
    {
        int healed = bn::min((m.max_hp() * move.share) / 100, m.max_hp() - m.hp);

        if(healed <= 0)
        {
            _say("But it failed!");
            break;
        }

        m.hp = uint16_t(m.hp + healed);
        _push(event_kind::effect, index, move_fx::heal);
        _push(event_kind::hp);
        _say(sentence(name, " got some of its strength back."));
        break;
    }

    case data::effect::drain:
    {
        int healed = bn::min(bn::max((damage * move.share) / 100, 1), m.max_hp() - m.hp);

        if(healed > 0)
        {
            m.hp = uint16_t(m.hp + healed);
            _push(event_kind::hp);
            _say(sentence(name, " drained some of its strength!"));
        }

        break;
    }

    case data::effect::recoil:
        _hurt(index, bn::max((damage * move.share) / 100, 1));
        _push(event_kind::hit, 1 << index);
        _push(event_kind::hp);
        _say(sentence(name, " is hit by the recoil!"));
        break;

    default:
        if(status_move)
        {
            _say("But nothing happened.");
        }

        break;
    }
}

void boss::_give_status(data::status status, bool said_on_fail)
{
    bool lasts = status == data::status::burn || status == data::status::poison;

    if(lasts && _status == data::status::none)
    {
        _status = status;
        _push(event_kind::sound, 0, int(sfx::effect::ailment));
        _push(event_kind::effect, itself, move_fx::of(status));
        _say(status == data::status::burn ? "Deepcaller was burned!" : "Deepcaller was poisoned!");
    }
    else if(said_on_fail)
    {
        _say(status == data::status::sleep && ! _awake ? "It's already asleep." :
             status == data::status::sleep ? "It won't go back to sleep." : "It's too vast to notice.");
    }
}

void boss::_change_stage(int index, int stat, int stages, bool said_on_fail)
{
    bool boss_side = index < 0;
    int8_t& stage = boss_side ? _stages[stat] : _members[index].stages[stat];
    bn::string_view name = boss_side ? "Deepcaller" : _monster(index).data().name;
    int changed = bn::clamp(stage + stages, boss_side ? -boss_max_drop : -max_stage, max_stage);

    if(changed == stage)
    {
        if(said_on_fail)
        {
            _say(sentence(name, "'s ", stat_names[stat], stages > 0 ? " won't go any higher!" :
                                                                      " won't go any lower!"));
        }

        return;
    }

    stage = int8_t(changed);
    _push(event_kind::effect, boss_side ? itself : index, stages > 0 ? move_fx::stat_up : move_fx::stat_down);
    bn::string_view how = stages > 1 ? " rose sharply!" : stages > 0 ? " rose!" : stages < -1 ? " fell sharply!" :
                                                                                               " fell!";
    _say(sentence(name, "'s ", stat_names[stat], how));
}

void boss::_hurt(int index, int damage)
{
    monster& m = _monster(index);
    m.hp = uint16_t(bn::max(int(m.hp) - damage, 0));
}

void boss::_check_faints()
{
    for(int index = 0; index < _members.size(); ++index)
    {
        member& m = _members[index];

        if(m.out || _standing(index))
        {
            continue;
        }

        m.out = true;
        m.called = false;

        if(_held == index)
        {
            _held = -1;
        }

        _push(event_kind::faint, 1 << index);
        _say(sentence(_monster(index).data().name, " fainted!"));
    }
}

int boss::_hit_all(int who, int power, data::type type, bool physical, bool dodged)
{
    int hit = 0;

    for(int index = 0; index < _members.size(); ++index)
    {
        if(! (who & (1 << index)))
        {
            continue;
        }

        const monster& m = _monster(index);
        const member& target = _members[index];

        if(dodged)
        {
            int stage = _stages[int(data::stat::accuracy)] - target.stages[int(data::stat::evasion)];

            if(rng().get_int(100) >= hit_chance(100, stage))
            {
                continue;
            }
        }

        int attack_stat = int(physical ? data::stat::attack : data::stat::sp_attack);
        int defense_stat = int(physical ? data::stat::defense : data::stat::sp_defense);
        int attack = apply_stage(boss_stat(physical ? boss_attack : boss_sp_attack), _stages[attack_stat]);
        int defense = apply_stage(m.stat(stat_id(defense_stat + 1)), target.stages[defense_stat]);
        int damage = (base_damage(boss_level, power, attack, defense) * 3) / 2;
        damage = (damage * effectiveness(type, m)) / 4;
        damage = (damage * rng().get_int(85, 101)) / 100;
        _hurt(index, bn::max(target.braced ? damage / 2 : damage, 1));
        hit |= 1 << index;
    }

    return hit;
}

boss::big_move boss::_choose_move() const
{
    if(_round == 1)
    {
        return big_move::riptide;
    }

    bn::vector<big_move, 12> options;
    auto add = [&options](big_move move, int weight) {
        for(int index = 0; index < weight; ++index)
        {
            options.push_back(move);
        }
    };

    int alone = _any_standing(_any_standing()) < 0;
    bool can_roar = false;

    for(int index = 0; index < _members.size(); ++index)
    {
        const member& m = _members[index];
        can_roar = can_roar || (_standing(index) && (m.stages[int(data::stat::attack)] > -roar_max_drop ||
                                                     m.stages[int(data::stat::sp_attack)] > -roar_max_drop));
    }

    // riptide is what it mostly does; nothing else twice running
    add(big_move::riptide, 3);

    if(can_roar && _last != big_move::roar)
    {
        add(big_move::roar, 1);
    }

    if(_last != big_move::submerge && _held < 0)
    {
        add(big_move::submerge, 1);
    }

    if(! alone && _held < 0 && _last != big_move::undertow)
    {
        add(big_move::undertow, 1);
    }

    if(_stirred && ! _red_tide_wait)
    {
        add(big_move::red_tide, 2);
    }

    if(_awake && ! alone && _last != big_move::call)
    {
        add(big_move::call, 2);
    }

    return options[rng().get_int(options.size())];
}

void boss::_move_it()
{
    if(! _stirred && _hp * 3 <= _max_hp * 2)
    {
        _stirred = true;
        _say("It's stirring. The water round it is turning red.");
    }

    if(! _awake && _hp * 3 <= _max_hp && ! _under)
    {
        _awake = true;
        _push(event_kind::wake);
        _say("Its eyes are open.", true);
    }

    if(_red_tide_wait)
    {
        --_red_tide_wait;
    }

    if(_under)
    {
        // back up, under one of them
        _under = false;
        int target = _any_standing();
        _push(event_kind::surface);
        int hit = _hit_all(1 << target, surfacing_power, data::type::dark, true, true);

        if(hit)
        {
            _say(sentence("It came up right under ", _monster(target).data().name, "!"));
            _push(event_kind::hit, hit);
            _push(event_kind::hp);
        }
        else
        {
            _say(sentence("It came up where ", _monster(target).data().name, " had just been!"));
        }

        _check_faints();
        return;
    }

    if(_warned)
    {
        _warned = false;
        _red_tide_wait = red_tide_rest;

        if(_dealt * 100 >= _max_hp * red_tide_break)
        {
            _push(event_kind::glow, 0, 0);
            _say("It flinched! The red light went out.");
            return;
        }

        _say("Deepcaller called up the Red Tide!");
        _push(event_kind::roar);
        _push(event_kind::wave, 0, 1);
        _push(event_kind::glow, 0, 0);
        _push(event_kind::hit, _hit_all(_all_standing(), red_tide_power, data::type::water, false, false));
        _push(event_kind::hp);
        _check_faints();
        return;
    }

    big_move move = _choose_move();
    _last = move;

    switch(move)
    {

    case big_move::roar:
        _say("Deepcaller let out a Deep Roar!");
        _push(event_kind::roar);

        for(int index = 0; index < _members.size(); ++index)
        {
            for(data::stat stat : { data::stat::attack, data::stat::sp_attack })
            {
                int8_t& stage = _members[index].stages[int(stat)];
                stage = int8_t(bn::max(stage - 1, bn::min(int(stage), -roar_max_drop)));
            }
        }

        _push(event_kind::sound, 0, int(sfx::effect::stat_down));
        _say("Everyone's Attack and Sp. Attack fell!");
        break;

    case big_move::submerge:
        _under = true;
        _say("The lamp went out.");
        _push(event_kind::sink);
        _say("Deepcaller has sunk out of sight...");
        break;

    case big_move::red_tide:
        _warned = true;
        _push(event_kind::glow, 0, 1);
        _say("The lamp is blazing red! Hit it hard, or brace!");
        break;

    case big_move::undertow:
    {
        int target = _any_standing();
        const char* name = _monster(target).data().name;
        _say("Deepcaller used Undertow!");
        int hit = _hit_all(1 << target, undertow_power, data::type::water, true, true);

        if(! hit)
        {
            _say(sentence(name, " kept its feet!"));
            break;
        }

        _push(event_kind::drag, hit);
        _push(event_kind::hp);
        _check_faints();

        if(_standing(target))
        {
            _held = target;
            _held_rounds = 0;
            _say(sentence(name, " was dragged into the water!"));
        }

        break;
    }

    case big_move::call:
    {
        int target = _any_standing(_held);

        if(target < 0)
        {
            target = _held;
        }

        _say(sentence("It's saying ", _monster(target).data().name, "'s name."));
        _members[target].called = true;
        _push(event_kind::hit, 1 << target);
        _say(sentence(_monster(target).data().name, " has been called!"));
        break;
    }

    default:
    {
        _say("Deepcaller used Riptide!");
        _push(event_kind::wave);
        int hit = _hit_all(_all_standing(), riptide_power, data::type::water, false, true);

        if(hit)
        {
            _push(event_kind::hit, hit);
            _push(event_kind::hp);
        }

        for(int index = 0; index < _members.size(); ++index)
        {
            if(_standing(index) && ! _members[index].out && ! (hit & (1 << index)))
            {
                _say(sentence(_monster(index).data().name, " got clear of it!"));
            }
        }

        _check_faints();
        break;
    }
    }
}

void boss::_let_go()
{
    _push(event_kind::release, 1 << _held);
    _say(sentence(_monster(_held).data().name, " got back to the beach!"));
    _held = -1;
}

void boss::_end_round()
{
    // the round it was dragged in doesn't count
    if(_held >= 0 && _last == big_move::undertow && ! _held_rounds)
    {
        _held_rounds = 1;
    }
    else if(_held >= 0)
    {
        bool broken = _dealt * 100 >= _max_hp * grip_break || _held_rounds >= grip_rounds;
        _hurt(_held, bn::max(_monster(_held).max_hp() / 8, 1));
        _push(event_kind::hp);
        _say(sentence(_monster(_held).data().name, " is being held under!"));
        ++_held_rounds;
        _check_faints();

        // nobody's left to pull it out, so it gets itself out
        if(_held >= 0 && (broken || _any_standing(_held) < 0))
        {
            _let_go();
        }
    }

    for(int index = 0; index < _members.size(); ++index)
    {
        const monster& m = _monster(index);

        if(_standing(index) && (m.status == data::status::burn || m.status == data::status::poison))
        {
            _hurt(index, bn::max(m.max_hp() / 8, 1));
            _show(index, move_fx::of(m.status),
                  sentence(m.data().name, m.status == data::status::burn ? " is hurt by its burn!" :
                                                                           " is hurt by poison!"));
            _push(event_kind::hp);
        }
    }

    _check_faints();

    if(_status != data::status::none && ! _under)
    {
        _show(itself, move_fx::of(_status), _status == data::status::burn ? "Deepcaller is hurt by its burn!" :
                                                                            "Deepcaller is hurt by poison!");
        _hurt_it(bn::max(_max_hp / boss_status_share, 1));
    }
}

// --- telling the party what to do ------------------------------------------------------------------------

void boss::_start_round()
{
    ++_round;
    _dealt = 0;
    _step = 0;

    for(member& m : _members)
    {
        m.braced = false;
    }

    _choose_after(-1);
}

bool boss::_can_choose(int index) const
{
    return _standing(index) && index != _held;
}

void boss::_choose_after(int index)
{
    for(int next = index + 1; next < _members.size(); ++next)
    {
        if(_can_choose(next))
        {
            _choosing = next;
            _open_action();
            return;
        }
    }

    _choosing = -1;
    _phase = phase::events;
}

void boss::_choose_before(int index)
{
    for(int previous = index - 1; previous >= 0; --previous)
    {
        if(_can_choose(previous))
        {
            plan& taken_back = _members[previous].next;

            if(taken_back.what == plan::kind::item)
            {
                ++state().bag[taken_back.index];
            }

            taken_back = plan();
            _choosing = previous;
            break;
        }
    }

    _open_action();
}

void boss::_open_action()
{
    const monster& m = _monster(_choosing);
    _phase = phase::action;
    bn::string<96> prompt = sentence("What will ", m.data().name, " do?\nHP ", bn::to_string<8>(m.hp));
    prompt.push_back('/');
    prompt.append(bn::to_string<8>(m.max_hp()));

    if(m.status != data::status::none)
    {
        prompt.push_back(' ');
        prompt.append(status_tag(m.status));
    }

    _text.set_line_width(prompt_width);
    _text.show(prompt, text_box::mode::hold);
    _menu.emplace(_layer, 18, message_y, 12, message_height, action_names, 2, true, _last_action);
}

void boss::_planned(const plan& chosen)
{
    _members[_choosing].next = chosen;
    _last_action = 0;
    _text.close();
    _choose_after(_choosing);
}

void boss::_tell(const bn::string_view& text)
{
    _text.show(text);
    _phase = phase::told;
}

void boss::_update_action()
{
    int chosen = _menu->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _menu.reset();
    _text.close();
    _text.reset_line_width();

    if(chosen == menu::cancelled)
    {
        _choose_before(_choosing);
        return;
    }

    _last_action = chosen;

    switch(chosen)
    {

    case 0:
        if(can_use_any(_monster(_choosing)))
        {
            _moves.emplace(_layer, message_y, _monster(_choosing), _members[_choosing].last_move);
            _phase = phase::moves;
        }
        else
        {
            _planned(plan{ plan::kind::move, -1, -1 });
        }

        break;

    case 1:
        _set_scene_visible(false);
        _bag.emplace(_layer);
        _phase = phase::bag;
        break;

    case 2:
        _planned(plan{ plan::kind::brace, -1, -1 });
        break;

    default:
        _tell("Your legs won't turn round. There's no running from this.");
        break;
    }
}

void boss::_update_bag()
{
    int chosen = _bag->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _bag.reset();

    if(chosen == menu::cancelled)
    {
        _set_scene_visible(true);
        _open_action();
        return;
    }

    switch(data::items[chosen].kind)
    {

    case data::use::capture:
        _set_scene_visible(true);
        _tell("You'd need a jar the size of the bay.");
        break;

    case data::use::repel:
        _set_scene_visible(true);
        _tell("That's no use in a battle.");
        break;

    default:
        _pending_item = chosen;
        _party.emplace(_layer, party_screen::mode::item);
        _phase = phase::item_target;
        break;
    }
}

void boss::_update_item_target()
{
    int chosen = _party->update();

    if(chosen == menu::waiting)
    {
        return;
    }

    _party.reset();
    _set_scene_visible(true);

    if(chosen == menu::cancelled)
    {
        _open_action();
        return;
    }

    monster copy = _monster(chosen);
    bn::string<64> message;

    if(! use_item(_pending_item, copy, message))
    {
        _tell(message);
        return;
    }

    // out of the bag now, so two of them can't both plan on the last one
    --state().bag[_pending_item];
    _planned(plan{ plan::kind::item, int8_t(_pending_item), int8_t(chosen) });
}

// --- the display -----------------------------------------------------------------------------------------

void boss::update()
{
    if(_done)
    {
        return;
    }

    ++_frame;
    // before the phase, so a line that follows another takes its place without the box blinking
    _text.update();

    switch(_phase)
    {

    case phase::fade_in:
        fade(1 - bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);

        if(_frame >= fade_frames)
        {
            _phase = phase::events;
        }

        break;

    case phase::events:
        _play();
        break;

    case phase::action:
        _update_action();
        break;

    case phase::moves:
    {
        int chosen = _moves->update();

        if(chosen == menu::waiting)
        {
            break;
        }

        _moves.reset();
        _layer.clear(0, message_y, screen_columns, message_height);

        if(chosen == menu::cancelled)
        {
            _open_action();
            break;
        }

        _members[_choosing].last_move = chosen;
        _planned(plan{ plan::kind::move, int8_t(chosen), -1 });
        break;
    }

    case phase::bag:
        _update_bag();
        break;

    case phase::item_target:
        _update_item_target();
        break;

    case phase::told:
        if(! _text.active())
        {
            _open_action();
        }

        break;

    case phase::fade_out:
        fade(bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);
        _done = _frame > fade_frames;
        break;

    default:
        break;
    }

    _place();
    _view.update();
    _layer.update();
}

void boss::_play()
{
    while(_next_event < _events.size())
    {
        if(! _play_event(_events[_next_event]))
        {
            return;
        }

        ++_next_event;
        _event_frame = 0;
    }

    _events.clear();
    _next_event = 0;
    _event_frame = 0;

    if(_phase == phase::events)
    {
        _advance();
    }
}

bool boss::_play_event(const event& current)
{
    int f = _event_frame++;

    switch(current.kind)
    {

    case event_kind::text:
    case event_kind::wait_text:
        if(f == 0)
        {
            _text.show(current.text, current.kind == event_kind::wait_text ? text_box::mode::wait :
                                     current.value == text_stays ? text_box::mode::hold : text_box::mode::timed);
            return false;
        }

        return current.value == text_stays ? _text.typed() : ! _text.active();

    case event_kind::effect:
    {
        if(f == 0)
        {
            // a move goes at the head; from the right of it, the other way round
            move_fx::spot user = _middle(current.who);
            _fx.emplace(current.value, user, head_middle, user.x > head_middle.x);
        }

        bool playing = _fx->update();

        // they come up from behind the message box for it
        if(current.who != itself)
        {
            _members[current.who].lift = playing ? bn::min(f * 2, choosing_lift) : 0;
        }

        _rumble = playing ? (_fx->shake() + _fx->quake()) / 2 : 0;
        _view.dim(playing ? _fx->dim() : bn::fixed(0));

        if(! playing)
        {
            _fx.reset();
        }

        return ! playing;
    }

    case event_kind::attack:
    {
        // a lunge up the beach at it, or a hop for a move that doesn't touch it
        int reach = f < 7 ? f : 14 - f;

        for(int index = 0; index < _members.size(); ++index)
        {
            if(current.who & (1 << index))
            {
                _members[index].lift = current.value ? bn::min(reach, 4) : reach * 2;
            }
        }

        return f >= 14;
    }

    case event_kind::hit:
    {
        bool visible = (f / 3) % 2 == 1 || f >= 18;

        if(f == 0 && current.who)
        {
            sfx::play(sfx::effect::hit);
        }

        for(int index = 0; index < _members.size(); ++index)
        {
            if((current.who & (1 << index)) && _members[index].sprite)
            {
                _members[index].sprite->set_visible(visible);
            }
        }

        return f >= 18;
    }

    case event_kind::faint:
        for(int index = 0; index < _members.size(); ++index)
        {
            if(current.who & (1 << index))
            {
                if(f == 0)
                {
                    sfx::cry(_monster(index).species, true);
                }

                _members[index].lift = -f * 4;

                if(f == 16)
                {
                    _members[index].sprite.reset();
                    _draw_bars();
                }
            }
        }

        return f >= 16;

    case event_kind::sound:
        sfx::play(sfx::effect(current.value));
        return true;

    case event_kind::drag:
    case event_kind::release:
        if(f == 0)
        {
            sfx::play(sfx::effect::splash);
        }

        for(int index = 0; index < _members.size(); ++index)
        {
            if(current.who & (1 << index))
            {
                _members[index].dragged = current.kind == event_kind::drag ? bn::min(f, drag_frames) :
                                                                             bn::max(drag_frames - f, 0);
            }
        }

        return f >= drag_frames;

    case event_kind::hp:
    {
        auto approach = [](int shown, int target, int max) {
            int step = bn::max(max / 48, 1);
            return shown < target ? bn::min(shown + step, target) : bn::max(shown - step, target);
        };

        _shown_hp = approach(_shown_hp, _hp, _max_hp / 3);
        bool there = _shown_hp == _hp;

        for(int index = 0; index < _members.size(); ++index)
        {
            member& m = _members[index];
            int target = _monster(index).hp;
            m.shown_hp = approach(m.shown_hp, target, _monster(index).max_hp());
            there = there && m.shown_hp == target;
        }

        _draw_bars();
        return there && f >= 8;
    }

    case event_kind::boss_hit:
        if(f == 0)
        {
            sfx::play(sfx::effect(current.value));
        }

        _view.flash(f < 12 && f % 6 < 3 ? bn::fixed(0.6) : bn::fixed(0));
        _rumble = f < 12 ? (f / 2 % 2 ? 1 : -1) : 0;
        return f >= 12;

    case event_kind::roar:
        if(f == 0)
        {
            _view.set_pose(_awake ? sleeper_view::pose::awake_roar : sleeper_view::pose::roar);
            bn::sound_items::sting_roar.play();
        }

        _rumble = f < roar_frames ? (f / 2 % 2 ? 2 : -2) : 0;

        if(f >= roar_frames)
        {
            _view.set_pose(_resting_pose());
            return true;
        }

        return false;

    case event_kind::sink:
    {
        if(f == 0)
        {
            _view.set_pose(_awake ? sleeper_view::pose::awake_dark : sleeper_view::pose::dark);
            sfx::play(sfx::effect::splash);
        }

        bn::fixed t = bn::fixed(bn::min(f, sink_frames)) / sink_frames;
        _sunk = sleeper_view::depth * t * t;
        _view.surface(1 - t);
        return f >= sink_frames;
    }

    case event_kind::surface:
    {
        if(f == 0)
        {
            sfx::play(sfx::effect::splash);
            bn::sound_items::sting_roar.play();
            _view.set_pose(_awake ? sleeper_view::pose::awake_roar : sleeper_view::pose::roar);
        }

        bn::fixed t = bn::fixed(bn::min(f, surface_frames)) / surface_frames;
        _sunk = sleeper_view::depth * (1 - t);
        _view.surface(t);
        _rumble = f < roar_frames ? (f / 2 % 2 ? 2 : -2) : 0;

        if(f >= roar_frames)
        {
            _view.set_pose(_resting_pose());
            return true;
        }

        return false;
    }

    case event_kind::glow:
    {
        if(f == 0)
        {
            // the lamp blazes while the red comes up
            _view.set_pose(current.value ? (_awake ? sleeper_view::pose::awake_roar : sleeper_view::pose::roar) :
                                           _resting_pose());
        }

        bn::fixed t = bn::fixed(bn::min(f, glow_frames)) / glow_frames;
        _view.glow(current.value ? t : 1 - t);
        return f >= glow_frames;
    }

    case event_kind::wave:
    {
        // it comes in off the sea, growing as it nears, and breaks over the whole beach
        const bn::sprite_item& item = current.value ? bn::sprite_items::red_wave : bn::sprite_items::wave;
        bool over = f >= wave_frames;
        int size = bn::min(f / 9, 2);
        int bottom = 112 + (f * f) / 24;

        for(int index = 0; index < _wave.size(); ++index)
        {
            bn::sprite_ptr& sprite = _wave[index];

            if(f == 0)
            {
                sprite.set_item(item);
            }

            sprite.set_tiles(item.tiles_item(), size);
            sprite.set_top_left_position(index * wave_size - 8, bottom - wave_size);
            sprite.set_visible(! over);
        }

        if(f == 0)
        {
            bn::sound_items::sting_rumble.play();
        }

        _rumble = over ? 0 : (f / 3 % 2 ? 1 : -1);
        return over;
    }

    case event_kind::wake:
        if(f == 0)
        {
            music::cut(music::track::awake);
            bn::sound_items::sting_rumble.play();
            _view.set_pose(sleeper_view::pose::awake);
        }

        _rumble = f < roar_frames ? (f / 3 % 2 ? 1 : -1) : 0;
        return f >= roar_frames;

    case event_kind::defeat:
    {
        if(f == 0)
        {
            _view.glow(0);
            _view.set_pose(sleeper_view::pose::awake_roar);
            bn::sound_items::sting_roar.play();
            music::play(music::track::none);
        }

        if(f < roar_frames)
        {
            _rumble = f / 2 % 2 ? 2 : -2;
            return false;
        }

        if(f == roar_frames)
        {
            _view.set_pose(sleeper_view::pose::dark);
        }

        bn::fixed t = bn::fixed(bn::min(f - roar_frames, defeat_frames)) / defeat_frames;
        _sunk = sleeper_view::depth * t;
        _view.surface(1 - t);
        _rumble = t < 1 ? f / 4 % 2 : 0;
        return t >= 1;
    }

    case event_kind::finish:
        _phase = phase::fade_out;
        _frame = 0;
        return true;

    default:
        return true;
    }
}

move_fx::spot boss::_middle(int who) const
{
    return who == itself ? head_middle :
                           move_fx::spot{ stand_x(who, _members.size()) + back_size / 2 - bn::display::width() / 2,
                                          member_middle_y };
}

sleeper_view::pose boss::_resting_pose() const
{
    return _awake ? sleeper_view::pose::awake : sleeper_view::pose::asleep;
}

void boss::_place()
{
    // it breathes, slowly
    bn::fixed breath = _sunk == 0 ? 1 + bn::degrees_lut_sin(bn::fixed((_frame * 2) % 360)) : bn::fixed(0);
    _view.place(_sunk + breath, _rumble);

    for(int index = 0; index < _members.size(); ++index)
    {
        member& m = _members[index];

        if(! m.sprite)
        {
            continue;
        }

        // they shift their weight, not all at once
        int idle = ((_frame + index * 20) / 40) % 2;
        int y = stand_y + idle - m.lift;

        if(index == _choosing)
        {
            y -= choosing_lift;
        }

        // out past the near sea's edge, then only what's above the water shows
        y += ((water_y - stand_y) * m.dragged) / drag_frames;
        m.sprite->set_bg_priority(m.dragged == drag_frames ? sleeper_view::water_priority :
                                                             sleeper_view::beach_priority);
        m.sprite->set_top_left_position(stand_x(index, _members.size()) + _rumble, y);
    }
}

void boss::_draw_bars()
{
    int count = _members.size();
    _layer.bar(boss_bar_x, boss_bar_y, boss_bar_width, _shown_hp, _max_hp, bar_kind::hp);

    for(int index = 0; index < count; ++index)
    {
        if(_members[index].sprite)
        {
            _layer.bar(bar_x(index, count), bar_y, bar_width, _members[index].shown_hp, _monster(index).max_hp(),
                       bar_kind::hp);
        }
        else
        {
            _layer.clear(bar_x(index, count), bar_y, bar_width, 1);
        }
    }
}

void boss::_set_scene_visible(bool visible)
{
    _view.set_visible(visible);

    for(member& m : _members)
    {
        if(m.sprite)
        {
            m.sprite->set_visible(visible);
        }
    }

    for(bn::sprite_ptr& letter : _name)
    {
        letter.set_visible(visible);
    }

    if(visible)
    {
        _draw_bars();
    }
}

}
