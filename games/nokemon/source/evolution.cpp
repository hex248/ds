#include "evolution.h"

#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_regular_bg_items_evolution_fog.h"
#include "bn_sprite_items_glint.h"
#include "bn_sprite_palettes.h"
#include "bn_string.h"

#include "music.h"
#include "nk_assets.h"
#include "sfx.h"
#include "state.h"

namespace nk
{

namespace
{
    // where it stands: centred, its feet on this row
    constexpr int monster_x = (240 - front_sprite::size) / 2;
    constexpr int feet_y = 108;
    constexpr int message_y = 15;
    constexpr int message_height = 5;
    constexpr int screen_columns = 30;
    // the fog behind it, so it's a dark shape on pale fog, and the glint on it
    constexpr int monster_priority = 1;
    constexpr int fog_priority = 2;
    constexpr int glint_priority = 1;
    constexpr int glint_z = -1;
    // the field's fog blend, put back afterwards
    constexpr bn::fixed field_alpha = 0.375;
    constexpr bn::fixed thick_alpha = 0.85;

    // the scene, in frames
    constexpr int fade_in_end = 24;
    constexpr int fog_end = 104;
    constexpr int glint_start = 72;
    constexpr int twitch_start = 130;
    constexpr int twitch_end = 330;
    constexpr int new_glint = 372;
    constexpr int reveal_start = 392;
    constexpr int reveal_end = 482;
    constexpr int fade_frames = 24;

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }

    [[nodiscard]] bn::fixed ramp(int frame, int from, int to)
    {
        if(frame <= from)
        {
            return 0;
        }

        if(frame >= to)
        {
            return 1;
        }

        return bn::fixed(frame - from) / (to - from);
    }

    [[nodiscard]] int top_of(int species)
    {
        return feet_y - data::monsters[species].front_bottom;
    }
}

evolution::evolution(int party_index) :
    _index(party_index),
    _from(state().party[party_index].species),
    _to(state().party[party_index].data().evolves_into),
    _layer(0, 0),
    _text(_layer, 0, message_y, screen_columns, message_height, true),
    _fog(bn::regular_bg_items::evolution_fog.create_bg(0, 0)),
    _monster(data::monsters[_from].front, monster_x, top_of(_from)),
    _glint(bn::sprite_items::glint.create_sprite(0, 0))
{
    fade(1);
    _fog.set_priority(fog_priority);
    _fog.set_blending_enabled(true);
    bn::blending::set_transparency_alpha(0);
    _monster.set_bg_priority(monster_priority);
    _glint.set_bg_priority(glint_priority);
    _glint.set_z_order(glint_z);
    _glint.set_visible(false);
    _place_glint(_from);
}

evolution::~evolution()
{
    bn::blending::set_transparency_alpha(field_alpha);
}

void evolution::update()
{
    ++_frame;
    _fog.set_x(_fog.x() + bn::fixed(1) / 4);

    switch(_phase)
    {

    case phase::scene:
        _animate();
        break;

    case phase::told:
    case phase::learn_told:
        if(! _text.active())
        {
            _offer_next();
        }

        break;

    case phase::learn_ask:
    case phase::learn_pick:
        _update_learn();
        break;

    case phase::fade_out:
        fade(bn::fixed(bn::min(_frame, fade_frames)) / fade_frames);

        if(_frame > fade_frames)
        {
            _phase = phase::done;
        }

        break;

    default:
        break;
    }

    _text.update();
    _layer.update();
}

