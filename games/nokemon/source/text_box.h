#ifndef NK_TEXT_BOX_H
#define NK_TEXT_BOX_H

#include "bn_regular_bg_ptr.h"
#include "bn_sprite_ptr.h"
#include "bn_sprite_text_generator.h"
#include "bn_vector.h"

namespace nk
{

// the text box: 2-line pages typed out a letter at a time. a or b finishes a page, then turns it.
// text comes from the script compiler already wrapped: lines split by \n, pages by \f.
class text_box
{

public:
    text_box();

    void show(const char* text);

    [[nodiscard]] bool active() const
    {
        return _text != nullptr;
    }

    void update();

private:
    bn::regular_bg_ptr _panel;
    bn::sprite_ptr _arrow;
    bn::sprite_text_generator _generator;
    bn::vector<bn::sprite_ptr, 16> _lines[2];
    const char* _text = nullptr;
    // the current page, and how many of its bytes are showing
    const char* _page = nullptr;
    int _page_length = 0;
    int _shown = 0;
    // how many bytes of each line are drawn; -1 for none yet
    int _drawn[2] = { -1, -1 };
    int _frame = 0;

    void _start_page(const char* page);
    void _draw();
    void _close();
};

}

#endif
