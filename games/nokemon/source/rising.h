#ifndef NK_RISING_H
#define NK_RISING_H

#include "sleeper_view.h"
#include "text_box.h"
#include "ui_layer.h"

namespace nk
{

// the finale's close-up: the empty sea at night, then deepcaller coming up out of it, lamp first, still
// asleep. it roars, talks in its sleep, and the screen goes black again.
class rising
{

public:
    explicit rising(const char* text);

    rising(const rising&) = delete;
    rising& operator=(const rising&) = delete;

    void update();

    [[nodiscard]] bool done() const
    {
        return _done;
    }

private:
    const char* _said;
    ui_layer _layer;
    text_box _text;
    sleeper_view _view;
    int _frame = 0;
    int _fade_out = 0;
    bool _speaking = false;
    bool _done = false;
};

}

#endif
