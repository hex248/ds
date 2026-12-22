#include "field.h"

#include "bn_bg_palette_item.h"
#include "bn_bpp_mode.h"
#include "bn_bg_palette_ptr.h"
#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_display.h"
#include "bn_keypad.h"
#include "bn_rect_window.h"
#include "bn_regular_bg_items_fog.h"
#include "bn_sprite_items_emote.h"
#include "bn_sprite_items_flame.h"
#include "bn_math.h"
#include "bn_sprite_items_beam.h"
#include "bn_sprite_items_glow.h"
#include "bn_sprite_items_light.h"
#include "bn_sprite_items_sleeper.h"
#include "bn_sprite_palettes.h"
#include "bn_window.h"

#include "clock.h"
#include "daylight.h"
#include "nk_assets.h"
#include "nk_maps.h"
#include "nk_script_data.h"
#include "rng.h"
#include "save.h"
#include "sfx.h"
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
    // the water between a map's two states: how long each painting of it shows
    constexpr int tide_stage_frames = 45;
    constexpr int pump_stage_frames = 16;
    // the beam going round in the lighthouse's lantern room, from the middle of its lens
    constexpr int beam_x = 88;
    constexpr int beam_y = 46;
    constexpr int screen_centre_x = 120;
    constexpr int screen_centre_y = 80;
    constexpr int beam_frames = 420;
    constexpr int glow_z = 32000;
    constexpr int glow_darkness = clock::darkest / 2;
    // a warp fades out then in, this many frames each way
    constexpr int fade_frames = 12;
    // idle npcs act every so often
    constexpr int idle_min = 60;
    constexpr int idle_range = 120;
    // the ui layer's grid sits 4px in and 2px down, under the text box (tiles 0, 14, 29 by 5)
    constexpr int ui_x = 4;
    constexpr int ui_y = 2;
    // a wild encounter: two white flashes, then a fade to black
    constexpr int flash_frames = 8;
    constexpr int flashes_end = flash_frames * 4;
    constexpr int transition_end = flashes_end + 24;
    // gen 3's odds per step in grass: rate * 16 in 2880
    constexpr int encounter_scale = 16;
    constexpr int encounter_range = 2880;

    // the surf steps every so many frames
    constexpr int surf_frames = 14;

    // a dark area's cells, and how near black they fade
    constexpr int tile_size = 16;
    constexpr bn::fixed dark_fade = 0.875;
    // a candlelit map: how far each light reaches (the light disc is 64 px across), squared in cells, and
    // the flame's flicker
    constexpr bn::fixed candle_scale = 2;
    constexpr bn::fixed player_light_scale = 0.75;
    constexpr int candle_reach = 12;
    constexpr int player_reach = 2;
    constexpr int flicker_frames = 8;
    constexpr int flame_z = -32000;

    // the candles lit on the map the player is on, kept while the field is freed for a battle; another
    // map puts them out
    struct
    {
        int map = -1;
        uint8_t lit = 0;
    } candles;

    // a trainer's "!" shows this long before they walk up
    constexpr int emote_frames = 40;

    constexpr bn::string_view start_names[] = { "Dex", "Party", "Bag", "Save", "Close" };

    // a script stopped by a trainer battle, kept while the field is freed for it: where it carries on,
    // whose it is, and where everyone on the map stood (a trainer after walking up, a story's people)
    struct suspended_script
    {
        struct place
        {
            int8_t x;
            int8_t y;
            direction facing;
            bool gone;
        };

        int position = -1;
        int self = -1;
        bn::vector<place, 24> npcs;
        // the view and the sea, as a scene left them
        int pan_x = 0;
        int pan_y = 0;
        int sleeper_x = 0;
        int sleeper_y = 0;
        bn::optional<music::track> song;
    };

    suspended_script suspended;

    // where the game state says the player is, or the new game's start
    [[nodiscard]] int start_map()
    {
        return state().map >= 0 ? state().map : maps::start.map;
    }

    [[nodiscard]] int start_x()
    {
        return state().map >= 0 ? state().x : maps::start.x;
    }

    [[nodiscard]] int start_y()
    {
        return state().map >= 0 ? state().y : maps::start.y;
    }

    [[nodiscard]] direction start_facing()
    {
        return state().map >= 0 ? state().facing : direction::down;
    }

    void fade(bn::color color, bn::fixed amount)
    {
        bn::bg_palettes::set_fade(color, amount);
        bn::sprite_palettes::set_fade(color, amount);
    }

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
        return b == behaviour::walk || b == behaviour::grass || b == behaviour::pool || b == behaviour::slide ||
               b == behaviour::meadow;
    }

    [[nodiscard]] bool shown(const npc_data& data)
    {
        const game_state& s = state();

        if(data.show_if == -2 || (s.flags[script_data::flag::world_empty] && ! data.remains))
        {
            return false;
        }

        if(data.show_if >= 0 && ! s.flags[data.show_if])
        {
            return false;
        }

        return data.hide_if < 0 || ! s.flags[data.hide_if];
    }
}

