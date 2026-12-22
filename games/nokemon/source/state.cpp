#include "state.h"

namespace nk
{

game_state& state()
{
    static game_state result;
    return result;
}

void reset_state()
{
    state() = game_state();
}

bool add_monster(const monster& added)
{
    game_state& s = state();
    s.seen.set(added.species, true);
    s.caught.set(added.species, true);

    if(s.party_count < party_size)
    {
        s.party[s.party_count++] = added;
        return true;
    }

    if(s.box_count < box_size)
    {
        s.box[s.box_count++] = added;
        return true;
    }

    return false;
}

int first_able()
{
    game_state& s = state();

    for(int index = 0; index < s.party_count; ++index)
    {
        if(! s.party[index].fainted())
        {
            return index;
        }
    }

    return -1;
}

void heal_party()
{
    game_state& s = state();

    for(int index = 0; index < s.party_count; ++index)
    {
        s.party[index].restore();
    }
}

bool deposit(int party_index)
{
    game_state& s = state();

    if(s.party_count <= 1 || s.box_count >= box_size)
    {
        return false;
    }

    s.box[s.box_count++] = s.party[party_index];

    for(int index = party_index; index < s.party_count - 1; ++index)
    {
        s.party[index] = s.party[index + 1];
    }

    --s.party_count;
    return true;
}

bool withdraw(int box_index)
{
    game_state& s = state();

    if(s.party_count >= party_size)
    {
        return false;
    }

    s.party[s.party_count++] = s.box[box_index];

    for(int index = box_index; index < s.box_count - 1; ++index)
    {
        s.box[index] = s.box[index + 1];
    }

    --s.box_count;
    return true;
}

}
