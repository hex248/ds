// nokémon: the overworld for now. see DESIGN.md for where it's going.
#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_core.h"

#include "clock.h"
#include "field.h"
#include "nk_assets.h"

int main()
{
    bn::core::init();
    bn::bg_palettes::set_transparent_color(nk::assets::backdrop);
    // the fog and the lights at night blend over what's under them
    bn::blending::set_transparency_alpha(0.375);

    nk::field field;

    while(true)
    {
        field.update();
        nk::clock::tick();
        bn::core::update();
    }
}