field::field(bool returning, bool resuming) :
    _camera(bn::camera_ptr::create(0, 0)),
    _fog(bn::regular_bg_items::fog.create_bg(0, 0)),
    _ui(ui_x, ui_y),
    _text(_ui, 0, 14, 29, 5),
    _player(*assets::characters[0], assets::character_nights[0], start_x(), start_y(), start_facing(), _camera)
{
    _fog.set_camera(_camera);
    _fog.set_priority(fog_priority);
    _fog.set_blending_enabled(true);
    int map = start_map();

    if(returning)
    {
        _shown_name = maps::all[map].name;
        _fade_in = fade_frames;
        fade(bn::color(0, 0, 0), 1);
    }

    _load(map);

    if(resuming && suspended.position >= 0)
    {
        for(int index = 0; index < suspended.npcs.size() && index < _npcs.size(); ++index)
        {
            const suspended_script::place& was = suspended.npcs[index];
            _npcs[index].body.place(was.x, was.y);
            _npcs[index].body.face(was.facing);

            if(was.gone)
            {
                hide_npc(index);
            }
        }

        _pan_x = _pan_to_x = suspended.pan_x;
        _pan_y = _pan_to_y = suspended.pan_y;

        if(suspended.sleeper_y)
        {
            show_sleeper(suspended.sleeper_x, suspended.sleeper_y);
        }

        _script_song = suspended.song;
        _script.resume(suspended.position, suspended.self);
    }

    suspended = suspended_script();
    _follow();
}

field::~field()
{
    _show_candlelight(false);

    // the dark's window and fade go with it
    if(_dark_shown)
    {
        bn::window::outside().set_show_blending(true);
        bn::rect_window::internal().set_boundaries(0, 0, 0, 0);
        bn::blending::set_fade_alpha(0);
        bn::blending::set_transparency_alpha(_saved_alpha);
    }
}

void field::_find_surf()
{
    _surf_slots.clear();
    _surf_phases.clear();
    bn::span<const bn::color> day = maps::palettes[_palette_index].day;

    for(int index = 0; index < day.size() && ! _surf_slots.full(); ++index)
    {
        for(int phase = 0; phase < 3; ++phase)
        {
            if(day[index] == maps::surf[phase])
            {
                _surf_slots.push_back(int16_t(index));
                _surf_phases.push_back(int8_t(phase));
            }
        }
    }

    _darkness = -1;
}

void field::_update_surf()
{
    // the three foam colours deal round, so the brightest laps out from the shore and back
    if(_surf_slots.empty() || ++_surf_frame % surf_frames)
    {
        return;
    }

    int step = (_surf_frame / surf_frames) % 4;
    // out and back: 0, 1, 2, 1
    int shift = step == 3 ? 1 : step;

    for(int index = 0; index < _surf_slots.size(); ++index)
    {
        _palette->set_color(_surf_slots[index], _surf_tinted[(_surf_phases[index] + shift) % 3]);
    }
}

bool field::_in_dark(int x, int y) const
{
    return x >= _dark[0] && y >= _dark[1] && x < _dark[2] && y < _dark[3];
}

bool field::candles_lit() const
{
    int count = _data().candles.size();
    return count && candles.lit == (1 << count) - 1;
}

bool field::_in_light(int x, int y) const
{
    const map_data& data = _data();

    if(! data.candlelit)
    {
        return true;
    }

    int dx = x - _player.x();
    int dy = y - _player.y();

    if(dx * dx + dy * dy <= player_reach)
    {
        return true;
    }

    for(int index = 0; index < data.candles.size(); ++index)
    {
        if(candles.lit & (1 << index))
        {
            dx = x - data.candles[index].x;
            dy = y - data.candles[index].y;

            if(dx * dx + dy * dy <= candle_reach)
            {
                return true;
            }
        }
    }

    return false;
}

void field::_load_candles()
{
    _player_light.reset();
    _candle_lights.clear();
    _flames.clear();

    if(candles.map != _map)
    {
        candles.map = _map;
        candles.lit = 0;
    }

    const map_data& data = _data();
    _show_candlelight(data.candlelit);

    if(! data.candlelit)
    {
        return;
    }

    bn::sprite_ptr light = bn::sprite_items::light.create_sprite(0, 0);
    light.set_camera(_camera);
    light.set_window_enabled(true);
    light.set_scale(player_light_scale);
    _player_light = bn::move(light);

    for(int index = 0; index < data.candles.size(); ++index)
    {
        if(candles.lit & (1 << index))
        {
            _light_candle(index);
        }
    }
}

void field::_light_candle(int index)
{
    const candle_data& candle = _data().candles[index];
    candles.lit |= uint8_t(1 << index);
    int x = candle.x * tile_size + tile_size / 2;
    int y = candle.y * tile_size + tile_size / 2;
    x -= bn::display::width() / 2;
    y -= bn::display::height() / 2;

    bn::sprite_ptr light = bn::sprite_items::light.create_sprite(x, y);
    light.set_camera(_camera);
    light.set_window_enabled(true);
    light.set_scale(candle_scale);
    _candle_lights.push_back(bn::move(light));

    // on the stand's top, which the painter draws a cell up from its foot
    bn::sprite_ptr flame = bn::sprite_items::flame.create_sprite(x, y - tile_size - 4);
    flame.set_camera(_camera);
    flame.set_z_order(flame_z);
    flame.set_visible(_player.visible());
    _flames.push_back(bn::move(flame));
}

