#include "combat.h"

namespace nk
{

int apply_stage(int value, int stage)
{
    return stage >= 0 ? (value * (2 + stage)) / 2 : (value * 2) / (2 - stage);
}

int hit_chance(int accuracy, int stage)
{
    int clamped = bn::clamp(stage, -max_stage, max_stage);
    return clamped >= 0 ? (accuracy * (3 + clamped)) / 3 : (accuracy * 3) / (3 - clamped);
}

int effectiveness(data::type attack, data::type first, data::type second)
{
    int result = data::chart[int(attack)][int(first)];
    return first == second ? result * 2 : result * data::chart[int(attack)][int(second)];
}

int effectiveness(data::type attack, const monster& target)
{
    const data::monster_data& data = target.data();
    return effectiveness(attack, data.types[0], data.types_count > 1 ? data.types[1] : data.types[0]);
}

bool has_type(const monster& m, data::type type)
{
    const data::monster_data& data = m.data();
    return data.types[0] == type || (data.types_count > 1 && data.types[1] == type);
}

int base_damage(int level, int power, int attack, int defense)
{
    return ((2 * level / 5 + 2) * power * attack / bn::max(defense, 1)) / 50 + 2;
}

bn::string<96> sentence(const bn::string_view& a, const bn::string_view& b, const bn::string_view& c,
                        const bn::string_view& d)
{
    bn::string<96> result(a);
    result.append(b);
    result.append(c);
    result.append(d);
    return result;
}

}
