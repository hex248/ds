#ifndef NK_MAP_DATA_H
#define NK_MAP_DATA_H

#include "bn_color.h"
#include "bn_span.h"

#include "direction.h"
#include "nk_music.h"

// the shape of the maps' data; tools/maps.ts generates it from maps/*.tmx into gen/source/nk_maps.cpp
namespace nk
{

// how a cell behaves underfoot, in the order of tools/paint/scene.ts's BEHAVIOURS
enum class behaviour : uint8_t
{
    walk,
    solid,
    water,
    grass,
    ledge_down,
    counter,
    // a rock pool: wild monsters from the map's pool table
    pool,
    slide,
    // tall grass, waded in: wild monsters, like grass
    meadow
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
    // -1 for a spot, which only scripts warp to; it's stored a step back from where it puts you
    int8_t map;
    uint8_t warp;
    direction exit;
    // a locked door: the warp works once this flag is set (-1 when it's never locked)
    int16_t locked;
};

struct npc_data
{
    int8_t x;
    int8_t y;
    uint8_t sprite;
    direction facing;
    movement move;
    // what scripts call it: 2 on (0 is the player and 1 the npc running the script)
    int16_t name;
    int16_t script;
    // flags that decide whether it's there; -1 for none, and a show_if of -2 waits for a script to show it
    int16_t show_if;
    int16_t hide_if;
    // a trainer (data::trainers), or -1: it spots the player this many cells along where it faces
    int8_t trainer;
    int8_t sight;
    bool night_only;
    // still there once everyone else has gone (the finale's empty world)
    bool remains;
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
    // and only once this flag is set, or -1
    int16_t needs;
};

// a pool of light at night, centred on a point in map pixels
struct light_data
{
    int16_t x;
    int16_t y;
};

// an area in the dark until its flag is set (a switch lit it). the dark areas still dark are drawn
// as one rectangle, their bounding box, so they're laid out to light from the way in
struct dark_data
{
    int8_t x;
    int8_t y;
    int8_t width;
    int8_t height;
    int16_t unless;
};

struct connection_data
{
    // -1 for none
    int8_t map;
    // where the other map's first column (north, south) or row (west, east) is in this one
    int8_t offset;
    // -1 for an open connection; otherwise the flag that opens it
    int16_t locked;
};

// a painted layer (tools/canvas.ts): its 8x8 4bpp tiles, and its cells row by row, each a tile index
// (0 is blank) | palette bank << 16. it covers the map and its margin; nullptr cells for an empty layer
struct canvas_layer
{
    const uint32_t* tiles;
    const uint32_t* cells;
};

// a family's palette: 14 banks of 16 colours, and their night colours (nullptr indoors)
struct palette_data
{
    bn::span<const bn::color> day;
    const bn::color* night;
};

// a candle stand: pressing a at it lights it, until the player leaves the map
struct candle_data
{
    int8_t x;
    int8_t y;
};

struct map_variant
{
    canvas_layer ground;
    canvas_layer over;
    const behaviour* behaviours;
    // -2: low tide, otherwise a script flag
    int16_t condition;
    // the ground part way there, for water that rises and falls; empty where it changes at once
    bn::span<const canvas_layer> stages;
};

struct map_data
{
    // shown when the player arrives; nullptr for none
    const char* name;
    int8_t width;
    int8_t height;
    canvas_layer ground;
    // what's drawn over the actors
    canvas_layer over;
    // the map's top left in the world, in 8 px tiles: connected maps share one world
    int16_t world_x;
    int16_t world_y;
    // its family's palette, in maps::palettes
    uint8_t palette;
    const behaviour* behaviours;
    bn::span<const warp_data> warps;
    bn::span<const npc_data> npcs;
    bn::span<const sign_data> signs;
    bn::span<const trigger_data> triggers;
    bn::span<const light_data> lights;
    bn::span<const dark_data> darks;
    // a candlelit map is dark but for the player's own small light and the candles they've lit
    bn::span<const candle_data> candles;
    bool candlelit;
    connection_data north;
    connection_data south;
    connection_data west;
    connection_data east;
    // inside, where the time of day doesn't show
    bool indoor;
    // its wild monsters: an index into data::encounters, or -1 for none; in grass, and in rock pools
    int8_t encounters;
    int8_t pool_encounters;
    // where its battles are fought: assets::backdrops
    uint8_t backdrop;
    const map_variant* variant;
    // where deepcaller rests at night once the story's over, or -1
    int8_t sleeper_x;
    int8_t sleeper_y;
    music::track song;
};

}

#endif
