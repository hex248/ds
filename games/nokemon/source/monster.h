#ifndef NK_MONSTER_H
#define NK_MONSTER_H

#include "nk_data.h"

namespace nk
{

constexpr int max_level = 100;
constexpr int max_moves = 4;

// the stats, in data::monster_data::base's order
enum class stat_id : uint8_t
{
    hp,
    attack,
    defense,
    sp_attack,
    sp_defense,
    speed
};

// one monster the player owns, or a wild one: trivially copyable, so the save stores it as it is
struct monster
{
    uint8_t species = 0;
    uint8_t level = 1;
    // burn, poison, paralysis or sleep: confusion only lasts a battle
    data::status status = data::status::none;
    // turns left asleep
    uint8_t sleep_turns = 0;
    uint16_t hp = 0;
    int32_t exp = 0;
    // move ids; -1 for an empty slot
    int8_t moves[max_moves] = { -1, -1, -1, -1 };
    uint8_t pp[max_moves] = {};

    [[nodiscard]] const data::monster_data& data() const
    {
        return data::monsters[species];
    }

    [[nodiscard]] int stat(stat_id which) const;

    [[nodiscard]] int max_hp() const
    {
        return stat(stat_id::hp);
    }

    [[nodiscard]] bool fainted() const
    {
        return hp == 0;
    }

    [[nodiscard]] int move_count() const;

    [[nodiscard]] bool knows(int move) const;

    // into the first empty slot; false when all four are taken
    bool learn(int move);

    // full hp and pp, and no status
    void restore();

    // the moves it learns on reaching its current level, which it doesn't know yet
    [[nodiscard]] bn::span<const data::learn> learnable_now() const;
};

[[nodiscard]] monster make_monster(int species, int level);

// the experience a monster needs to reach a level
[[nodiscard]] int exp_for_level(const data::monster_data& data, int level);

}

#endif
