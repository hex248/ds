#ifndef NK_MENU_H
#define NK_MENU_H

#include "bn_span.h"
#include "bn_sprite_ptr.h"
#include "bn_string_view.h"
#include "bn_vector.h"

#include "ui_layer.h"

namespace nk
{

// a panel of options with the cursor: up and down (and left and right in columns) move it, a chooses
// and b cancels. the chosen option is bright, the rest dim. it clears its panel when it goes.
class menu
{

public:
    static constexpr int max_options = 8;
    // update()'s answers, besides an option's index
    static constexpr int waiting = -1;
    static constexpr int cancelled = -2;

    // x, y, width and height in the layer's tiles
    menu(ui_layer& layer, int x, int y, int width, int height, bn::span<const bn::string_view> options,
         int columns = 1, bool cancelable = true, int selected = 0);

    ~menu();

    menu(const menu&) = delete;
    menu& operator=(const menu&) = delete;

    [[nodiscard]] int selected() const
    {
        return _selected;
    }

    int update();

private:
    ui_layer& _layer;
    int _x;
    int _y;
    int _width;
    int _height;
    int _columns;
    int _count;
    bool _cancelable;
    int _selected;
    bn::vector<bn::vector<bn::sprite_ptr, 4>, max_options> _labels;
    bn::sprite_ptr _cursor;

    void _select(int index);
    [[nodiscard]] int _option_x(int index) const;
    [[nodiscard]] int _option_y(int index) const;
};

// a yes or no question's answer menu, just above a text box at the bottom of the screen
class yes_no
{

public:
    // x and y: the menu's bottom right tile. selected: 1 to start on no
    yes_no(ui_layer& layer, int right, int bottom, int selected = 0);

    // waiting, cancelled (b, which is no), 0 yes or 1 no
    int update()
    {
        return _menu.update();
    }

private:
    menu _menu;
};

}

#endif