void field::_show_candlelight(bool show)
{
    if(show == _candlelight_shown)
    {
        return;
    }

    // everywhere but the sprite window's discs, the painted layers fade nearly to black
    _ground->set_blending_enabled(show);
    _over->set_blending_enabled(show);
    bn::window::outside().set_show_blending(show);
    bn::window::sprites().set_show_blending(! show);

    if(show)
    {
        _saved_alpha = bn::blending::transparency_alpha();
        bn::blending::set_transparency_alpha(1);
        bn::blending::set_fade_alpha(dark_fade);
    }
    else
    {
        bn::window::outside().set_show_blending(true);
        bn::window::sprites().set_show_blending(true);
        bn::blending::set_fade_alpha(0);
        bn::blending::set_transparency_alpha(_saved_alpha);
    }

    _candlelight_shown = show;
}

void field::_update_beam()
{
    if(! _beam)
    {
        return;
    }

    // it's what lives in the lens that turns it
    const auto& flags = state().flags;
    bool turning = ! flags[script_data::flag::lensgeist_caught] && ! flags[script_data::flag::lensgeist_resting];
    _beam->set_visible(turning && _player.visible());
    _beam_frame = (_beam_frame + 1) % beam_frames;
    bn::fixed angle = bn::fixed(_beam_frame * 360) / beam_frames;
    _beam->set_rotation_angle(angle);
    // it's cut short by the wall behind the lens as it swings that way
    _beam->set_scale(2 - bn::max(bn::degrees_lut_sin(angle), bn::fixed(0)) * bn::fixed(0.6));
}

void field::_update_candles()
{
    if(! _player_light)
    {
        return;
    }

    _player_light->set_position(_player.pixel_x() + tile_size / 2 - bn::display::width() / 2,
                                _player.pixel_y() + tile_size / 2 - bn::display::height() / 2);

    if(++_flame_frame >= flicker_frames * 3)
    {
        _flame_frame = 0;
    }

    for(bn::sprite_ptr& flame : _flames)
    {
        flame.set_tiles(bn::sprite_items::flame.tiles_item(), _flame_frame / flicker_frames);
    }
}

void field::_update_dark()
{
    const game_state& s = state();
    int area[4] = { 0, 0, 0, 0 };
    bool any = false;

    for(const dark_data& dark : _data().darks)
    {
        if(s.flags[dark.unless])
        {
            continue;
        }

        if(! any)
        {
            area[0] = dark.x;
            area[1] = dark.y;
            area[2] = dark.x + dark.width;
            area[3] = dark.y + dark.height;
            any = true;
        }
        else
        {
            area[0] = bn::min(area[0], int(dark.x));
            area[1] = bn::min(area[1], int(dark.y));
            area[2] = bn::max(area[2], dark.x + dark.width);
            area[3] = bn::max(area[3], dark.y + dark.height);
        }
    }

    for(int index = 0; index < 4; ++index)
    {
        _dark[index] = area[index];
    }

    // people in the dark can't be seen (and nobody is while a screen hides the world)
    for(npc_state& npc : _npcs)
    {
        if(npc.active() && _player.visible())
        {
            npc.body.set_visible(! _in_dark(npc.body.x(), npc.body.y()) && _in_light(npc.body.x(), npc.body.y()));
        }
    }

    if(! any && ! _dark_shown)
    {
        return;
    }

    // inside the window, the painted layers fade nearly to black; the player's sprite doesn't
    bn::rect_window window = bn::rect_window::internal();
    _ground->set_blending_enabled(any);
    _over->set_blending_enabled(any);
    bn::window::outside().set_show_blending(! any);

    if(any && ! _dark_shown)
    {
        _saved_alpha = bn::blending::transparency_alpha();
        bn::blending::set_transparency_alpha(1);
        bn::blending::set_fade_alpha(dark_fade);
    }
    else if(! any)
    {
        bn::blending::set_fade_alpha(0);
        bn::blending::set_transparency_alpha(_saved_alpha);
    }

    window.set_camera(_camera);
    window.set_boundaries(area[1] * tile_size - bn::display::height() / 2, area[0] * tile_size - bn::display::width() / 2,
                          area[3] * tile_size - bn::display::height() / 2, area[2] * tile_size - bn::display::width() / 2);
    _dark_shown = any;
}

void field::start_battle(int trainer)
{
    _trainer = trainer;
    _wild_species = -1;
    _suspend_script();
}

void field::start_wild_battle(int species, int level)
{
    _trainer = -1;
    _wild_species = species;
    _wild_level = level;
    _suspend_script();
}

void field::_suspend_script()
{
    _scripted_battle = true;
    _transition = 1;
    suspended.position = _script.position();
    suspended.self = _script.self();
    suspended.pan_x = _pan_to_x;
    suspended.pan_y = _pan_to_y;
    suspended.sleeper_x = _sleeper_x;
    suspended.sleeper_y = _sleeper_y;
    suspended.song = _script_song;
    suspended.npcs.clear();

    for(const npc_state& npc : _npcs)
    {
        suspended.npcs.push_back(
            { int8_t(npc.body.x()), int8_t(npc.body.y()), npc.body.facing(), npc.gone });
    }
}

const map_data& field::_data() const
{
    return maps::all[_map];
}

void field::say(const bn::string_view& text)
{
    // "{name}" is the player's name
    constexpr bn::string_view placeholder = "{name}";
    bn::string<384> said;
    int index = 0;

    while(index < text.size())
    {
        if(text.substr(index, placeholder.size()) == placeholder)
        {
            said.append(state().name);
            index += placeholder.size();
        }
        else
        {
            said.push_back(text[index++]);
        }
    }

    _text.show(said);
}

