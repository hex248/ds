// nokémon: the field and its battles. see DESIGN.md for where it's going.
#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_core.h"
#include "bn_unique_ptr.h"

#include "battle.h"
#include "clock.h"
#include "evolution.h"
#include "field.h"
#include "intro.h"
#include "menu.h"
#include "nk_assets.h"
#include "rng.h"
#include "save.h"
#include "state.h"

namespace
{
    void next_frame()
    {
        nk::clock::tick();
        // so how long the player takes changes what happens
        static_cast<void>(nk::rng().get());
        bn::core::update();
    }

    // with a save: carry on, or start again. true to carry on
    bool choose_game()
    {
        if(! nk::save::exists())
        {
            return false;
        }

        constexpr bn::string_view options[] = { "Continue", "New game" };
        nk::ui_layer layer(0, 0);
        nk::menu choice(layer, 10, 7, 10, 5, options, 1, false);

        while(true)
        {
            int chosen = choice.update();
            layer.update();
            bn::core::update();

            if(chosen >= 0)
            {
                if(chosen == 0)
                {
                    nk::save::load();
                }

                return chosen == 0;
            }
        }
    }
}

int main()
{
    bn::core::init();
    bn::bg_palettes::set_transparent_color(nk::assets::backdrop);
    // the fog and the lights at night blend over what's under them
    bn::blending::set_transparency_alpha(0.375);

    bool new_game = ! choose_game();

    if(new_game)
    {
        bn::unique_ptr<nk::intro> opening(new nk::intro());

        while(! opening->done())
        {
            opening->update();
            next_frame();
        }

        opening.reset();
        next_frame();
    }

    // after the intro, out of its fade
    bn::unique_ptr<nk::field> field(new nk::field(new_game));
    bn::unique_ptr<nk::battle> battle;
    int trainer = -1;

    while(true)
    {
        if(battle)
        {
            battle->update();
            nk::battle::outcome result = battle->result();

            if(result != nk::battle::outcome::none)
            {
                int evolving = battle->evolving();
                battle.reset();
                // butano frees video memory at the next frame, and the field needs the battle's
                next_frame();

                for(int index = 0; index < nk::party_size; ++index)
                {
                    if(evolving & (1 << index))
                    {
                        nk::evolution scene(index);

                        while(! scene.done())
                        {
                            scene.update();
                            next_frame();
                        }
                    }

                    next_frame();
                }

                // a story battle goes on win or lose; otherwise losing sends the player home
                bool story = trainer >= 0 && nk::data::trainers[trainer].story;
                bool sent_home = result == nk::battle::outcome::lost && ! story;

                if(result == nk::battle::outcome::lost)
                {
                    nk::heal_party();
                }

                if(sent_home)
                {
                    nk::state().map = -1;
                }

                field.reset(new nk::field(true, trainer >= 0 && ! sent_home));

                if(sent_home)
                {
                    field->say("You ran all the way home through the fog. Your monsters have had a rest.");
                }
            }
        }
        else
        {
            field->update();

            if(field->battle_ready())
            {
                trainer = field->trainer();
                int species = field->wild_species();
                int level = field->wild_level();
                int backdrop = field->backdrop();
                field.reset();
                next_frame();
                battle.reset(new nk::battle(trainer, species, level, backdrop));
            }
        }

        next_frame();
    }
}
