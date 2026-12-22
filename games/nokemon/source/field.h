#ifndef NK_FIELD_H
#define NK_FIELD_H

#include "bn_camera_ptr.h"
#include "bn_fixed.h"
#include "bn_optional.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

#include "actor.h"
#include "canvas_bg.h"
#include "map_data.h"
#include "music.h"
#include "menu.h"
#include "popup.h"
#include "screens.h"
#include "script.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the overworld: the current map's layers, the player and the npcs on it, the fog, the lights, the time
// of day, warps and the seamless crossings between connected maps, and the scripts and text they run.
// the start menu and its screens, and wild encounters, which it hands to a battle once its transition
// has played. it starts where the game state says the player is.
class field
{

public:
    // returning: back from a battle, fading in, without the place's name popping up again. resuming:
    // the script that started a trainer battle carries on
    explicit field(bool returning = false, bool resuming = false);
    ~field();

    field(const field&) = delete;
    field& operator=(const field&) = delete;

    void update();

    // what scripts can do
    void say(const bn::string_view& text);

    // a text, a question or a screen is open
    [[nodiscard]] bool busy() const
    {
        return _text.active() || _overlay != overlay::none;
    }

    // a yes or no question; answer() once it's no longer busy
    void ask(const bn::string_view& question);

    [[nodiscard]] bool answer() const
    {
        return _answer;
    }

    void open_box();

    void open_shop(int shop);

    // a wild monster has jumped out, or a trainer wants to battle, and the transition has played
    [[nodiscard]] bool battle_ready() const
    {
        return _battle_ready;
    }

    // the trainer to battle, or -1 for the wild monster
    [[nodiscard]] int trainer() const
    {
        return _trainer;
    }

    // a script starts a trainer battle; the script stops here, and carries on afterwards
    void start_battle(int trainer);

    // a script starts a battle with one wild monster (the abandoned places' rarities): the script carries
    // on afterwards unless it was lost
    void start_wild_battle(int species, int level);

    // whether the battle about to start was started by a script
    [[nodiscard]] bool scripted_battle() const
    {
        return _scripted_battle;
    }

    [[nodiscard]] bool battling() const
    {
        return _transition != 0;
    }

    [[nodiscard]] int wild_species() const
    {
        return _wild_species;
    }

    [[nodiscard]] int wild_level() const
    {
        return _wild_level;
    }

    // where this map's battles are fought (assets::backdrops)
    [[nodiscard]] int backdrop() const
    {
        return _data().backdrop;
    }

    [[nodiscard]] actor& player()
    {
        return _player;
    }

    // an npc on this map by its index, or nullptr if it isn't here
    [[nodiscard]] actor* npc(int index);

    void hide_npc(int index);

    // the index of the npc a script calls this (map_data.h's npc_data::name), or -1 if it isn't here
    [[nodiscard]] int find_npc(int name) const;

    // brings on the npc a script calls this, if it's on this map
    void show_npc(int name);

    // to black (or back from it) over this many frames; it stays black until it's faded back
    // puts someone, hidden or not, in another character's sprite
    void dress_npc(int name, int sprite);

    void fade_out(int frames);

    void fade_in(int frames);

    // moves the view this many pixels off the player, over this many frames
    void pan(int x, int y, int frames);

    void shake(int frames);

    // a mark over someone ("!" 0, "?" 1) for a moment, and a jump
    void startle(actor& who, int mark);

    // deepcaller's back in the sea, its middle over this cell
    void show_sleeper(int x, int y);

    // a script plays deepcaller's rising, which ends on this text, and carries on afterwards
    void start_rising(const char* text);

    // the same, for the battle with it
    void start_boss();

    [[nodiscard]] bool boss_waiting() const
    {
        return _boss_waiting;
    }

    void hide_sleeper();

    // a script's choice of music over the map's, until it ends
    void set_music(music::track song)
    {
        _script_song = song;
    }

    void reset_music()
    {
        _script_song.reset();
    }

    // the ending, which the field doesn't come back from
    void start_ending();

    [[nodiscard]] bool ending_waiting() const
    {
        return _ending_waiting;
    }

    // what the rising ends on, or null when it's a battle that's ready
    [[nodiscard]] const char* rising_text() const
    {
        return _rising_text;
    }

    // a monster's card over the field, until it's hidden
    void show_monster(int species);

    void hide_monster();

    [[nodiscard]] bool candles_lit() const;

    void warp(int map, int warp);

    [[nodiscard]] bool warping() const
    {
        return _fade != 0;
    }

private:
    enum class overlay : uint8_t
    {
        none,
        start,
        party,
        bag,
        item_target,
        box,
        dex,
        shop,
        save_question,
        question
    };

    enum class start_entry : uint8_t
    {
        dex,
        party,
        bag,
        save,
        close
    };

    static constexpr int max_npcs = 24;

    struct npc_state
    {
        actor body;
        const npc_data* data;
        int timer;
        bool gone;
        bool scheduled_out;

        [[nodiscard]] bool active() const
        {
            return ! gone && ! scheduled_out;
        }
    };