void field::ask(const bn::string_view& question)
{
    _text.show(question, text_box::mode::hold);
    _question.emplace(_ui, 28, 13);
    _overlay = overlay::question;
}

void field::open_box()
{
    _hide_world();
    _box.emplace(_ui);
    _overlay = overlay::box;
}

void field::open_shop(int shop)
{
    _hide_world();
    _shop.emplace(_ui, shop);
    _overlay = overlay::shop;
}

actor* field::npc(int index)
{
    if(index < 0 || index >= _npcs.size() || ! _npcs[index].active())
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

void field::show_npc(int name)
{
    for(npc_state& npc : _npcs)
    {
        if(npc.data->name == name)
        {
            npc.gone = false;
            npc.body.set_visible(npc.active());
        }
    }
}

void field::dress_npc(int name, int sprite)
{
    for(npc_state& npc : _npcs)
    {
        if(npc.data->name == name)
        {
            npc.body.dress(*assets::characters[sprite], assets::character_nights[sprite]);
        }
    }
}

void field::fade_out(int frames)
{
    _curtain_frames = frames;
    _curtain_left = frames;
    _curtain_closing = true;
}

void field::fade_in(int frames)
{
    _curtain_frames = frames;
    _curtain_left = frames;
    _curtain_closing = false;
}

void field::pan(int x, int y, int frames)
{
    _pan_to_x = x;
    _pan_to_y = y;
    _pan_left = frames;
}

void field::shake(int frames)
{
    _shake_left = frames;
}

void field::startle(actor& who, int mark)
{
    who.bounce();
    bn::sprite_ptr sprite = bn::sprite_items::emote.create_sprite(0, 0, mark);
    sprite.set_camera(_camera);
    sprite.set_top_left_position(who.pixel_x(), who.pixel_y() - tile * 2 - 2);
    sprite.set_bg_priority(over_priority);
    _marks.push_back(bn::move(sprite));
    _marks_left = emote_frames;
    sfx::play(sfx::effect::alert);
}

void field::show_sleeper(int x, int y)
{
    if(! y)
    {
        hide_sleeper();
        return;
    }

    constexpr int size = 64;
    _sleeper_x = x;
    _sleeper_y = y;
    _sleeper.clear();

    for(int index = 0; index < 4; ++index)
    {
        bn::sprite_ptr sprite = bn::sprite_items::sleeper.create_sprite(0, 0, index);
        sprite.set_camera(_camera);
        sprite.set_top_left_position(x * tile + tile / 2 - size + (index % 2) * size,
                                     y * tile - size + (index / 2) * size);
        sprite.set_bg_priority(fog_priority);
        sprite.set_z_order(glow_z);
        _sleeper.push_back(bn::move(sprite));
    }
}

void field::hide_sleeper()
{
    _sleeper.clear();
    _sleeper_y = 0;
}

void field::start_ending()
{
    _ending_waiting = true;
    _transition = transition_end;
}

void field::start_boss()
{
    _boss_waiting = true;
    _suspend_script();
}

void field::start_rising(const char* text)
{
    _rising_text = text;
    _suspend_script();
    // the script has already faded out
    _transition = transition_end;
}

int field::find_npc(int name) const
{
    for(int index = 0; index < _npcs.size(); ++index)
    {
        if(_npcs[index].data->name == name && _npcs[index].active())
        {
            return index;
        }
    }

    return -1;
}

void field::show_monster(int species)
{
    _card.reset();
    _card.emplace(_ui, species);
}

void field::hide_monster()
{
    _card.reset();
}

void field::warp(int map, int warp)
{
    _warp_map = map;
    _warp_index = warp;
    _fade = 1;
    sfx::play(sfx::effect::door);
}

void field::_load(int map)
{
    _map = map;
    const map_data& data = _data();

    // the layers and their palette live as long as the field (butano frees video memory a frame late,
    // so they couldn't be swapped for new ones in one go); another family just changes the colours
    const palette_data& palette = maps::palettes[data.palette];

    if(! _palette)
    {
        _palette = bn::bg_palette_ptr::create(bn::bg_palette_item(palette.day, bn::bpp_mode::BPP_4));
        _ground.emplace(*_palette, ground_priority, _camera);
        _over.emplace(*_palette, over_priority, _camera);
    }
    else if(data.palette != _palette_index)
    {
        _palette->set_colors(palette.day);
    }

    if(data.palette != _palette_index)
    {
        _palette_index = data.palette;
        _find_surf();
    }

    bool alternate = _wants_variant(data);
    if(data.variant && data.variant->condition == -2)
    {
        int x = _player.x();
        int y = _player.y();
        if(x >= 0 && y >= 0 && x < data.width && y < data.height)
        {
            int index = y * data.width + x;
            // resume a save that was made while standing on the exposed causeway
            alternate |= ! walkable(data.behaviours[index]) && walkable(data.variant->behaviours[index]);
        }
    }
    _set_layout(data, alternate);

    hide_sleeper();
    _npcs.clear();

    for(const npc_data& npc : data.npcs)
    {
        _npcs.push_back(npc_state{
            actor(*assets::characters[npc.sprite], assets::character_nights[npc.sprite], npc.x, npc.y, npc.facing,
                  _camera),
            &npc, idle_min + rng().get_int(idle_range), false, npc.night_only });
        npc_state& added = _npcs.back();

        if(! shown(npc))
        {
            added.body.set_visible(false);
            added.gone = true;
        }
    }

    _update_night_npcs();
    _update_resting_sleeper();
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
    _load_candles();
    _beam.reset();

    if(_map == maps::lighthouse_lantern)
    {
        _beam = bn::sprite_items::beam.create_sprite(0, 0);
        _beam->set_camera(_camera);
        _beam->set_bg_priority(fog_priority);
        _beam->set_z_order(glow_z);
        _beam->set_blending_enabled(true);
        _beam->set_position(beam_x - screen_centre_x, beam_y - screen_centre_y);
        _update_beam();
    }

    if(data.name && data.name != _shown_name)
    {
        _shown_name = data.name;
        _popup.reset();
        _popup.emplace(data.name);
    }
}

void field::_arrive(int map, int x, int y, direction facing)
{
    _player.place(x, y);
    _player.face(facing);

    if(map != _map)
    {
        _load(map);
    }
}

bool field::_wants_variant(const map_data& data) const
{
    if(const map_variant* variant = data.variant)
    {
        return variant->condition == -2 ? clock::low_tide() : state().flags[variant->condition];
    }
    return false;
}

void field::_set_layout(const map_data& data, bool alternate)
{
    _ground->load(alternate ? data.variant->ground : data.ground, data);
    _over->load(alternate ? data.variant->over : data.over, data);
    _variant_active = alternate;
    _creep = 0;
}

void field::_update_creep()
{
    const map_variant& variant = *_data().variant;
    int stages = variant.stages.size();
    int frames = variant.condition == -2 ? tide_stage_frames : pump_stage_frames;

    if(_creep % frames == 0)
    {
        int stage = _creep / frames;

        if(stage == stages)
        {
            _set_layout(_data(), _variant_active);
            return;
        }

        _ground->load(variant.stages[_variant_active ? stage : stages - 1 - stage], _data());
    }

    ++_creep;
}

void field::_update_layout()
{
    if(_creep)
    {
        _update_creep();
        return;
    }

    const map_data& data = _data();
    bool alternate = _wants_variant(data);
    if(alternate == _variant_active || _player.moving())
    {
        return;
    }

    const behaviour* cells = alternate ? data.variant->behaviours : data.behaviours;
    int x = _player.x();
    int y = _player.y();
    if(x >= 0 && y >= 0 && x < data.width && y < data.height && walkable(cells[y * data.width + x]))
    {
        // wait for the player to clear a cell before flooding it
        if(data.variant->stages.empty())
        {
            _set_layout(data, alternate);
        }
        else
        {
            _variant_active = alternate;
            _update_creep();
        }
    }
}

behaviour field::_behaviour_at(int x, int y) const
{
    const map_data& data = _data();

    if(x >= 0 && y >= 0 && x < data.width && y < data.height)
    {
        int index = y * data.width + x;
        const behaviour* cells = _variant_active ? data.variant->behaviours : data.behaviours;

        // while the water's still on its way, only what's dry both before and after can be walked on
        if(_creep)
        {
            behaviour before = _variant_active ? data.behaviours[index] : data.variant->behaviours[index];

            if(! walkable(before))
            {
                return before;
            }
        }

        return cells[index];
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

    if(! link || link->map < 0 || (link->locked >= 0 && ! state().flags[link->locked]))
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

    const behaviour* cells = _wants_variant(other) ? other.variant->behaviours : other.behaviours;
    return cells[ny * other.width + nx];
}

bool field::_free(int x, int y) const
{
    if(! walkable(_behaviour_at(x, y)))
    {
        return false;
    }

    for(const npc_state& npc : _npcs)
    {
        if(npc.active() && npc.body.occupies(x, y))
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
        if(warp.x == x && warp.y == y && warp.map >= 0 && (warp.locked < 0 || state().flags[warp.locked]))
        {
            return &warp;
        }
    }

    return nullptr;
}

void field::update()
{
    if(_transition)
    {
        _update_transition();
        return;
    }

    _update_music();
    _update_fade();
    _update_curtain();
    _update_view();
    _update_layout();
    _update_night_npcs();
    _update_resting_sleeper();

    if(_fade_in)
    {
        --_fade_in;
        fade(bn::color(0, 0, 0), bn::fixed(_fade_in) / fade_frames);
    }
    else if(! _fade)
    {
        if(_approacher >= 0)
        {
            _update_approach();
        }
        else if(_overlay != overlay::none)
        {
            _update_overlay();
        }
        else if(_script.running())
        {
            _script.update(*this);

            if(_card)
            {
                _card->update();
            }
        }
        else if(! _text.active())
        {
            if(bn::keypad::start_pressed() && ! _player.moving())
            {
                _open_start();
            }
            else
            {
                _control();
                _move_npcs();
            }
        }
    }

    _text.update();
    _ui.update();

    if(_player.update())
    {
        _stepped();
    }

    for(npc_state& npc : _npcs)
    {
        npc.body.update();
        npc.body.wade(npc.active() && _behaviour_at(npc.body.near_x(), npc.body.near_y()) == behaviour::meadow);
    }

    _player.wade(_behaviour_at(_player.near_x(), _player.near_y()) == behaviour::meadow);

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
    _update_surf();
    _update_dark();
    _update_candles();
    _update_beam();
    _follow();
    _remember();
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

    if(_in_dark(x, y))
    {
        say("It's too dark to see where you're going.");
        return;
    }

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
            sfx::play(sfx::effect::hop);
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

    // an unlit candle stand lights
    const map_data& data = _data();

    for(int index = 0; index < data.candles.size(); ++index)
    {
        if(data.candles[index].x == x && data.candles[index].y == y && ! (candles.lit & (1 << index)))
        {
            _light_candle(index);
            return;
        }
    }

    // across a counter, whoever's behind it
    for(int reach = 0; reach < 2; ++reach)
    {
        for(int index = 0, count = _npcs.size(); index < count; ++index)
        {
            const npc_state& npc = _npcs[index];

            if(npc.active() && ! npc.body.moving() && npc.body.occupies(x, y) && npc.data->script >= 0 &&
               _in_light(x, y))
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

    behaviour underfoot = _behaviour_at(x, y);

    if(underfoot == behaviour::grass || underfoot == behaviour::meadow)
    {
        sfx::play(sfx::effect::grass);
    }

    if(underfoot == behaviour::slide)
    {
        direction facing = _player.facing();
        offset step = step_of(facing);
        if(_free(x + step.x, y + step.y))
        {
            _player.slide(facing, run_speed);
        }
        return;
    }

    for(const trigger_data& trigger : data.triggers)
    {
        if(x >= trigger.x && y >= trigger.y && x < trigger.x + trigger.width && y < trigger.y + trigger.height &&
           (trigger.unless < 0 || ! state().flags[trigger.unless]) &&
           (trigger.needs < 0 || state().flags[trigger.needs]))
        {
            _script.start(trigger.script, -1);
            return;
        }
    }

    if(_spot())
    {
        return;
    }

    game_state& s = state();

    if(s.repel && --s.repel == 0)
    {
        say("The repellent's smell has faded.");
        return;
    }

    int table = underfoot == behaviour::grass || underfoot == behaviour::meadow ? data.encounters : underfoot == behaviour::pool ? data.pool_encounters : -1;

    if(table >= 0 && first_able() >= 0)
    {
        _roll_encounter(table);
    }
}

void field::_roll_encounter(int encounters)
{
    const data::encounter_table& table = data::encounters[encounters];

    if(rng().get_int(encounter_range) >= table.rate * encounter_scale)
    {
        return;
    }

    bn::span<const data::encounter_slot> slots = clock::darkness() >= clock::darkest / 2 ? table.night : table.day;
    int total = 0;

    for(const data::encounter_slot& slot : slots)
    {
        total += slot.weight;
    }

    int pick = rng().get_int(total);

    for(const data::encounter_slot& slot : slots)
    {
        if(pick >= slot.weight)
        {
            pick -= slot.weight;
            continue;
        }

        int level = rng().get_int(slot.min, slot.max + 1);
        const game_state& s = state();

        // the repellent keeps away anything weaker than the party's lead
        if(s.repel && level < s.party[first_able()].level)
        {
            return;
        }

        _wild_species = slot.monster;
        _wild_level = level;
        _transition = 1;
        return;
    }
}

bool field::_spot()
{
    const game_state& s = state();

    for(int index = 0, count = _npcs.size(); index < count; ++index)
    {
        const npc_state& npc = _npcs[index];
        const npc_data& data = *npc.data;

        if(! npc.active() || data.trainer < 0 || s.has_beaten(data.trainer) || first_able() < 0 ||
           _in_dark(npc.body.x(), npc.body.y()) || ! _in_light(npc.body.x(), npc.body.y()))
        {
            continue;
        }

        // the player in its line of sight, with nothing between them
        offset step = step_of(npc.body.facing());

        for(int reach = 1; reach <= data.sight; ++reach)
        {
            int x = npc.body.x() + step.x * reach;
            int y = npc.body.y() + step.y * reach;

            if(_player.occupies(x, y))
            {
                _approacher = index;
                _approach_frame = 0;
                return true;
            }

            if(! _free(x, y))
            {
                break;
            }
        }
    }

    return false;
}

void field::_update_approach()
{
    npc_state& npc = _npcs[_approacher];
    actor& body = npc.body;

    if(_approach_frame == 0)
    {
        sfx::play(sfx::effect::alert);
        _emote = bn::sprite_items::emote.create_sprite(0, 0);
        _emote->set_camera(_camera);
        _emote->set_top_left_position(body.pixel_x(), body.pixel_y() - tile * 2 - 2);
        _emote->set_bg_priority(over_priority);
    }

    if(++_approach_frame < emote_frames)
    {
        return;
    }

    _emote.reset();

    if(body.moving())
    {
        return;
    }

    // up to the player, a step at a time, then face each other
    offset step = step_of(body.facing());
    int x = body.x() + step.x;
    int y = body.y() + step.y;

    if(! _player.occupies(x, y))
    {
        body.step(body.facing(), walk_speed);
        return;
    }

    _player.face(opposite(body.facing()));
    int index = _approacher;
    _approacher = -1;
    _script.start(npc.data->script, index);
}

void field::_update_transition()
{
    ++_transition;

    // straight into the battle's music, with the first flash
    if(_transition == 2)
    {
        music::cut(_boss_waiting ? music::track::sleeper :
                   _trainer < 0 ? music::track::battle :
                   data::trainer_classes[data::trainers[_trainer].kind].thinking == data::ai::leader ?
                       music::track::leader : music::track::trainer);
        sfx::play(sfx::effect::encounter);
    }

    if(_transition <= flashes_end)
    {
        int into = _transition % (flash_frames * 2);
        int up = into < flash_frames ? into : flash_frames * 2 - into;
        fade(bn::color(31, 31, 31), bn::fixed(up) / (flash_frames + 2));
    }
    else if(_transition <= transition_end)
    {
        fade(bn::color(0, 0, 0), bn::fixed(_transition - flashes_end) / (transition_end - flashes_end));
    }
    else
    {
        _battle_ready = true;
    }
}

void field::_open_start()
{
    _start_entries.clear();

    if(state().party_count)
    {
        _start_entries.push_back(start_entry::dex);
        _start_entries.push_back(start_entry::party);
    }

    _start_entries.push_back(start_entry::bag);
    _start_entries.push_back(start_entry::save);
    _start_entries.push_back(start_entry::close);
    bn::string_view names[5];

    for(int index = 0; index < _start_entries.size(); ++index)
    {
        names[index] = start_names[int(_start_entries[index])];
    }

    int count = _start_entries.size();
    _start_selected = bn::min(_start_selected, count - 1);
    _start.emplace(_ui, 21, 1, 8, (count * 14 + 8 + 7) / 8, bn::span<const bn::string_view>(names, count), 1, true,
                   _start_selected);
    _overlay = overlay::start;
}

void field::_update_overlay()
{
    game_state& s = state();

    switch(_overlay)
    {

    case overlay::start:
    {
        int chosen = _start->update();

        if(chosen == menu::waiting)
        {
            return;
        }

        _start.reset();
        _overlay = overlay::none;

        if(chosen == menu::cancelled)
        {
            return;
        }

        _start_selected = chosen;

        switch(_start_entries[chosen])
        {

        case start_entry::party:
            _hide_world();
            _party.emplace(_ui, party_screen::mode::field);
            _overlay = overlay::party;
            break;

        case start_entry::dex:
            _hide_world();
            _dex.emplace(_ui);
            _overlay = overlay::dex;
            break;

        case start_entry::bag:
            _hide_world();
            _bag.emplace(_ui);
            _overlay = overlay::bag;
            break;

        case start_entry::save:
            _text.show("Save your progress?", text_box::mode::hold);
            _question.emplace(_ui, 28, 13);
            _overlay = overlay::save_question;
            break;

        default:
            break;
        }

        break;
    }

    case overlay::dex:
        if(! _dex->update())
        {
            _dex.reset();
            _close_overlay();
            _open_start();
        }

        break;

    case overlay::party:
        if(_party->update() == menu::cancelled)
        {
            _party.reset();
            _close_overlay();
            _open_start();
        }

        break;

    case overlay::bag:
    {
        int chosen = _bag->update();

        if(chosen == menu::waiting)
        {
            return;
        }

        _bag.reset();

        if(chosen == menu::cancelled)
        {
            _close_overlay();
            _open_start();
        }
        else
        {
            _use_from_bag(chosen);
        }

        break;
    }

    case overlay::item_target:
    {
        int chosen = _party->update();

        if(chosen == menu::waiting)
        {
            return;
        }

        _party.reset();
        _close_overlay();

        if(chosen >= 0)
        {
            bn::string<64> message;

            if(use_item(_pending_item, s.party[chosen], message))
            {
                --s.bag[_pending_item];
            }

            say(message);
        }

        break;
    }

    case overlay::box:
        if(! _box->update())
        {
            _box.reset();
            _close_overlay();
        }

        break;

    case overlay::shop:
        if(! _shop->update())
        {
            _shop.reset();
            _close_overlay();
        }

        break;

    case overlay::save_question:
    case overlay::question:
    {
        int chosen = _question->update();

        if(chosen == menu::waiting)
        {
            return;
        }

        bool saving = _overlay == overlay::save_question;
        _question.reset();
        _text.close();
        _overlay = overlay::none;
        _answer = chosen == 0;

        if(saving && _answer)
        {
            _remember();
            save::write();
            sfx::play(sfx::effect::saved);
            say("Your progress was saved.");
        }

        break;
    }

    default:
        break;
    }
}

void field::_use_from_bag(int item)
{
    game_state& s = state();
    const data::item_data& data = data::items[item];

    switch(data.kind)
    {

    case data::use::capture:
        _close_overlay();
        say("There's nothing here to catch.");
        break;

    case data::use::repel:
        _close_overlay();

        if(s.repel)
        {
            say("The last one is still working.");
        }
        else
        {
            s.repel = data.amount;
            --s.bag[item];
            say("You dab on the repellent. Its bitter smell will keep weaker monsters away.");
        }

        break;

    default:
        _pending_item = item;
        _party.emplace(_ui, party_screen::mode::item);
        _overlay = overlay::item_target;
        break;
    }
}

void field::_close_overlay()
{
    _overlay = overlay::none;
    _show_world();
}

void field::_hide_world()
{
    _ground->set_visible(false);
    _over->set_visible(false);

    _fog.set_visible(false);
    _player.set_visible(false);
    _popup.reset();

    for(npc_state& npc : _npcs)
    {
        npc.body.set_visible(false);
    }

    for(bn::sprite_ptr& glow : _glows)
    {
        glow.set_visible(false);
    }

    for(bn::sprite_ptr& flame : _flames)
    {
        flame.set_visible(false);
    }
}

void field::_show_world()
{
    _ground->set_visible(true);
    _over->set_visible(true);

    _fog.set_visible(! _data().indoor);
    _player.set_visible(true);

    for(npc_state& npc : _npcs)
    {
        npc.body.set_visible(npc.active());
    }

    for(bn::sprite_ptr& flame : _flames)
    {
        flame.set_visible(true);
    }

    // the glows come back with the next daylight update
    _darkness = -1;
}

void field::_remember()
{
    if(_player.moving())
    {
        return;
    }

    game_state& s = state();
    int x = _player.x();
    int y = _player.y();
    const map_data& data = _data();

    // only from inside the map: on an edge crossing, the next map's load sets it
    if(x >= 0 && y >= 0 && x < data.width && y < data.height)
    {
        s.map = int8_t(_map);
        s.x = int8_t(x);
        s.y = int8_t(y);
        s.facing = _player.facing();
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
        if(! npc.active() || npc.data->move == movement::still || npc.body.moving() || --npc.timer > 0)
        {
            continue;
        }

        npc.timer = idle_min + rng().get_int(idle_range);
        auto facing = direction(rng().get_int(4));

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

        // a scene warping within its own map starts it afresh: everyone back where they belong
        if(_warp_map == _map)
        {
            hide_sleeper();
            _pan_x = _pan_y = 0;
            _pan_to_x = _pan_to_y = 0;
            _load(_map);
        }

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

void field::_update_curtain()
{
    if(! _curtain_left)
    {
        return;
    }

    --_curtain_left;
    int dark = _curtain_closing ? _curtain_frames - _curtain_left : _curtain_left;
    fade(bn::color(0, 0, 0), bn::fixed(dark) / _curtain_frames);
}

void field::_update_view()
{
    if(_pan_left)
    {
        _pan_x += (_pan_to_x - _pan_x) / _pan_left;
        _pan_y += (_pan_to_y - _pan_y) / _pan_left;
        --_pan_left;
    }

    if(_shake_left)
    {
        --_shake_left;
    }

    if(_marks_left && ! --_marks_left)
    {
        _marks.clear();
    }
}

void field::_update_music()
{
    if(! _script.running())
    {
        _script_song.reset();
    }

    if(_script_song)
    {
        music::play(*_script_song);
    }
    else if(state().flags[script_data::flag::world_empty])
    {
        music::play(music::track::empty);
    }
    else
    {
        music::track song = _data().song;
        bool night = song == music::track::road && clock::darkness() >= clock::darkest / 2;
        music::play(night ? music::track::night : song);
    }
}

void field::_update_resting_sleeper()
{
    const map_data& data = _data();
    const game_state& s = state();

    if(data.sleeper_y < 0 || ! s.flags[script_data::flag::game_finished])
    {
        return;
    }

    bool there = clock::darkness() >= clock::darkest / 2 && ! s.flags[script_data::flag::deepcaller_caught] &&
                 ! s.flags[script_data::flag::deepcaller_resting];

    if(there && ! _sleeper_y)
    {
        show_sleeper(data.sleeper_x, data.sleeper_y);
    }
    else if(! there && _sleeper_y)
    {
        hide_sleeper();
    }
}

void field::_update_night_npcs()
{
    bool night = clock::darkness() >= clock::darkest / 2;
    for(npc_state& npc : _npcs)
    {
        if(npc.data->night_only && ! npc.gone)
        {
            bool occupied = _player.occupies(npc.body.x(), npc.body.y());
            npc.scheduled_out = ! night || (npc.scheduled_out && occupied);
            if(npc.scheduled_out && npc.body.visible())
            {
                npc.body.set_visible(false);
            }
        }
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
    const palette_data& palette = maps::palettes[data.palette];
    daylight::tint(*_palette, palette.day, palette.night, darkness);

    // the foam as tinted now, for the cycle to deal out
    for(int index = 0; index < _surf_slots.size(); ++index)
    {
        _surf_tinted[_surf_phases[index]] = _palette->colors()[_surf_slots[index]];
    }

    _surf_frame = 0;
    bn::bg_palette_ptr fog = _fog.palette();
    daylight::tint(fog, bn::regular_bg_items::fog.palette_item().colors_ref(), assets::fog_night, darkness);

    for(bn::sprite_ptr& glow : _glows)
    {
        glow.set_visible(darkness >= glow_darkness && _player.visible());
    }
}

void field::_follow()
{
    int rumble = _shake_left ? (_shake_left / 2 % 2 ? 1 : -1) : 0;
    int camera_x = _player.pixel_x() - screen_x + _pan_x.round_integer() + rumble;
    int camera_y = _player.pixel_y() - screen_y + _pan_y.round_integer() - rumble;
    _camera.set_position(camera_x, camera_y);
    _ground->update(camera_x, camera_y);
    _over->update(camera_x, camera_y);
    _fog.set_top_left_position(_fog_drift, 0);
}

}
