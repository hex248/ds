#ifndef NK_COMBAT_H
#define NK_COMBAT_H

#include "bn_string.h"
#include "bn_string_view.h"

#include "monster.h"

// the rules the ordinary battles and the boss's share
namespace nk
{

constexpr int max_stage = 6;

// by data::stat
constexpr bn::string_view stat_names[] = {
    "Attack", "Defense", "Sp. Attack", "Sp. Defense", "Speed", "accuracy", "evasiveness"
};

// when nothing has pp left: typeless, and it hurts the user too
constexpr data::move_data struggle = {
    "Struggle", data::type::normal, data::category::physical, 50, 0, 1, 0, false, data::effect::recoil, 100, 0,
    0, false, 25
};

[[nodiscard]] int apply_stage(int value, int stage);

// a move's chance to hit, by how far accuracy is over evasion
[[nodiscard]] int hit_chance(int accuracy, int stage);

// how well a type hits a pair of types (the same one twice for a single type): 0 to 16, where 4 is normal
[[nodiscard]] int effectiveness(data::type attack, data::type first, data::type second);
[[nodiscard]] int effectiveness(data::type attack, const monster& target);

[[nodiscard]] bool has_type(const monster& m, data::type type);

// gen 3's damage formula, before criticals, types and chance
[[nodiscard]] int base_damage(int level, int power, int attack, int defense);

[[nodiscard]] bn::string<96> sentence(const bn::string_view& a, const bn::string_view& b = "",
                                      const bn::string_view& c = "", const bn::string_view& d = "");

}

#endif