    bn::camera_ptr _camera;
    // the painted layers, on their family's palette
    bn::optional<bn::bg_palette_ptr> _palette;
    int _palette_index = -1;
    bn::optional<canvas_bg> _ground;
    bn::optional<canvas_bg> _over;
    bn::regular_bg_ptr _fog;
    bn::fixed _fog_drift;
    ui_layer _ui;
    text_box _text;
    bn::optional<popup> _popup;
    const char* _shown_name = nullptr;
    int _map = -1;
    actor _player;
    bn::vector<npc_state, max_npcs> _npcs;
    bn::vector<bn::sprite_ptr, 8> _glows;
    bn::optional<bn::sprite_ptr> _beam;
    int _beam_frame = 0;
    // a candlelit map: the sprite window's discs (the player's, then each lit candle's) and the flames
    bn::optional<bn::sprite_ptr> _player_light;
    bn::vector<bn::sprite_ptr, 8> _candle_lights;
    bn::vector<bn::sprite_ptr, 8> _flames;
    bool _candlelight_shown = false;
    int _flame_frame = 0;
    // a trainer who's spotted the player: frames into the "!", then they walk up
    int _approacher = -1;
    int _approach_frame = 0;
    bn::optional<bn::sprite_ptr> _emote;
    script _script;
    int _darkness = -1;
    // the dark areas still unlit, in cells (x0, y0, x1, y1), or empty for none
    int _dark[4] = {};
    bool _dark_shown = false;
    // the surf's foam: where its colours are in the palette, which of the three each is, the three as
    // the time of day tints them, and frames into the cycle
    bn::vector<int16_t, 32> _surf_slots;
    bn::vector<int8_t, 32> _surf_phases;
    bn::color _surf_tinted[3];
    int _surf_frame = 0;
    // the fog's transparency, put aside while the dark fades (the two blendings can't mix)
    bn::fixed _saved_alpha;
    // frames a held direction waits after a turn, so a tap only turns
    int _turn_delay = 0;
    // a warp: frames into its fade (out then in), and where it goes
    int _fade = 0;
    int _warp_map = 0;
    int _warp_index = 0;
    // the view's offset from the player in pixels: where it's going, and the frames left
    bn::fixed _pan_x;
    bn::fixed _pan_y;
    int _pan_to_x = 0;
    int _pan_to_y = 0;
    int _pan_left = 0;
    int _shake_left = 0;
    // marks over people's heads, and the frames they've left
    bn::vector<bn::sprite_ptr, 10> _marks;
    int _marks_left = 0;
    bn::vector<bn::sprite_ptr, 4> _sleeper;
    int _sleeper_x = 0;
    int _sleeper_y = 0;
    const char* _rising_text = nullptr;
    bool _boss_waiting = false;
    bool _ending_waiting = false;
    bn::optional<music::track> _script_song;
    // a script's fade: its length, the frames left, and which way
    int _curtain_frames = 0;
    int _curtain_left = 0;
    bool _curtain_closing = false;
    // frames left fading in, back from a battle
    int _fade_in = 0;
    // frames into a wild encounter's flashes, then its fade
    int _transition = 0;
    bool _battle_ready = false;
    int _trainer = -1;
    int _wild_species = 0;
    int _wild_level = 0;
    bool _scripted_battle = false;
    // the start menu and the screens off it
    overlay _overlay = overlay::none;
    bn::optional<menu> _start;
    bn::vector<start_entry, 5> _start_entries;
    int _start_selected = 0;
    bn::optional<yes_no> _question;
    bn::optional<party_screen> _party;
    bn::optional<bag_screen> _bag;
    bn::optional<dex_screen> _dex;
    bn::optional<box_screen> _box;
    bn::optional<shop_screen> _shop;
    bn::optional<monster_card> _card;
    int _pending_item = -1;
    bool _answer = false;

    [[nodiscard]] const map_data& _data() const;
    void _load(int map);
    void _arrive(int map, int x, int y, direction facing);
    [[nodiscard]] behaviour _behaviour_at(int x, int y) const;
    [[nodiscard]] bool _free(int x, int y) const;
    [[nodiscard]] const warp_data* _warp_at(int x, int y) const;
    void _control();
    void _try_step(direction facing);
    void _interact();
    void _stepped();
    void _cross();
    void _move_npcs();
    void _update_fade();
    void _update_curtain();
    void _update_view();
    void _update_resting_sleeper();
    void _update_music();
    void _update_transition();
    void _roll_encounter(int encounters);
    [[nodiscard]] bool _spot();
    // a script's battle: keep where the script and everyone are, for after it
    void _suspend_script();
    void _update_approach();
    void _open_start();
    void _update_overlay();
    void _close_overlay();
    void _use_from_bag(int item);
    void _hide_world();
    void _show_world();
    void _remember();
    void _update_daylight();
    void _update_night_npcs();
    void _update_dark();
    void _find_surf();
    void _update_surf();
    [[nodiscard]] bool _in_dark(int x, int y) const;
    // on a candlelit map, whether a cell is in the player's light or a lit candle's; elsewhere always
    [[nodiscard]] bool _in_light(int x, int y) const;
    void _load_candles();
    void _light_candle(int index);
    void _show_candlelight(bool show);
    void _update_candles();
    bool _variant_active = false;
    // frames into the water's creep between the map's two states; 0 when it's still
    int _creep = 0;
    [[nodiscard]] bool _wants_variant(const map_data& data) const;
    void _set_layout(const map_data& data, bool alternate);
    void _update_layout();
    void _update_creep();
    void _update_beam();
    void _follow();
};

}

#endif
