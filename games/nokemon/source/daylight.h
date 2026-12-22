#ifndef NK_DAYLIGHT_H
#define NK_DAYLIGHT_H

#include "bn_color.h"
#include "bn_span.h"
#include "bn_vector.h"

#include "clock.h"

namespace nk::daylight
{

// sets a palette's colours between its day colours and its night ones (tools/daylight.ts), by how dark
// it is (0 to clock::darkest)
template<class Palette>
void tint(Palette& palette, const bn::span<const bn::color>& day, const bn::color* night, int darkness)
{
    bn::vector<bn::color, 256> colours;

    for(int index = 0, count = day.size(); index < count; ++index)
    {
        bn::color from = day[index];
        bn::color to = night ? night[index] : from;
        colours.emplace_back(from.red() + ((to.red() - from.red()) * darkness) / clock::darkest,
                             from.green() + ((to.green() - from.green()) * darkness) / clock::darkest,
                             from.blue() + ((to.blue() - from.blue()) * darkness) / clock::darkest);
    }

    palette.set_colors(bn::span<const bn::color>(colours.data(), colours.size()));
}

}

#endif
