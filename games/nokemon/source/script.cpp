#include "script.h"

#include "actor.h"
#include "field.h"
#include "monster.h"
#include "nk_script_data.h"
#include "state.h"

namespace nk
{

namespace
{
    using script_data::op;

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
    _walker = -1;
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

    if(_walker >= 0)
    {
        actor* walker = _walker ? host.npc(_self) : &host.player();

        if(! walker)
        {
            _walker = -1;
            return true;
        }

        if(walker->moving())
        {
            return false;
        }

        if(_step < _steps.size())
        {
            walker->step(_steps[_step], 1);
            ++_step;
            return false;
        }

        _walker = -1;
    }

    return true;
}

void script::update(field& host)
{
    game_state& s = state();

    while(_pc >= 0 && _ready(host))
    {
        const uint8_t* code = script_data::code;
        auto instruction = op(code[_pc]);

        switch(instruction)
        {

        case op::end_:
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
            actor* who = code[_pc + 1] ? host.npc(_self) : &host.player();

            if(who)
            {
                who->face(direction(code[_pc + 2]));
            }

            _pc += 3;
            break;
        }

        case op::walk_:
        {
            int count = code[_pc + 2];
            _walker = code[_pc + 1];
            _steps.clear();

            for(int index = 0; index < count; ++index)
            {
                _steps.push_back(direction(code[_pc + 3 + index]));
            }

            _step = 0;
            _pc += 3 + count;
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
            host.hide_npc(_self);
            _pc += 1;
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
            _pc += 1;
            break;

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

        case op::shop_:
            host.open_shop(code[_pc + 1]);
            _saying = true;
            _pc += 2;
            break;

        case op::beaten_:
            _pc = s.beaten[code[_pc + 1]] ? u16(_pc + 2) : _pc + 4;
            break;

        default:
            BN_ERROR("Unknown script op: ", int(instruction));
            break;
        }
    }
}

}
