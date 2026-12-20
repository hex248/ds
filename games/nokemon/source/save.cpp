#include "save.h"

#include "bn_sram.h"

#include "state.h"

namespace nk::save
{

namespace
{
    // "NKMN"; a save of another size is from another version of the game, and isn't read
    constexpr uint32_t magic = 0x4E4D4B4E;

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
        return s.magic == magic && s.size == sizeof(game_state) && s.checksum == checksum_of(s);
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
