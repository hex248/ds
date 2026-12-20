#include "field.h"

#include "bn_bg_palette_ptr.h"
#include "bn_bg_palettes.h"
#include "bn_keypad.h"
#include "bn_regular_bg_items_fog.h"
#include "bn_sprite_items_glow.h"
#include "bn_sprite_palettes.h"

#include "clock.h"
#include "daylight.h"
#include "nk_assets.h"
#include "nk_maps.h"
#include "nk_script_data.h"
#include "state.h"

namespace nk
{

namespace
{
    constexpr int tile = 16;
    constexpr int walk_speed = 1;
    constexpr int run_speed = 2;
    constexpr int turn_frames = 6;
    // the player's feet tile sits here on screen, as in gen 3
    constexpr int screen_x = 112;
    constexpr int screen_y = 64;
    // layers, front to back: ui 0, over 1, actors and fog 2, ground 3
    constexpr int over_priority = 1;
    constexpr int fog_priority = 2;
    constexpr int ground_priority = 3;
    // the fog drifts east, an eighth of a pixel a frame; its pattern repeats every 256px
    constexpr bn::fixed fog_speed = bn::fixed(1) / 8;
    constexpr int fog_wrap = 256;
    // lights glow behind the actors, and only once it's properly dark
    constexpr int glow_size = 64;
    constexpr int glow_z = 32000;
    constexpr int glow_darkness = clock::darkest / 2;
    // a warp fades out then in, this many frames each way
    constexpr int fade_frames = 12;
    // idle npcs act every so often
    constexpr int idle_min = 60;
    constexpr int idle_range = 120;

    [[nodiscard]] bool held_direction(direction& result)
    {
        // a direction pressed this frame wins over one still held
        constexpr bn::keypad::key_type keys[] = {
            bn::keypad::key_type::DOWN, bn::keypad::key_type::UP, bn::keypad::key_type::LEFT, bn::keypad::key_type::RIGHT
        };

        for(int index = 0; index < 4; ++index)
        {
            if(bn::keypad::pressed(keys[index]))
            {
                result = direction(index);
                return true;
            }
        }

        for(int index = 0; index < 4; ++index)
        {
            if(bn::keypad::held(keys[index]))
            {
                result = direction(index);
                return true;
            }
        }

        return false;
    }

    [[nodiscard]] bool walkable(behaviour b)
    {
        return b == behaviour::walk || b == behaviour::grass;
    }

