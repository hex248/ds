#ifndef NK_CANVAS_BG_H
#define NK_CANVAS_BG_H

#include "bn_bg_palette_ptr.h"
#include "bn_camera_ptr.h"
#include "bn_regular_bg_map_item.h"
#include "bn_regular_bg_map_ptr.h"
#include "bn_regular_bg_ptr.h"
#include "bn_regular_bg_tiles_ptr.h"
#include "bn_unique_ptr.h"

#include "map_data.h"

namespace nk
{

// a painted map layer, far bigger than video memory holds, streamed in as the camera moves: only the
// tiles on screen are loaded. each world tile has a fixed slot (its world column mod 32, row mod 22),
// so a connected map loads the same tiles into the same slots and crossing into it doesn't flicker.
class canvas_bg
{

public:
    canvas_bg(const bn::bg_palette_ptr& palette, int priority, const bn::camera_ptr& camera);

    // shows a map's layer from the next update
    void load(const canvas_layer& layer, const map_data& data);

    // loads what's come on screen; camera_x and camera_y are the screen's top left in map pixels
    void update(int camera_x, int camera_y);

    void set_blending_enabled(bool enabled)
    {
        _bg.set_blending_enabled(enabled);
    }

    void set_visible(bool visible)
    {
        _bg.set_visible(visible);
    }

private:
    static constexpr int ring_columns = 32;
    static constexpr int ring_rows = 22;
    static constexpr int map_size = 32;

    struct cells_data
    {
        alignas(int) bn::regular_bg_map_cell cells[map_size * map_size];
    };

    bn::unique_ptr<cells_data> _cells;
    bn::regular_bg_map_item _map_item;
    bn::regular_bg_tiles_ptr _tiles;
    bn::regular_bg_map_ptr _map;
    bn::regular_bg_ptr _bg;
    canvas_layer _layer = {};
    // the canvas in tiles, and the world tile at its top left
    int _width = 0;
    int _height = 0;
    int _left = 0;
    int _top = 0;
    // the map's top left in world pixels
    int _world_x = 0;
    int _world_y = 0;
    // the world tiles loaded, inclusive; none until the first update after a load
    bool _loaded = false;
    int _x0 = 0;
    int _y0 = 0;
    int _x1 = 0;
    int _y1 = 0;

    void _load_cell(int x, int y);
};

}

#endif
