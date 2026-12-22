#ifndef NK_SCRIPT_H
#define NK_SCRIPT_H

#include "bn_vector.h"

#include "direction.h"

namespace nk
{

class actor;
class field;

// how the last battle a script started ended: the monster caught (for `caught`), or beaten or caught
// (for `won`)
inline bool last_battle_caught = false;
inline bool last_battle_won = false;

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
    // walks in progress: who (0 the player, 1 self, 2 on an npc by name) and their steps
    struct walk
    {
        int who;
        bn::vector<direction, 48> steps;
        int step;
        // backwards, and slowly: frames left before the next step
        bool back = false;
        int pause = 0;
    };

    bn::vector<walk, 10> _walks;
    // a walk waits for every walk to finish; a move doesn't
    bool _walking = false;

    // false while it waits
    [[nodiscard]] bool _ready(field& host);
    void _update_walks(field& host);
    [[nodiscard]] actor* _actor(field& host, int who) const;
    [[nodiscard]] int _npc_index(field& host, int who) const;
};

}

#endif
