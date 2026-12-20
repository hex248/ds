#include "canvas_bg.h"

#include "bn_bpp_mode.h"
#include "bn_display.h"
#include "bn_memory.h"
#include "bn_regular_bg_map_cell_info.h"
#include "bn_tile.h"

#include "nk_maps.h"

namespace nk
{

namespace
{
    constexpr int tile_size = 8;
    // 704 tiles: with butano's offset in its char block, still within the 1024 a background can index
    constexpr int slots = 32 * 22;
    constexpr int words_per_tile = 8;
    constexpr bn::tile blank_tile = {};

    [[nodiscard]] constexpr int floor_div(int value, int divisor)
    {
        return value >= 0 ? value / divisor : -((-value + divisor - 1) / divisor);
    }

    [[nodiscard]] constexpr int wrap(int value, int size)
    {
        int result = value % size;
        return result < 0 ? result + size : result;
    }
}

canvas_bg::canvas_bg(const bn::bg_palette_ptr& palette, int priority, const bn::camera_ptr& camera) :
    _cells(new cells_data()),
    _map_item(_cells->cells[0], bn::size(map_size, map_size)),
    _tiles(bn::regular_bg_tiles_ptr::allocate(slots, bn::bpp_mode::BPP_4, true)),
    _map(bn::regular_bg_map_ptr::create(_map_item, _tiles, palette)),
    _bg(bn::regular_bg_ptr::create(_map))
{
    bn::memory::clear(_cells->cells);
    bn::span<bn::tile> vram = *_tiles.vram();
    bn::memory::clear(slots, vram[0]);
    _map.reload_cells_ref();
    _bg.set_camera(camera);
    _bg.set_priority(priority);
}

void canvas_bg::load(const canvas_layer& layer, const map_data& data)
{
    constexpr int margin = maps::margin * 2;
    _layer = layer;
    _width = data.width * 2 + margin * 2;
    _height = data.height * 2 + margin * 2;
    _left = data.world_x - margin;
    _top = data.world_y - margin;
    _world_x = data.world_x * tile_size;
    _world_y = data.world_y * tile_size;
    _loaded = false;
    // the hardware map wraps every 256 px; world pixel p shows from its spot p mod 256
    _bg.set_top_left_position(-wrap(_world_x, map_size * tile_size), -wrap(_world_y, map_size * tile_size));
}

void canvas_bg::update(int camera_x, int camera_y)
{
    int x0 = floor_div(camera_x + _world_x, tile_size);
    int y0 = floor_div(camera_y + _world_y, tile_size);
    int x1 = floor_div(camera_x + _world_x + bn::display::width() - 1, tile_size);
    int y1 = floor_div(camera_y + _world_y + bn::display::height() - 1, tile_size);

    if(_loaded && x0 == _x0 && y0 == _y0 && x1 == _x1 && y1 == _y1)
    {
        return;
    }

    for(int y = y0; y <= y1; ++y)
    {
        for(int x = x0; x <= x1; ++x)
        {
            if(! _loaded || x < _x0 || x > _x1 || y < _y0 || y > _y1)
            {
                _load_cell(x, y);
            }
        }
    }

    _loaded = true;
    _x0 = x0;
    _y0 = y0;
    _x1 = x1;
    _y1 = y1;
    _map.reload_cells_ref();
}

void canvas_bg::_load_cell(int x, int y)
{
    int column = x - _left;
    int row = y - _top;
    uint32_t value = 0;

    if(_layer.cells && column >= 0 && row >= 0 && column < _width && row < _height)
    {
        value = _layer.cells[row * _width + column];
    }

    int index = int(value & 0xffff);
    int slot = wrap(y, ring_rows) * ring_columns + wrap(x, ring_columns);
    bn::span<bn::tile> vram = *_tiles.vram();
    const bn::tile& source = index ? *reinterpret_cast<const bn::tile*>(_layer.tiles + index * words_per_tile)
                                   : blank_tile;
    bn::memory::copy(source, 1, vram[slot]);
    bn::regular_bg_map_cell& cell = _cells->cells[wrap(y, map_size) * map_size + wrap(x, map_size)];

    bn::regular_bg_map_cell_info info;
    info.set_tile_index(slot);
    info.set_palette_id(int(value >> 16));
    cell = info.cell();
}

}
