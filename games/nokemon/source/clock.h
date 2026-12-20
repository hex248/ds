#ifndef NK_CLOCK_H
#define NK_CLOCK_H

namespace nk::clock
{

// how dark it is, from 0 (day) to this (night)
constexpr int darkest = 16;

// 1 real minute is 1 game hour: a game minute every second
void tick();

[[nodiscard]] int hour();

[[nodiscard]] int minute();

// full night from 20:00 to 05:00, dawn until 07:00, dusk from 18:00
[[nodiscard]] int darkness();

}

#endif
