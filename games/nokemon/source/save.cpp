#include "save.h"

#include <stddef.h>

#include "bn_sram.h"

#include "state.h"

namespace nk::save
{

namespace
{
    // "NKM3" uses the byte before the variables for more flags. "NKM2" added the later trainer bits.
    constexpr uint32_t magic = 0x334D4B4E;
    constexpr uint32_t route3_magic = 0x324D4B4E;
    constexpr uint32_t earliest_magic = 0x4E4D4B4E;
    static_assert(offsetof(game_state, vars) == 4);
    constexpr int old_state_end = offsetof(game_state, beaten_later);
    static_assert(old_state_end % alignof(game_state) != 0);
    static_assert(sizeof(game_state) == (old_state_end + alignof(game_state) - 1) / alignof(game_state) *
                                        alignof(game_state));

    struct slot
    {
        uint32_t magic;
        uint32_t size;
        // which slot is newer
        uint32_t counter;
        game_state state;
        uint32_t checksum;
    };

    constexpr int slot_offset(int index)
    {
        return index * int((sizeof(slot) + 3) & ~3u);
    }

    static_assert(slot_offset(2) <= bn::sram::size());

    [[nodiscard]] uint32_t checksum_of(const slot& s)
    {
        // fletcher-style: catches flipped and reordered bytes
        const auto* bytes = reinterpret_cast<const uint8_t*>(&s.state);
        uint32_t a = 1;
        uint32_t b = 0;

        for(int index = 0; index < int(sizeof(game_state)); ++index)
        {
            a = (a + bytes[index]) % 65521;
            b = (b + a) % 65521;
        }

        return ((b << 16) | a) ^ s.counter;
    }

    [[nodiscard]] bool valid(const slot& s)
    {
        return (s.magic == magic || s.magic == route3_magic || s.magic == earliest_magic) && s.size == sizeof(game_state) &&
               s.checksum == checksum_of(s);
    }

    // the newest valid slot, or -1
    [[nodiscard]] int newest(slot& result)
    {
        int found = -1;
        uint32_t counter = 0;

        for(int index = 0; index < 2; ++index)
        {
            slot s;
            bn::sram::read_offset(s, slot_offset(index));

            if(valid(s) && (found < 0 || s.counter > counter))
            {
                found = index;
                counter = s.counter;
                result = s;
            }
        }

        return found;
    }
}

bool load()
{
    slot s;

    if(newest(s) < 0)
    {
        return false;
    }

    state() = s.state;
    if(s.magic != magic)
    {
        state().flags.bytes[3] = 0;
    }
    if(s.magic == earliest_magic)
    {
        state().beaten_later = {};
    }

    return true;
}

bool exists()
{
    slot s;
    return newest(s) >= 0;
}

void write()
{
    slot s;
    int found = newest(s);
    uint32_t counter = found < 0 ? 1 : s.counter + 1;
    s.magic = magic;
    s.size = sizeof(game_state);
    s.counter = counter;
    s.state = state();
    s.checksum = checksum_of(s);
    bn::sram::write_offset(s, slot_offset(found == 0 ? 1 : 0));
}

}
