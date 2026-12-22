#include "monster.h"

namespace nk
{

int monster::stat(stat_id which) const
{
    // gen 3's formula, without individual values, effort or natures
    int value = (2 * data().base[int(which)] * level) / 100;
    return which == stat_id::hp ? value + level + 10 : value + 5;
}

int monster::move_count() const
{
    int result = 0;

    while(result < max_moves && moves[result] >= 0)
    {
        ++result;
    }

    return result;
}

bool monster::knows(int move) const
{
    for(int slot : moves)
    {
        if(slot == move)
        {
            return true;
        }
    }

    return false;
}

bool monster::learn(int move)
{
    int count = move_count();

    if(count == max_moves)
    {
        return false;
    }

    moves[count] = int8_t(move);
    pp[count] = data::moves[move].pp;
    return true;
}

void monster::restore()
{
    hp = uint16_t(max_hp());
    status = data::status::none;
    sleep_turns = 0;

    for(int slot = 0; slot < max_moves; ++slot)
    {
        if(moves[slot] >= 0)
        {
            pp[slot] = data::moves[moves[slot]].pp;
        }
    }
}

bn::span<const data::learn> monster::learnable_now() const
{
    bn::span<const data::learn> learns = data().learns;
    int first = 0;

    while(first < learns.size() && learns[first].level < level)
    {
        ++first;
    }

    int last = first;

    while(last < learns.size() && learns[last].level == level)
    {
        ++last;
    }

    return learns.subspan(first, last - first);
}

monster make_monster(int species, int level)
{
    monster result;
    result.species = uint8_t(species);
    result.level = uint8_t(level);
    result.exp = exp_for_level(result.data(), level);

    // the four most recent moves it could have learned by now
    for(const data::learn& learn : result.data().learns)
    {
        if(learn.level > level || result.knows(learn.move))
        {
            continue;
        }

        if(! result.learn(learn.move))
        {
            for(int slot = 0; slot < max_moves - 1; ++slot)
            {
                result.moves[slot] = result.moves[slot + 1];
            }

            result.moves[max_moves - 1] = -1;
            result.learn(learn.move);
        }
    }

    result.restore();
    return result;
}

int exp_for_level(const data::monster_data& data, int level)
{
    if(level <= 1)
    {
        return 0;
    }

    int cube = level * level * level;
    return data.slow ? (5 * cube) / 4 : (4 * cube) / 5;
}

}
