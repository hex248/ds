#ifndef NK_FIELD_H
#define NK_FIELD_H

#include "bn_camera_ptr.h"
#include "bn_fixed.h"
#include "bn_optional.h"
#include "bn_random.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_vector.h"

#include "actor.h"
#include "map_data.h"
#include "popup.h"
#include "script.h"
#include "text_box.h"

namespace nk
{

// the overworld: the current map's layers, the player and the npcs on it, the fog, the lights, the time
// of day, warps and the seamless crossings between connected maps, and the scripts and text they run.
class field
{

public:
    field();

    void update();

    // what scripts can do
    void say(const char* text);

    [[nodiscard]] bool saying() const
    {
        return _text.active();
    }

    [[nodiscard]] actor& player()
    {
        return _player;
    }

    // an npc on this map by its index, or nullptr if it isn't here
    [[nodiscard]] actor* npc(int index);

    void hide_npc(int index);

    void warp(int map, int warp);

    [[nodiscard]] bool warping() const
    {
        return _fade != 0;
    }

private:
    struct npc_state
    {
        actor body;
        const npc_data* data;
        int timer;
        bool gone;
    };

    bn::camera_ptr _camera;
    bn::optional<bn::regular_bg_ptr> _ground;
    bn::optional<bn::regular_bg_ptr> _over;
    bn::regular_bg_ptr _fog;
    bn::fixed _fog_drift;
    text_box _text;
    bn::optional<popup> _popup;
    const char* _shown_name = nullptr;
    int _map = -1;
    actor _player;
    bn::vector<npc_state, 16> _npcs;
    bn::vector<bn::sprite_ptr, 8> _glows;
    script _script;
    bn::random _random;
    int _darkness = -1;
    // frames a held direction waits after a turn, so a tap only turns
    int _turn_delay = 0;
    // a warp: frames into its fade (out then in), and where it goes
    int _fade = 0;
    int _warp_map = 0;
    int _warp_index = 0;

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
    void _update_daylight();
    void _follow();
};

}

#endif
