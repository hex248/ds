#include "ui_layer.h"

#include "bn_bg_palette_items_ui_palette.h"
#include "bn_bg_tiles.h"
#include "bn_memory.h"
#include "bn_regular_bg_item.h"
#include "bn_regular_bg_map_cell_info.h"
#include "bn_regular_bg_tiles_items_ui_tiles.h"

#include "nk_assets.h"

namespace nk
{

namespace
{
    using assets::ui_tile;

    constexpr int ui_priority = 0;
    // the bars' fills: 0 to 8 px a tile
    constexpr int bar_fills = 9;

    [[nodiscard]] bn::regular_bg_ptr create_bg(const bn::regular_bg_map_item& map_item)
    {
        // without an offset, the cells' tile indices are the tileset's own
        bn::bg_tiles::set_allow_offset(false);
        bn::regular_bg_item item(bn::regular_bg_tiles_items::ui_tiles, bn::bg_palette_items::ui_palette, map_item);
        bn::regular_bg_ptr result = item.create_bg(0, 0);
        bn::bg_tiles::set_allow_offset(true);
        return result;
    }
}

ui_layer::ui_layer(int origin_x, int origin_y) :
    _origin_x(origin_x),
    _origin_y(origin_y),
    _cells(new cells_data()),
    _map_item(_cells->cells[0], bn::size(columns, rows)),
    _bg(create_bg(_map_item)),
    _map(_bg.map())
{
    bn::memory::clear(_cells->cells);
    _bg.set_priority(ui_priority);
    _bg.set_top_left_position(origin_x, origin_y);
    _map.reload_cells_ref();
}

void ui_layer::set_origin(int x, int y)
{
    _origin_x = x;
    _origin_y = y;
    _bg.set_top_left_position(x, y);
}

void ui_layer::clear()
{
    bn::memory::clear(_cells->cells);
    _dirty = true;
}

void ui_layer::clear(int x, int y, int width, int height)
{
    for(int row = y; row < y + height; ++row)
    {
        for(int column = x; column < x + width; ++column)
        {
            _set(column, row, int(ui_tile::blank));
        }
    }
}

void ui_layer::panel(int x, int y, int width, int height)
{
    for(int row = y; row < y + height; ++row)
    {
        int band = row == y ? 0 : row == y + height - 1 ? 2 : 1;

        for(int column = x; column < x + width; ++column)
        {
            int side = column == x ? 0 : column == x + width - 1 ? 2 : 1;
            _set(column, row, int(ui_tile::panel_top_left) + band * 3 + side);
        }
    }
}

void ui_layer::bar(int x, int y, int width, int value, int max, bar_kind kind)
{
    int pixels = max > 0 ? (bn::max(value, 0) * width * tile + max - 1) / max : 0;

    // never empty while something's left, never full while something's missing
    if(value > 0 && pixels == 0)
    {
        pixels = 1;
    }

    if(value < max && pixels == width * tile)
    {
        --pixels;
    }

    ui_tile first = ui_tile::exp_0;

    if(kind == bar_kind::hp)
    {
        first = value * 2 > max ? ui_tile::good_0 : value * 5 > max ? ui_tile::mid_0 : ui_tile::low_0;
    }

    for(int column = 0; column < width; ++column)
    {
        int fill = bn::clamp(pixels - column * tile, 0, bar_fills - 1);
        _set(x + column, y, int(first) + fill);
    }
}

void ui_layer::set_visible(bool visible)
{
    _bg.set_visible(visible);
}

void ui_layer::update()
{
    if(_dirty)
    {
        _dirty = false;
        _map.reload_cells_ref();
    }
}

void ui_layer::_set(int x, int y, int tile_index)
{
    if(x < 0 || y < 0 || x >= columns || y >= rows)
    {
        return;
    }

    bn::regular_bg_map_cell& cell = _cells->cells[_map_item.cell_index(x, y)];
    bn::regular_bg_map_cell_info info(cell);
    info.set_tile_index(tile_index);
    info.set_palette_id(0);
    cell = info.cell();
    _dirty = true;
}

}
