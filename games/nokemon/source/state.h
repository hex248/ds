#ifndef NK_STATE_H
#define NK_STATE_H

#include "bn_array.h"

#include "direction.h"
#include "monster.h"
#include "nk_data.h"
#include "nk_script_data.h"

namespace nk
{

constexpr int party_size = 4;
constexpr int box_size = 30;
// the player's name: up to 10 letters
constexpr int name_size = 10;

// a set of bits, as plain bytes: bn::bitset points at its own storage, so it can't be saved as it is
template<int Size>
struct bits
{
    uint8_t bytes[(Size + 7) / 8] = {};

    [[nodiscard]] bool operator[](int index) const
    {
        return bytes[index / 8] & (1 << (index % 8));
    }

    void set(int index, bool value)
    {
        if(value)
        {
            bytes[index / 8] = uint8_t(bytes[index / 8] | (1 << (index % 8)));
        }
        else
        {
            bytes[index / 8] = uint8_t(bytes[index / 8] & ~(1 << (index % 8)));
        }
    }
};

// everything a save keeps. trivially copyable: the save writes it to sram as it is
struct game_state
{
    // room for flags to come: the save's layout doesn't move until it's full
    static constexpr int flags_capacity = 64;
    static_assert(script_data::flags_count <= flags_capacity);
    bits<flags_capacity> flags;
    bn::array<int16_t, script_data::vars_count> vars = {};
    // the clock: minutes since midnight, and frames into the current minute
    int minutes = 8 * 60;
    int frames = 0;
    // where the player stands; map -1 for a new game's start
    int8_t map = -1;
    int8_t x = 0;
    int8_t y = 0;
    direction facing = direction::down;
    // where a lost battle wakes the player: the last magic lantern they used (map -1: at home)
    int8_t wake_map = -1;
    int8_t wake_x = 0;
    int8_t wake_y = 0;
    direction wake_facing = direction::down;
    bn::array<monster, party_size> party = {};
    int8_t party_count = 0;
    bn::array<monster, box_size> box = {};
    int8_t box_count = 0;
    // how many of each item
    bn::array<uint8_t, data::items_count> bag = {};
    int32_t money = 300;
    // steps left before the repellent wears off
    int16_t repel = 0;
    bits<data::monsters_count> seen;
    bits<data::monsters_count> caught;
    // keep the original trainer bits and name at their saved offsets
    static constexpr int early_trainers = 16;
    static constexpr int later_trainers = 8;
    static_assert(data::trainers_count <= early_trainers + later_trainers);
    bits<early_trainers> beaten;
    // the player's name, ending in a 0
    char name[name_size + 1] = {};
    bits<later_trainers> beaten_later;

    [[nodiscard]] bool has_beaten(int trainer) const
    {
        return trainer < early_trainers ? beaten[trainer] : beaten_later[trainer - early_trainers];
    }

    void mark_beaten(int trainer)
    {
        if(trainer < early_trainers)
        {
            beaten.set(trainer, true);
        }
        else
        {
            beaten_later.set(trainer - early_trainers, true);
        }
    }
};

[[nodiscard]] game_state& state();

// a new game: everything back to how it starts
void reset_state();

// into the party, or the box when the party is full; false when both are
bool add_monster(const monster& added);

// the party's first monster that can fight, or -1
[[nodiscard]] int first_able();

void heal_party();

// moves a monster from the party into the box (false if that would leave the party empty, or the box
// is full), or from the box into the party (false if the party is full)
bool deposit(int party_index);
bool withdraw(int box_index);

}

#endif