    [[nodiscard]] bool shown(const npc_data& data)
    {
        const game_state& s = state();

        if(data.show_if >= 0 && ! s.flags[data.show_if])
        {
            return false;
        }

        return data.hide_if < 0 || ! s.flags[data.hide_if];
    }
}

field::field() :
    _camera(bn::camera_ptr::create(0, 0)),
    _fog(bn::regular_bg_items::fog.create_bg(0, 0)),
    _player(*assets::characters[0], assets::character_nights[0], maps::start.x, maps::start.y, direction::down,
            _camera)
{
    _fog.set_camera(_camera);
    _fog.set_priority(fog_priority);
    _fog.set_blending_enabled(true);
    _load(maps::start.map);
    _follow();
}

const map_data& field::_data() const
{
    return maps::all[_map];
}

void field::say(const char* text)
{
    _text.show(text);
}

actor* field::npc(int index)
{
    if(index < 0 || index >= _npcs.size() || _npcs[index].gone)
    {
        return nullptr;
    }

    return &_npcs[index].body;
}

void field::hide_npc(int index)
{
    if(actor* body = npc(index))
    {
        body->set_visible(false);
        _npcs[index].gone = true;
    }
}

void field::warp(int map, int warp)
{
    _warp_map = map;
    _warp_index = warp;
    _fade = 1;
}

void field::_load(int map)
{
    _map = map;
    const map_data& data = _data();

    // the old layers go first: their tiles and the 8bpp palette are needed for the new ones
    _over.reset();
    _ground.reset();
    _ground = data.ground.create_bg(0, 0);
    _ground->set_camera(_camera);
    _ground->set_priority(ground_priority);
    _ground->set_top_left_position(-maps::margin * tile, -maps::margin * tile);

    if(data.over)
    {
        _over = data.over->create_bg(0, 0);
        _over->set_camera(_camera);
        _over->set_priority(over_priority);
        _over->set_top_left_position(-maps::margin * tile, -maps::margin * tile);
    }

    _npcs.clear();

    for(const npc_data& npc : data.npcs)
    {
        _npcs.push_back(npc_state{
            actor(*assets::characters[npc.sprite], assets::character_nights[npc.sprite], npc.x, npc.y, npc.facing,
                  _camera),
            &npc, idle_min + _random.get_int(idle_range), false });
        npc_state& added = _npcs.back();

        if(! shown(npc))
        {
            added.body.set_visible(false);
            added.gone = true;
        }
    }

    _glows.clear();

    for(const light_data& light : data.lights)
    {
        bn::sprite_ptr glow = bn::sprite_items::glow.create_sprite(0, 0);
        glow.set_camera(_camera);
        glow.set_top_left_position(light.x - glow_size / 2, light.y - glow_size / 2);
        glow.set_bg_priority(fog_priority);
        glow.set_z_order(glow_z);
        glow.set_blending_enabled(true);
        glow.set_visible(false);
        _glows.push_back(bn::move(glow));
    }

    _fog.set_visible(! data.indoor);
    _darkness = -1;

    if(data.name && data.name != _shown_name)
    {
        _shown_name = data.name;
        _popup.reset();
        _popup.emplace(data.name);
    }
}

void field::_arrive(int map, int x, int y, direction facing)
{
    if(map != _map)
    {
        _load(map);
    }

    _player.place(x, y);
    _player.face(facing);
}

behaviour field::_behaviour_at(int x, int y) const
{
    const map_data& data = _data();

    if(x >= 0 && y >= 0 && x < data.width && y < data.height)
    {
        return data.behaviours[y * data.width + x];
    }

    // past an edge: the connected map's tile, if it joins there
    const connection_data* link = nullptr;
    int nx = 0;
    int ny = 0;

    if(y < 0 && x >= 0 && x < data.width)
    {
        link = &data.north;
    }
    else if(y >= data.height && x >= 0 && x < data.width)
    {
        link = &data.south;
    }
    else if(x < 0 && y >= 0 && y < data.height)
    {
        link = &data.west;
    }
    else if(x >= data.width && y >= 0 && y < data.height)
    {
        link = &data.east;
    }

    if(! link || link->map < 0)
    {
        return behaviour::solid;
    }

    const map_data& other = maps::all[link->map];

    if(link == &data.north || link == &data.south)
    {
        nx = x - link->offset;
        ny = link == &data.north ? other.height + y : y - data.height;
    }
    else
    {
        ny = y - link->offset;
        nx = link == &data.west ? other.width + x : x - data.width;
    }

    if(nx < 0 || ny < 0 || nx >= other.width || ny >= other.height)
    {
        return behaviour::solid;
    }

    return other.behaviours[ny * other.width + nx];
}

bool field::_free(int x, int y) const
{
    if(! walkable(_behaviour_at(x, y)))
    {
        return false;
    }

    for(const npc_state& npc : _npcs)
    {
        if(! npc.gone && npc.body.occupies(x, y))
        {
            return false;
        }
    }

    return true;
}

const warp_data* field::_warp_at(int x, int y) const
{
    for(const warp_data& warp : _data().warps)
    {
        if(warp.x == x && warp.y == y)
        {
            return &warp;
        }
    }

    return nullptr;
}

void field::update()
{
    _update_fade();

    if(! _fade)
    {
        if(_script.running())
        {
            _script.update(*this);
        }
        else if(! _text.active())
        {
            _control();
            _move_npcs();
        }
    }

    _text.update();

    if(_player.update())
    {
        _stepped();
    }

    for(npc_state& npc : _npcs)
    {
        npc.body.update();
    }

    if(_popup)
    {
        _popup->update();

        if(_popup->done())
        {
            _popup.reset();
        }
    }

    _fog_drift += fog_speed;

    if(_fog_drift >= fog_wrap)
    {
        _fog_drift -= fog_wrap;
    }

    _update_daylight();
    _follow();
}

void field::_control()
{
    if(_player.moving())
    {
        return;
    }

    if(bn::keypad::a_pressed())
    {
        _interact();

        if(_script.running())
        {
            return;
        }
    }

    direction wanted;

    if(! held_direction(wanted))
    {
        _turn_delay = 0;
        return;
    }

    if(wanted != _player.facing())
    {
        _player.face(wanted);
        _turn_delay = turn_frames;
    }
    else if(_turn_delay)
    {
        --_turn_delay;
    }
    else
    {
        _try_step(wanted);
    }
}

void field::_try_step(direction facing)
{
    offset step = step_of(facing);
    int x = _player.x() + step.x;
    int y = _player.y() + step.y;

    if(const warp_data* warp = _warp_at(x, y))
    {
        field::warp(warp->map, warp->warp);
        return;
    }

    behaviour ahead = _behaviour_at(x, y);

    if(ahead == behaviour::ledge_down && facing == direction::down)
    {
        if(_free(x, y + 1))
        {
            _player.hop(facing);
        }

        return;
    }

    if(_free(x, y))
    {
        _player.step(facing, bn::keypad::b_held() ? run_speed : walk_speed);
    }
}

void field::_interact()
{
    offset step = step_of(_player.facing());
    int x = _player.x() + step.x;
    int y = _player.y() + step.y;

    // across a counter, whoever's behind it
    for(int reach = 0; reach < 2; ++reach)
    {
        for(int index = 0, count = _npcs.size(); index < count; ++index)
        {
            const npc_state& npc = _npcs[index];

            if(! npc.gone && ! npc.body.moving() && npc.body.occupies(x, y) && npc.data->script >= 0)
            {
                _script.start(npc.data->script, index);
                return;
            }
        }

        for(const sign_data& sign : _data().signs)
        {
            if(sign.x == x && sign.y == y)
            {
                _script.start(sign.script, -1);
                return;
            }
        }

        if(_behaviour_at(x, y) != behaviour::counter)
        {
            return;
        }

        x += step.x;
        y += step.y;
    }
}

void field::_stepped()
{
    const map_data& data = _data();
    int x = _player.x();
    int y = _player.y();

    if(x < 0 || y < 0 || x >= data.width || y >= data.height)
    {
        _cross();
        return;
    }

    if(_script.running())
    {
        return;
    }

    for(const trigger_data& trigger : data.triggers)
    {
        if(x >= trigger.x && y >= trigger.y && x < trigger.x + trigger.width && y < trigger.y + trigger.height &&
           (trigger.unless < 0 || ! state().flags[trigger.unless]))
        {
            _script.start(trigger.script, -1);
            return;
        }
    }
}

void field::_cross()
{
    const map_data& data = _data();
    int x = _player.x();
    int y = _player.y();
    int map;

    if(y < 0)
    {
        map = data.north.map;
        x -= data.north.offset;
        y += maps::all[map].height;
    }
    else if(y >= data.height)
    {
        map = data.south.map;
        x -= data.south.offset;
        y -= data.height;
    }
    else if(x < 0)
    {
        map = data.west.map;
        y -= data.west.offset;
        x += maps::all[map].width;
    }
    else
    {
        map = data.east.map;
        y -= data.east.offset;
        x -= data.width;
    }

    _arrive(map, x, y, _player.facing());
}

void field::_move_npcs()
{
    for(npc_state& npc : _npcs)
    {
        if(npc.gone || npc.data->move == movement::still || npc.body.moving() || --npc.timer > 0)
        {
            continue;
        }

        npc.timer = idle_min + _random.get_int(idle_range);
        auto facing = direction(_random.get_int(4));

        if(npc.data->move == movement::look)
        {
            npc.body.face(facing);
            continue;
        }

        // wander: a step, staying within a tile of where it belongs
        offset step = step_of(facing);
        int x = npc.body.x() + step.x;
        int y = npc.body.y() + step.y;
        int dx = x - npc.data->x;
        int dy = y - npc.data->y;

        if(dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1 && _free(x, y) && ! _player.occupies(x, y))
        {
            npc.body.step(facing, walk_speed);
        }
        else
        {
            npc.body.face(facing);
        }
    }
}

void field::_update_fade()
{
    if(! _fade)
    {
        return;
    }

    if(_fade == fade_frames)
    {
        const warp_data& dest = maps::all[_warp_map].warps[_warp_index];
        offset out = step_of(dest.exit);
        _arrive(_warp_map, dest.x + out.x, dest.y + out.y, dest.exit);
        _follow();
    }

    int intensity = _fade <= fade_frames ? _fade : fade_frames * 2 - _fade;
    bn::fixed fade = bn::fixed(intensity) / fade_frames;
    bn::bg_palettes::set_fade(bn::color(0, 0, 0), fade);
    bn::sprite_palettes::set_fade(bn::color(0, 0, 0), fade);

    if(++_fade > fade_frames * 2)
    {
        _fade = 0;
    }
}

void field::_update_daylight()
{
    const map_data& data = _data();
    int darkness = data.indoor ? 0 : clock::darkness();
    _player.set_darkness(darkness);

    for(npc_state& npc : _npcs)
    {
        npc.body.set_darkness(darkness);
    }

    if(darkness == _darkness)
    {
        return;
    }

    _darkness = darkness;
    bn::bg_palette_ptr ground = _ground->palette();
    daylight::tint(ground, data.ground.palette_item().colors_ref(), data.night, darkness);
    bn::bg_palette_ptr fog = _fog.palette();
    daylight::tint(fog, bn::regular_bg_items::fog.palette_item().colors_ref(), assets::fog_night, darkness);

    for(bn::sprite_ptr& glow : _glows)
    {
        glow.set_visible(darkness >= glow_darkness);
    }
}

void field::_follow()
{
    _camera.set_position(_player.pixel_x() - screen_x, _player.pixel_y() - screen_y);
    _fog.set_top_left_position(_fog_drift, 0);
}

}
