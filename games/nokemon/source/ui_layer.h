#ifndef NK_UI_LAYER_H
#define NK_UI_LAYER_H

#include "bn_regular_bg_map_cell.h"
#include "bn_regular_bg_map_item.h"
#include "bn_regular_bg_map_ptr.h"
#include "bn_regular_bg_ptr.h"
#include "bn_unique_ptr.h"

namespace nk
{

// how full a bar is drawn: the hp colours by how much is left, or experience
enum class bar_kind : uint8_t
{
    hp,
    exp
};

// the ui's background: panels and bars laid out on an 8px grid at run time, over everything else. its
// origin (the top left of tile 0, 0) can sit anywhere on the screen, so panels line up with the art.
// the text on it is sprites (ui_text.h).
class ui_layer
{

public:
    static constexpr int columns = 32;
    static constexpr int rows = 32;
    static constexpr int tile = 8;

    ui_layer(int origin_x, int origin_y);

    [[nodiscard]] int origin_x() const
    {
        return _origin_x;
    }

    [[nodiscard]] int origin_y() const
    {
        return _origin_y;
    }

    // a tile's top left on the screen
    [[nodiscard]] int screen_x(int column) const
    {
        return _origin_x + column * tile;
    }

    [[nodiscard]] int screen_y(int row) const
    {
        return _origin_y + row * tile;
    }

    void set_origin(int x, int y);

    void clear();

    void clear(int x, int y, int width, int height);

    // the bible's panel, at least 2x2 tiles
    void panel(int x, int y, int width, int height);

    // a bar along a row of tiles, inside a panel
    void bar(int x, int y, int width, int value, int max, bar_kind kind);

    void set_visible(bool visible);

    // sends the changes to the screen; once a frame
    void update();

private:
    struct cells_data
    {
        alignas(int) bn::regular_bg_map_cell cells[columns * rows];
    };

    int _origin_x;
    int _origin_y;
    bn::unique_ptr<cells_data> _cells;
    bn::regular_bg_map_item _map_item;
    bn::regular_bg_ptr _bg;
    bn::regular_bg_map_ptr _map;
    bool _dirty = false;

    void _set(int x, int y, int tile_index);
};

}

#endif
