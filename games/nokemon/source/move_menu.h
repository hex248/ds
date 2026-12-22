#ifndef NK_MOVE_MENU_H
#define NK_MOVE_MENU_H

#include "bn_sprite_ptr.h"
#include "bn_vector.h"

#include "menu.h"
#include "monster.h"
#include "ui_layer.h"

namespace nk
{

// a monster's four moves in battle, over the message box, with the pp and type of the one pointed at
class move_menu
{

public:
    // y: the message box's top, in the layer's tiles
    move_menu(ui_layer& layer, int y, const monster& user, int selected);

    // menu::waiting, menu::cancelled, or a slot with a move that has pp left
    int update();

private:
    const monster& _user;
    menu _menu;
    bn::vector<bn::sprite_ptr, 8> _info;
    int _info_y;
    int _info_slot = -1;

    void _show_info(int slot);
};

}

#endif
