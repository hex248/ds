#include "move_menu.h"

#include "bn_array.h"

#include "ui_text.h"

namespace nk
{

namespace
{
    using ui_text::tone;

    constexpr int menu_width = 20;
    constexpr int info_width = 10;
    constexpr int height = 5;
    constexpr int info_x = menu_width * ui_layer::tile + 8;

    constexpr bn::string_view type_names[] = {
        "Normal", "Fire", "Water", "Grass", "Electric", "Ground", "Rock", "Flying", "Bug", "Poison", "Ghost", "Dark"
    };

    [[nodiscard]] bn::array<bn::string_view, max_moves> names_of(const monster& user)
    {
        bn::array<bn::string_view, max_moves> names;

        for(int slot = 0; slot < max_moves; ++slot)
        {
            names[slot] = user.moves[slot] >= 0 ? bn::string_view(data::moves[user.moves[slot]].name) :
                                                  bn::string_view("-");
        }

        return names;
    }
}

move_menu::move_menu(ui_layer& layer, int y, const monster& user, int selected) :
    _user(user),
    _menu(layer, 0, y, menu_width, height, names_of(user), 2, true, selected),
    _info_y(layer.screen_y(y) + 4)
{
    layer.panel(menu_width, y, info_width, height);
    _show_info(selected);
}

int move_menu::update()
{
    int chosen = _menu.update();

    if(chosen == menu::waiting)
    {
        _show_info(_menu.selected());
    }
    else if(chosen >= 0 && (_user.moves[chosen] < 0 || ! _user.pp[chosen]))
    {
        return menu::waiting;
    }

    return chosen;
}

void move_menu::_show_info(int slot)
{
    if(slot == _info_slot)
    {
        return;
    }

    _info_slot = slot;
    _info.clear();

    if(_user.moves[slot] < 0)
    {
        return;
    }

    const data::move_data& move = data::moves[_user.moves[slot]];
    bn::string<16> pp = "PP ";
    pp.append(bn::to_string<4>(_user.pp[slot]));
    pp.push_back('/');
    pp.append(bn::to_string<4>(move.pp));
    ui_text::print(_info, info_x, _info_y, pp, _user.pp[slot] ? tone::bright : tone::dim);
    ui_text::print(_info, info_x, _info_y + 14, type_names[int(move.kind)], tone::dim);
}

}
