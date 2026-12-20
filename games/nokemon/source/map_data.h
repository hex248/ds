#ifndef NK_MAP_DATA_H
#define NK_MAP_DATA_H

#include "bn_color.h"
#include "bn_regular_bg_item.h"
#include "bn_span.h"

#include "direction.h"

// the shape of the maps' data; tools/maps.ts generates it from maps/*.tmx into gen/source/nk_maps.cpp
namespace nk
{

// how a tile behaves underfoot, in the order of tools/tiles.ts's BEHAVIOURS
enum class behaviour : uint8_t
{
    walk,
    solid,
    water,
    grass,
    ledge_down,
    counter
};

enum class movement : uint8_t
{
    still,
    look,
    wander
};

// stepping into a warp's cell takes the player to another warp, then one step out of it
struct warp_data
{
    int8_t x;
    int8_t y;
    uint8_t map;
    uint8_t warp;
    direction exit;
};

struct npc_data
{
    int8_t x;
    int8_t y;
    uint8_t sprite;
    direction facing;
    movement move;
    int16_t script;
    // flags that decide whether it's there; -1 for none
    int16_t show_if;
    int16_t hide_if;
};

struct sign_data
{
    int8_t x;
    int8_t y;
    int16_t script;
};

// runs its script when the player steps into its area, unless its flag is set
struct trigger_data
{
    int8_t x;
    int8_t y;
    int8_t width;
    int8_t height;
    int16_t script;
    int16_t unless;
};

// a pool of light at night, centred on a point in map pixels
struct light_data
{
    int16_t x;
    int16_t y;
};

struct connection_data
{
    // -1 for none
    int8_t map;
    // where the other map's first column (north, south) or row (west, east) is in this one
    int8_t offset;
};

struct map_data
{
    // shown when the player arrives; nullptr for none
    const char* name;
    int8_t width;
    int8_t height;
    const bn::regular_bg_item& ground;
    const bn::regular_bg_item* over;
    const behaviour* behaviours;
    bn::span<const warp_data> warps;
    bn::span<const npc_data> npcs;
    bn::span<const sign_data> signs;
    bn::span<const trigger_data> triggers;
    bn::span<const light_data> lights;
    connection_data north;
    connection_data south;
    connection_data west;
    connection_data east;
    // the tileset's night colours; nullptr indoors, where the time of day doesn't show
    const bn::color* night;
    bool indoor;
    // its wild monsters: an index into data::encounters, or -1 for none
    int8_t encounters;
};

}

#endif
