#ifndef NK_TEXT_BOX_H
#define NK_TEXT_BOX_H

#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_string_view.h"
#include "bn_vector.h"

#include "ui_layer.h"

namespace nk
{

// the text box: 2-line pages typed out a letter at a time, wrapped to fit. its panel is drawn on a ui
// layer while it shows, or always, for the battle's box.
class text_box
{

public:
    // how a text ends
    enum class mode : uint8_t
    {
        // a or b finishes a page, then turns it, with the arrow
        wait,
        // pages turn by themselves after a moment (a or b hurries them), for the battle
        timed,
        // the last page stays until it's closed or replaced, for a question or a menu's prompt
        hold
    };

    // x, y, width and height in the layer's tiles
    text_box(ui_layer& layer, int x, int y, int width, int height, bool always_shown = false);

    void show(const bn::string_view& text, mode ending = mode::wait);

    // how wide its lines may be, in pixels: narrower while a menu covers part of it
    void set_line_width(int width)
    {
        _line_width = width;
    }

    void reset_line_width();

    [[nodiscard]] bool active() const
    {
        return _active;
    }

    // a held text has finished typing
    [[nodiscard]] bool typed() const
    {
        return _active && _shown >= _page_length && _page_end >= _text.size();
    }

    void close();

    // redraws its panel, after a menu over it has gone
    void redraw();

    void update();

private:
    ui_layer& _layer;
    int _x;
    int _y;
    int _width;
    int _height;
    bool _always_shown;
    int _line_width;
    mode _mode = mode::wait;
    bool _active = false;
    bn::sprite_ptr _arrow;
    bn::vector<bn::sprite_ptr, 16> _lines[2];
    bn::string<384> _text;
    // the current page: where it starts and ends in the text, and how many of its bytes are showing
    int _page_start = 0;
    int _page_end = 0;
    int _page_length = 0;
    int _shown = 0;
    // how many bytes of each line are drawn; -1 for none yet
    int _drawn[2] = { -1, -1 };
    int _frame = 0;

    void _start_page(int start);
    void _draw();
    void _clear_lines();
};

}

#endif
