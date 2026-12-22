#include "ending.h"

#include "bn_bg_palette_ptr.h"
#include "bn_bg_palettes.h"
#include "bn_display.h"
#include "bn_keypad.h"
#include "bn_math.h"
#include "bn_regular_bg_items_dawn_shore.h"
#include "bn_regular_bg_items_dawn_sky.h"
#include "bn_sprite_items_dawn_sun.h"
#include "bn_sprite_items_player_dance.h"
#include "bn_sprite_palettes.h"
#include "bn_string.h"

#include "music.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    using ui_text::tone;

    // the sky, with the sun and the credits over it; the shore, which hides them until they've risen
    constexpr int sky_priority = 3;
    constexpr int shore_priority = 2;
    constexpr int dancer_priority = 1;
    constexpr int sun_z = 1;
    constexpr int player_z = -1;

    constexpr int fade_frames = 64;
    // the night left in the colours at the start, gone once the sun's up
    constexpr bn::color night(4, 3, 9);
    constexpr bn::fixed night_left = 0.7;
    constexpr int sunrise_frames = 900;
    constexpr int sun_x = 118;
    constexpr int sun_low = 88;
    constexpr int sun_high = 50;

    constexpr int beat_frames = 24;
    constexpr int hop = 9;
    constexpr int feet = 154;
    constexpr int back_feet = 142;
    constexpr int player_x = 36;
    constexpr int partner_x = 124;
    constexpr int entrance_frames = 40;

    constexpr int line_start = 92;
    constexpr int line_end = -16;
    constexpr int line_height = 14;
    constexpr bn::fixed roll_speed = bn::fixed(1) / 4;
    constexpr int hurry = 5;
    // everyone's dance before a ends it
    constexpr int together_frames = 180;

    // the player's poses, by beat: player_dance's figures are left, up, right and down
    constexpr int steps[] = { 0, 1, 2, 1, 0, 1, 2, 1, 3, 1, 3, 1, 0, 2, 0, 1 };

    struct credit
    {
        bn::string_view text;
        tone shade = tone::bright;
    };

    constexpr credit credits[] = {
        { "Nokémon" }, { "" },
        { "A game by", tone::dim }, { "Oliver Bryan" }, { "" }, { "" },
        { "With", tone::dim }, { "Dad" }, { "Edith" }, { "Lizzy of Wirefield" }, { "Willow of Gravenhurst" },
        { "Old Gil of Brinemouth" }, { "" },
        { "And", tone::dim }, { "Alma, Wren and Hal" }, { "Ossie and Netta" }, { "Nellie and Kit" },
        { "the widow and her key" }, { "" }, { "" },
        { "The Sleeper", tone::dim }, { "Deepcaller" }, { "" }, { "" },
        { "Built with", tone::dim }, { "Butano, by GValiente" }, { "" },
        { "Figure", tone::dim }, { "from Blender's CC0 base mesh" }, { "" }, { "" },
        { "Everyone got home safely.", tone::dim }, { "Nobody knows why they were out." },
    };
    constexpr int credits_count = int(sizeof(credits) / sizeof(credits[0]));
    constexpr int roll_height = (credits_count - 1) * line_height + line_start - line_end;

    void fade(bn::fixed amount)
    {
        bn::bg_palettes::set_fade(bn::color(0, 0, 0), amount);
        bn::sprite_palettes::set_fade(bn::color(0, 0, 0), amount);
    }

    // how high off the sand a dancer is, this far into a beat
    [[nodiscard]] int hop_at(int frame)
    {
        int f = frame % beat_frames;
        return (f * (beat_frames - f) * hop * 4) / (beat_frames * beat_frames);
    }

    [[nodiscard]] int top_of(int species, int feet_y)
    {
        return feet_y - data::monsters[species].front_bottom;
    }

    void print_centred(bn::ivector<bn::sprite_ptr>& out, int y, const bn::string_view& text, tone shade)
    {
        ui_text::print(out, (bn::display::width() - ui_text::width(text)) / 2, y, text, shade);

        for(bn::sprite_ptr& letters : out)
        {
            letters.set_bg_priority(sky_priority);
        }
    }
}

ending::ending() :
    _sky(bn::regular_bg_items::dawn_sky.create_bg(0, 0)),
    _shore(bn::regular_bg_items::dawn_shore.create_bg(0, 0)),
    _sun(bn::sprite_items::dawn_sun.create_sprite(0, 0)),
    _player(bn::sprite_items::player_dance)
{
    fade(1);
    music::cut(music::track::dance);
    _sky.set_priority(sky_priority);
    _sky.set_top_left_position(0, 0);
    _shore.set_priority(shore_priority);
    _shore.set_top_left_position(0, 0);
    _sun.set_bg_priority(sky_priority);
    _sun.set_z_order(sun_z);
    _player.set_bg_priority(dancer_priority);
    _player.set_z_order(player_z);
}

