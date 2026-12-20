#include "state.h"

namespace nk
{

game_state& state()
{
    static game_state result;
    return result;
}

}
