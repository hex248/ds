#include "script.h"

#include "clock.h"

#include "bn_math.h"

#include "actor.h"
#include "field.h"
#include "music.h"
#include "monster.h"
#include "nk_script_data.h"
#include "sfx.h"
#include "state.h"

namespace nk
{

namespace
{
    using script_data::op;

    // someone backing away stops this long between steps
    constexpr int back_pause = 14;
    // a startled "!" or "?" stays up this long
    constexpr int startle_frames = 50;

    [[nodiscard]] int u16(int at)
    {
        return script_data::code[at] | (script_data::code[at + 1] << 8);
    }
}

void script::start(int id, int self)
{
    _pc = script_data::starts[id];
    _self = self;
    _wait = 0;
    _saying = false;
    _asking = false;
    _walks.clear();
    _walking = false;
}

void script::resume(int position, int self)
{
    start(0, self);
    _pc = position;
}

bool script::_ready(field& host)
{
    if(host.warping() || host.battling())
    {
        return false;
    }

    if(_wait)
    {
        --_wait;
        return false;
    }

    if(_saying || _asking)
    {
        if(host.busy())
        {
            return false;
        }

        if(_asking && ! host.answer())
        {
            _pc = _no;
        }

        _saying = false;
        _asking = false;
    }

    if(_walking)
    {
        if(! _walks.empty())
        {
            return false;
        }

        _walking = false;
    }

    return true;
}

int script::_npc_index(field& host, int who) const
{
    return who == 1 ? _self : host.find_npc(who);
}

actor* script::_actor(field& host, int who) const
{
    return who == 0 ? &host.player() : host.npc(_npc_index(host, who));
}

void script::_update_walks(field& host)
{
    if(host.warping() || host.battling())
    {
        return;
    }

    for(int index = 0; index < _walks.size();)
    {
        walk& w = _walks[index];
        actor* walker = _actor(host, w.who);

        if(walker && walker->moving())
        {
            ++index;
        }
        else if(walker && w.step < w.steps.size())
        {
            if(w.pause)
            {
                --w.pause;
            }
            else
            {
                if(w.back)
                {
                    walker->step_back(w.steps[w.step], 1);
                    w.pause = back_pause;
                }
                else
                {
                    walker->step(w.steps[w.step], 1);
                }

                ++w.step;
            }

            ++index;
        }
        else
        {
            _walks.erase(_walks.begin() + index);
        }
    }
}

void script::update(field& host)
{
    game_state& s = state();
    _update_walks(host);

    while(_pc >= 0 && _ready(host))
    {
        const uint8_t* code = script_data::code;
        auto instruction = op(code[_pc]);

        switch(instruction)
        {

        case op::end_:
            // moves still going finish first
            if(! _walks.empty())
            {
                _walking = true;
                break;
            }

            _pc = -1;
            break;

        case op::say_:
            host.say(script_data::strings[u16(_pc + 1)]);
            _saying = true;
            _pc += 3;
            break;

        case op::face_:
            if(actor* self = host.npc(_self))
            {
                self->face(opposite(host.player().facing()));
            }

            _pc += 1;
            break;

        case op::look_:
        {
            if(actor* who = _actor(host, code[_pc + 1]))
            {
                who->face(direction(code[_pc + 2]));
            }

            _pc += 3;
            break;
        }

        case op::back_:
        case op::walk_:
        case op::move_:
        {
            int count = code[_pc + 2];
            walk w{ code[_pc + 1], {}, 0 };

            for(int index = 0; index < count; ++index)
            {
                w.steps.push_back(direction(code[_pc + 3 + index]));
            }

            w.back = instruction == op::back_;
            _walks.push_back(bn::move(w));
            _walking = instruction == op::walk_;
            _pc += 3 + count;

            // the first steps start now, together
            if(_walking)
            {
                _update_walks(host);
            }

            break;
        }

        case op::set_:
            s.flags.set(u16(_pc + 1), true);
            _pc += 3;
            break;

        case op::clear_:
            s.flags.set(u16(_pc + 1), false);
            _pc += 3;
            break;

        case op::if_:
            _pc = s.flags[u16(_pc + 1)] ? u16(_pc + 3) : _pc + 5;
            break;

        case op::unless_:
            _pc = s.flags[u16(_pc + 1)] ? _pc + 5 : u16(_pc + 3);
            break;

        case op::goto_:
            _pc = u16(_pc + 1);
            break;

        case op::wait_:
            _wait = u16(_pc + 1);
            _pc += 3;
            break;

        case op::warp_:
            host.warp(code[_pc + 1], code[_pc + 2]);
            _pc += 3;
            break;

        case op::hide_:
            host.hide_npc(_npc_index(host, code[_pc + 1]));
            _pc += 2;
            break;

        case op::show_:
            host.show_npc(code[_pc + 1]);
            _pc += 2;
            break;

        case op::fadeout_:
            _wait = code[_pc + 1];
            host.fade_out(_wait);
            _pc += 2;
            break;

        case op::fadein_:
            _wait = code[_pc + 1];
            host.fade_in(_wait);
            _pc += 2;
            break;

        case op::pan_:
            _wait = code[_pc + 3];
            host.pan(int8_t(code[_pc + 1]), int8_t(code[_pc + 2]), _wait);
            _pc += 4;
            break;

        case op::shake_:
            _wait = code[_pc + 1];
            host.shake(_wait);
            _pc += 2;
            break;

        case op::rise_:
            _pc += 3;
            host.start_rising(script_data::strings[u16(_pc - 2)]);
            break;

        case op::music_:
        {
            int song = code[_pc + 1];
            _pc += 2;

            if(song)
            {
                // none, then the songs
                host.set_music(music::track(song - 2));
            }
            else
            {
                host.reset_music();
            }

            break;
        }

        case op::sting_:
            music::stings[code[_pc + 1]].play();
            _pc += 2;
            break;

        case op::dress_:
            host.dress_npc(code[_pc + 1], code[_pc + 2]);
            _pc += 3;
            break;

        case op::credits_:
            ++_pc;
            host.start_ending();
            break;

        case op::boss_:
            ++_pc;
            host.start_boss();
            break;

        case op::startle_:
        {
            int count = code[_pc + 2];

            for(int index = 0; index < count; ++index)
            {
                if(actor* who = _actor(host, code[_pc + 3 + index]))
                {
                    host.startle(*who, code[_pc + 1]);
                }
            }

            _wait = startle_frames;
            _pc += 3 + count;
            break;
        }

        case op::sleeper_:
            host.show_sleeper(code[_pc + 1], code[_pc + 2]);
            _pc += 3;
            break;

        case op::setvar_:
            s.vars[code[_pc + 1]] = int16_t(u16(_pc + 2));
            _pc += 4;
            break;

        case op::addvar_:
            s.vars[code[_pc + 1]] = int16_t(s.vars[code[_pc + 1]] + int16_t(u16(_pc + 2)));
            _pc += 4;
            break;

        case op::ifvar_:
        {
            int value = s.vars[code[_pc + 1]];
            int other = int16_t(u16(_pc + 3));
            int cmp = code[_pc + 2];
            bool yes = cmp == 0 ? value == other : cmp == 1 ? value < other : value >= other;
            _pc = yes ? u16(_pc + 5) : _pc + 7;
            break;
        }

        case op::heal_:
            heal_party();
            sfx::play(sfx::effect::rest);
            _pc += 1;
            break;

        case op::wakehere_:
        {
            s.wake_map = s.map;
            s.wake_x = s.x;
            s.wake_y = s.y;
            s.wake_facing = s.facing;
            _pc += 1;
            break;
        }

        case op::box_:
            host.open_box();
            _saying = true;
            _pc += 1;
            break;

        case op::givemon_:
            add_monster(make_monster(code[_pc + 1], code[_pc + 2]));
            _pc += 3;
            break;

        case op::giveitem_:
            s.bag[code[_pc + 1]] = uint8_t(bn::min(s.bag[code[_pc + 1]] + code[_pc + 2], 99));
            sfx::play(sfx::effect::item);
            _pc += 3;
            break;

        case op::ask_:
            host.ask(script_data::strings[u16(_pc + 1)]);
            _no = u16(_pc + 3);
            _asking = true;
            _pc += 5;
            break;

        case op::battle_:
            _pc += 2;
            host.start_battle(code[_pc - 1]);
            break;

        case op::wildbattle_:
            _pc += 3;
            host.start_wild_battle(code[_pc - 2], code[_pc - 1]);
            break;

        case op::caught_:
            _pc = last_battle_caught ? u16(_pc + 1) : _pc + 3;
            break;

        case op::won_:
            _pc = last_battle_won ? u16(_pc + 1) : _pc + 3;
            break;

        case op::ifcandles_:
            _pc = host.candles_lit() ? u16(_pc + 1) : _pc + 3;
            break;

        case op::ifnight_:
            _pc = clock::darkness() >= clock::darkest / 2 ? u16(_pc + 1) : _pc + 3;
            break;

        case op::iflowtide_:
            _pc = clock::low_tide() ? u16(_pc + 1) : _pc + 3;
            break;

        case op::shop_:
            host.open_shop(code[_pc + 1]);
            _saying = true;
            _pc += 2;
            break;

        case op::walkto_:
        {
            walk w{ code[_pc + 1], {}, 0 };

            if(actor* walker = _actor(host, w.who))
            {
                int dx = code[_pc + 2] - walker->x();
                int dy = code[_pc + 3] - walker->y();

                for(int step = 0; step < bn::abs(dy) && ! w.steps.full(); ++step)
                {
                    w.steps.push_back(dy > 0 ? direction::down : direction::up);
                }

                for(int step = 0; step < bn::abs(dx) && ! w.steps.full(); ++step)
                {
                    w.steps.push_back(dx > 0 ? direction::right : direction::left);
                }
            }

            _walks.push_back(bn::move(w));
            _walking = true;
            _pc += 4;
            _update_walks(host);
            break;
        }

        case op::showmon_:
            host.show_monster(code[_pc + 1]);
            _pc += 2;
            break;

        case op::hidemon_:
            host.hide_monster();
            _pc += 1;
            break;

        case op::beaten_:
            _pc = s.has_beaten(code[_pc + 1]) ? u16(_pc + 2) : _pc + 4;
            break;

        default:
            BN_ERROR("Unknown script op: ", int(instruction));
            break;
        }
    }
}

}
