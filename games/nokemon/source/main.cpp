// nokémon: the scaffold. the hollowmere test screen, the cloaked figure standing by the house, the
// player walking the 16px grid, and the location popup on arrival.
#include "bn_bg_palettes.h"
#include "bn_color.h"
#include "bn_core.h"
#include "bn_regular_bg_items_hollowmere.h"
#include "bn_regular_bg_ptr.h"
#include "bn_sprite_items_cloak.h"
#include "bn_sprite_ptr.h"

#include "nk_assets.h"
#include "player.h"
#include "popup.h"

int main()
{
    bn::core::init();
    bn::bg_palettes::set_transparent_color(
            bn::color(nk::assets::backdrop_red, nk::assets::backdrop_green, nk::assets::backdrop_blue));

    bn::regular_bg_ptr stage = bn::regular_bg_items::hollowmere.create_bg(0, 0);
    stage.set_top_left_position(0, 0);

    bn::sprite_ptr cloak = bn::sprite_items::cloak.create_sprite(0, 0);
    cloak.set_top_left_position(nk::assets::cloak_x, nk::assets::cloak_y);
    cloak.set_z_order(-(nk::assets::cloak_y + 32));

    nk::player player(nk::assets::player_column, nk::assets::player_row);
    nk::popup popup(nk::assets::popup_name);

    while(true)
    {
        player.update();
        popup.update();
        bn::core::update();
    }
}