void ending::update()
{
    if(_done)
    {
        return;
    }

    ++_frame;

    if(_frame <= fade_frames)
    {
        fade(1 - bn::fixed(_frame) / fade_frames);
    }

    bn::fixed up = bn::fixed(bn::min(_frame, sunrise_frames)) / sunrise_frames;
    _sun.set_top_left_position(sun_x, sun_low + (sun_high - sun_low) * up);
    bn::bg_palette_ptr sky = _sky.palette();
    bn::bg_palette_ptr shore = _shore.palette();
    sky.set_fade(night, night_left * (1 - up));
    shore.set_fade(night, night_left * (1 - up));

    if(_together < 0)
    {
        _roll();
    }
    else
    {
        ++_together;

        if(! _fade_out && _together > together_frames && (bn::keypad::a_pressed() || bn::keypad::start_pressed()))
        {
            _fade_out = 1;
        }
    }

    _dance();

    if(_fade_out)
    {
        fade(bn::fixed(bn::min(_fade_out, fade_frames)) / fade_frames);
        _done = ++_fade_out > fade_frames + 1;
    }
}

void ending::_roll()
{
    bn::fixed step = bn::keypad::a_held() ? roll_speed * hurry : roll_speed;
    _risen += step;

    for(line& shown : _lines)
    {
        shown.y -= step;

        for(bn::sprite_ptr& letters : shown.letters)
        {
            letters.set_y(letters.y() - step);
        }
    }

    if(! _lines.empty() && _lines.front().y < line_end)
    {
        _lines.erase(_lines.begin());
    }

    if(_next_line < credits_count && _risen >= _next_line * line_height)
    {
        const credit& next = credits[_next_line];
        ++_next_line;

        if(! next.text.empty())
        {
            _lines.emplace_back();
            _lines.back().y = line_start;
            print_centred(_lines.back().letters, line_start, next.text, next.shade);
        }
    }

    if(_risen >= roll_height)
    {
        _bring_together();
        return;
    }

    // the party share the roll out between them
    const game_state& s = state();
    int dancer = bn::min((_risen * s.party_count / roll_height).integer(), s.party_count - 1);

    if(dancer != _dancer)
    {
        _dancer = dancer;
        _solo_frame = 0;
        _partners.clear();
        _partners.emplace_back(s.party[dancer].data().front, bn::display::width(), 0);
        _partners.back().set_bg_priority(dancer_priority);
    }
}

void ending::_bring_together()
{
    const game_state& s = state();
    _together = 0;
    _lines.clear();
    _partners.clear();

    for(int index = 0; index < s.party_count; ++index)
    {
        _partners.emplace_back(s.party[index].data().front, bn::display::width(), 0);
        _partners.back().set_bg_priority(dancer_priority);
    }

    _lines.emplace_back();
    print_centred(_lines.back().letters, 10, "The End", tone::bright);
    _lines.emplace_back();
    bn::string<48> thanks = "Thank you for playing, ";
    thanks.append(s.name);
    thanks.push_back('.');
    print_centred(_lines.back().letters, 26, thanks, tone::dim);
}

void ending::_dance()
{
    const game_state& s = state();
    int beat = _frame / beat_frames;
    int pose = steps[beat % int(sizeof(steps) / sizeof(steps[0]))];
    bool together = _together >= 0;
    // in the middle of the party at the end, unless there's only one of them
    bool centred = together && s.party_count > 1;
    int x = centred ? (bn::display::width() - portrait::width) / 2 : player_x;
    // he crouches on the down beats, and is off the ground on the others
    int up = pose == 3 ? 0 : hop_at(_frame);
    _player.set_frame(bn::sprite_items::player_dance, pose);
    _player.set_top_left_position(x, feet + 4 - portrait::height - up);
    ++_solo_frame;

    for(int index = 0; index < _partners.size(); ++index)
    {
        front_sprite& partner = _partners[index];
        const monster& m = s.party[together ? index : _dancer];
        int spot = partner_x;
        int feet_y = feet;

        if(centred)
        {
            spot = index * (bn::display::width() - front_sprite::size) / (s.party_count - 1);
            feet_y = back_feet;
        }

        // they come hopping in from the side
        int in = bn::min(_solo_frame, entrance_frames);

        if(! together)
        {
            spot += ((bn::display::width() - partner_x) * (entrance_frames - in)) / entrance_frames;
        }

        // half a beat behind him, and each other, swaying from foot to foot
        int f = _frame + beat_frames / 2 + index * beat_frames / 3;
        int sway = (bn::degrees_lut_sin(bn::fixed((f * 180 / beat_frames) % 360)) * 5).round_integer();
        partner.set_frame((f / beat_frames) % 2);
        partner.set_position(spot + sway, top_of(m.species, feet_y) - hop_at(f));
    }
}

}