void evolution::_animate()
{
    int f = _frame;
    fade(1 - ramp(f, 0, fade_in_end));

    // the fog thickens until it's only a shape in it, then thins away from the new one
    bn::fixed thick = ramp(f, fade_in_end, fog_end) - ramp(f, reveal_start, reveal_end);
    bn::blending::set_transparency_alpha(thick * thick_alpha);
    _monster.set_fade(assets::silhouette, thick);

    if(f < fog_end)
    {
        _monster.set_frame((f / 32) % 4 == 3 ? 1 : 0);
    }

    // the old glint, until the shape starts to change
    _glint.set_visible((f >= glint_start && f < twitch_start) || f >= new_glint);

    // it twitches between the two shapes, faster and faster, and settles on the new one
    if(f >= twitch_start && f < twitch_end)
    {
        int interval = bn::max(2, 36 - (f - twitch_start) / 6);
        _show_shape(((f - twitch_start) / interval) % 2 == 1);
    }
    else if(f == twitch_end)
    {
        _show_shape(true);
        monster& m = state().party[_index];
        int old_max = m.max_hp();
        m.species = uint8_t(_to);
        m.hp = uint16_t(m.hp + m.max_hp() - old_max);
        state().seen.set(_to, true);
        state().caught.set(_to, true);
    }

    if(f == new_glint)
    {
        bn::sound_items::sting_evolved.play();
        _place_glint(_to);
    }

    if(f >= reveal_end)
    {
        sfx::cry(_to);
        _monster.set_fade(assets::silhouette, 0);
        bn::string<96> told("The fog lifts. ");
        told.append(data::monsters[_from].name);
        told.append(" is ");
        told.append(data::monsters[_to].name);
        told.append(" now.");
        _text.show(told);
        _phase = phase::told;

        for(const data::learn& learn : state().party[_index].learnable_now())
        {
            if(! state().party[_index].knows(learn.move) && _learn_count < 4)
            {
                _learn[_learn_count++] = learn.move;
            }
        }
    }
}

void evolution::_show_shape(bool changed)
{
    if(changed == _changed)
    {
        return;
    }

    _changed = changed;
    int species = changed ? _to : _from;
    _monster.set_item(data::monsters[species].front);
    _monster.set_position(monster_x, top_of(species));
    _monster.set_fade(assets::silhouette, 1);
}

void evolution::_place_glint(int species)
{
    const data::monster_data& data = data::monsters[species];
    _glint.set_top_left_position(monster_x + data.glint_x - 3, top_of(species) + data.glint_y - 3);
}

void evolution::_offer_next()
{
    if(_learn_next >= _learn_count)
    {
        _phase = phase::fade_out;
        _frame = 0;
        return;
    }

    monster& m = state().party[_index];
    int move = _learn[_learn_next++];
    bn::string<96> line(m.data().name);

    if(m.learn(move))
    {
        line.append(" learned ");
        line.append(data::moves[move].name);
        line.append("!");
        _text.show(line);
        _phase = phase::learn_told;
        return;
    }

    _learn_next--;
    line.append(" wants to learn ");
    line.append(data::moves[move].name);
    line.append(". Forget a move to make room?");
    _text.show(line, text_box::mode::hold);
    _question.emplace(_layer, 29, message_y - 1);
    _phase = phase::learn_ask;
}

void evolution::_update_learn()
{
    monster& m = state().party[_index];
    int move = _learn[_learn_next];
    bn::string<96> line(m.data().name);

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
            line.append(": which move should it forget?");
            _text.show(line, text_box::mode::hold);
            _menu.emplace(_layer, 17, 4, 13, 10, bn::span<const bn::string_view>(names, max_moves + 1));
            _phase = phase::learn_pick;
            return;
        }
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
            line.append(" forgot ");
            line.append(data::moves[m.moves[slot]].name);
            line.append(" and learned ");
            line.append(data::moves[move].name);
            line.append("!");
            m.moves[slot] = int8_t(move);
            m.pp[slot] = data::moves[move].pp;
            ++_learn_next;
            _text.show(line);
            _phase = phase::learn_told;
            return;
        }
    }

    ++_learn_next;
    line.append(" didn't learn ");
    line.append(data::moves[move].name);
    line.append(".");
    _text.show(line);
    _phase = phase::learn_told;
}

}
