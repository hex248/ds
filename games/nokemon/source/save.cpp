#include "save.h"

#include <stddef.h>
#include <string.h>

#include "bn_sram.h"

#include "state.h"

namespace nk::save
{

namespace
{
    // "NKM4" widened the flags from 4 bytes to 8. "NKM3" used the byte before the variables for more
    // flags, and "NKM2" added the later trainer bits.
    constexpr uint32_t magic = 0x344D4B4E;
    constexpr uint32_t tide_magic = 0x334D4B4E;
    constexpr uint32_t route3_magic = 0x324D4B4E;
    constexpr uint32_t earliest_magic = 0x4E4D4B4E;

    constexpr int old_flags_size = 4;
    constexpr int flags_growth = int(sizeof(game_state::flags)) - old_flags_size;
    static_assert(offsetof(game_state, flags) == 0);
    static_assert(offsetof(game_state, vars) == old_flags_size + flags_growth);
    // everything after the flags moved along by whole words, so the old layout is this one less the gap
    static_assert(flags_growth % alignof(game_state) == 0);
    constexpr int old_state_size = int(sizeof(game_state)) - flags_growth;

    template<int StateSize>
    struct slot
    {
        uint32_t magic;
        uint32_t size;
        // which slot is newer
        uint32_t counter;
        alignas(4) uint8_t state[StateSize];
        uint32_t checksum;
    };

    using new_slot = slot<int(sizeof(game_state))>;
    using old_slot = slot<old_state_size>;

    // the old slots were at the start; the new ones leave them alone, so an old save survives its first
    // save in the new layout being cut short
    constexpr int new_slots = 0x2000;
    static_assert(int(sizeof(old_slot)) * 2 <= new_slots);
    static_assert(new_slots + int(sizeof(new_slot)) * 2 <= bn::sram::size());

    template<int StateSize>
    [[nodiscard]] uint32_t checksum_of(const slot<StateSize>& s)
    {
        // fletcher-style: catches flipped and reordered bytes
        uint32_t a = 1;
        uint32_t b = 0;

        for(uint8_t byte : s.state)
        {
            a = (a + byte) % 65521;
            b = (b + a) % 65521;
        }

        return ((b << 16) | a) ^ s.counter;
    }

    [[nodiscard]] bool known(const new_slot& s)
    {
        return s.magic == magic;
    }

    [[nodiscard]] bool known(const old_slot& s)
    {
        return s.magic == tide_magic || s.magic == route3_magic || s.magic == earliest_magic;
    }

    // the newest valid slot of the two from this offset on, or -1
    template<typename Slot>
    [[nodiscard]] int newest(int offset, Slot& result)
    {
        int found = -1;

        for(int index = 0; index < 2; ++index)
        {
            Slot s;
            bn::sram::read_offset(s, offset + index * int(sizeof(Slot)));

            if(known(s) && s.size == sizeof(s.state) && s.checksum == checksum_of(s) &&
               (found < 0 || s.counter > result.counter))
            {
                found = index;
                result = s;
            }
        }

        return found;
    }

    // throwing a stone jar once took a plain one, and with none left the count wrapped round to 255. more
    // than a bag holds can only have come from that
    void mend_jars()
    {
        constexpr int bag_limit = 99;
        constexpr int fair_count = 10;
        uint8_t& jars = state().bag[data::item::jar];

        if(jars > bag_limit)
        {
            jars = fair_count;
        }
    }
}

bool load()
{
    auto* bytes = reinterpret_cast<uint8_t*>(&state());
    new_slot s;

    if(newest(new_slots, s) >= 0)
    {
        memcpy(bytes, s.state, sizeof(s.state));
        mend_jars();
        return true;
    }

    old_slot old;

    if(newest(0, old) < 0)
    {
        return false;
    }

    memset(bytes, 0, old_flags_size + flags_growth);
    // before "NKM3" the flags' last byte was padding
    memcpy(bytes, old.state, old.magic == tide_magic ? old_flags_size : old_flags_size - 1);
    memcpy(bytes + old_flags_size + flags_growth, old.state + old_flags_size, old_state_size - old_flags_size);

    if(old.magic == earliest_magic)
    {
        state().beaten_later = {};
    }

    mend_jars();
    return true;
}

bool exists()
{
    new_slot s;
    old_slot old;
    return newest(new_slots, s) >= 0 || newest(0, old) >= 0;
}

void write()
{
    new_slot s;
    int found = newest(new_slots, s);
    uint32_t counter = found < 0 ? 1 : s.counter + 1;
    s.magic = magic;
    s.size = sizeof(s.state);
    s.counter = counter;
    memcpy(s.state, &state(), sizeof(s.state));
    s.checksum = checksum_of(s);
    bn::sram::write_offset(s, new_slots + (found == 0 ? int(sizeof(new_slot)) : 0));
}

}
