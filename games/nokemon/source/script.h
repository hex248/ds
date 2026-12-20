#ifndef NK_SCRIPT_H
#define NK_SCRIPT_H

#include "bn_vector.h"

#include "direction.h"

namespace nk
{

class field;

// runs the event scripts compiled by tools/script.ts. a script runs until it has to wait (for the text
// box, a walk or a pause), then carries on from there each frame until it ends.
class script
{

public:
    // self: the npc whose script it is, or -1
    void start(int id, int self);

    [[nodiscard]] bool running() const
    {
        return _pc >= 0;
    }

    void update(field& host);

    // where it is: a battle stops the script here, and the field picks it up again afterwards
    [[nodiscard]] int position() const
    {
        return _pc;
    }

    [[nodiscard]] int self() const
    {
        return _self;
    }

    void resume(int position, int self);

private:
    int _pc = -1;
    int _self = -1;
    int _wait = 0;
    bool _saying = false;
    // a yes or no question: where a no goes
    bool _asking = false;
    int _no = 0;
    // a walk in progress: who (0 the player, 1 self) and the steps left
    int _walker = -1;
    bn::vector<direction, 16> _steps;
    int _step = 0;

    // false while it waits
    [[nodiscard]] bool _ready(field& host);
};

}

#endif
