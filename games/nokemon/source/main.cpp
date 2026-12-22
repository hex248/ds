// nokémon: the field and its battles. see DESIGN.md for where it's going.
#include "bn_bg_palettes.h"
#include "bn_blending.h"
#include "bn_core.h"
#include "bn_unique_ptr.h"

#include "battle.h"
#include "boss.h"
#include "clock.h"
#include "ending.h"
#include "evolution.h"
#include "field.h"
#include "intro.h"
#include "menu.h"
#include "music.h"
#include "nk_assets.h"
#include "nk_maps.h"
#include "rising.h"
#include "rng.h"
#include "save.h"
#include "sfx.h"
#include "state.h"

namespace
{
    void next_frame()
    {
        nk::clock::tick();
        nk::music::update();
        nk::sfx::update();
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
            nk::music::update();
            nk::sfx::update();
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

    // the morning after the ending: everyone's back, and the player wakes up at home
    void finish_game()
    {
        nk::game_state& s = nk::state();
        s.flags.set(nk::script_data::flag::world_empty, false);
        s.flags.set(nk::script_data::flag::game_finished, true);
        s.minutes = 8 * 60;
        s.frames = 0;
        s.map = int8_t(nk::maps::start.map);
        s.x = int8_t(nk::maps::start.x);
        s.y = int8_t(nk::maps::start.y);
        s.facing = nk::direction::down;
        nk::heal_party();
        nk::save::write();
    }
}

int main()
{
    bn::core::init();
    bn::bg_palettes::set_transparent_color(nk::assets::backdrop);
    // the fog and the lights at night blend over what's under them
    bn::blending::set_transparency_alpha(0.375);

    nk::music::play(nk::music::track::title);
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
    bool scripted = false;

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

                // a story battle goes on win or lose; otherwise losing sends the player home. a script's
                // battle carries the script on unless it sent the player home
                bool story = trainer >= 0 && nk::data::trainers[trainer].story;
                bool sent_home = result == nk::battle::outcome::lost && ! story;
                nk::last_battle_caught = result == nk::battle::outcome::caught;
                nk::last_battle_won = result == nk::battle::outcome::won || nk::last_battle_caught;

                if(result == nk::battle::outcome::lost)
                {
                    nk::heal_party();
                }

                // to the last lantern the player used, or home
                if(sent_home)
                {
                    nk::game_state& s = nk::state();
                    s.map = s.wake_map;
                    s.x = s.wake_x;
                    s.y = s.wake_y;
                    s.facing = s.wake_facing;
                }

                field.reset(new nk::field(true, scripted && ! sent_home));

                if(sent_home)
                {
                    field->say(nk::state().wake_map < 0 ?
                                   "You ran all the way home through the fog. Your monsters have had a rest." :
                                   "You ran back to the lantern through the fog. Your monsters have had a rest.");
                }
            }
        }
        else
        {
            field->update();

            if(field->battle_ready() && field->rising_text())
            {
                const char* text = field->rising_text();
                field.reset();
                next_frame();
                bn::unique_ptr<nk::rising> scene(new nk::rising(text));

                while(! scene->done())
                {
                    scene->update();
                    next_frame();
                }

                scene.reset();
                next_frame();
                field.reset(new nk::field(true, true));
            }
            else if(field->battle_ready() && field->ending_waiting())
            {
                field.reset();
                next_frame();
                bn::unique_ptr<nk::ending> scene(new nk::ending());

                while(! scene->done())
                {
                    scene->update();
                    next_frame();
                }

                scene.reset();
                next_frame();
                finish_game();
                field.reset(new nk::field(true));
            }
            else if(field->battle_ready() && field->boss_waiting())
            {
                field.reset();
                next_frame();
                bn::unique_ptr<nk::boss> fight(new nk::boss());

                while(! fight->done())
                {
                    fight->update();
                    next_frame();
                }

                nk::last_battle_won = fight->won();
                nk::last_battle_caught = false;
                fight.reset();
                next_frame();
                field.reset(new nk::field(true, true));

                if(nk::last_battle_won)
                {
                    field->hide_sleeper();
                    field->set_music(nk::music::track::none);
                }
                else
                {
                    nk::heal_party();
                }
            }
            else if(field->battle_ready())
            {
                trainer = field->trainer();
                scripted = field->scripted_battle();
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
