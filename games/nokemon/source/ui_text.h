#ifndef NK_UI_TEXT_H
#define NK_UI_TEXT_H

#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_string_view.h"
#include "bn_vector.h"

namespace nk::ui_text
{

// bright for what matters, dim for labels and options not chosen
enum class tone : uint8_t
{
    bright,
    dim
};

// text is sprites over the ui layer. y is the top of the font's 16px cell: the letters' tops are 3px
// below it.
void print(bn::ivector<bn::sprite_ptr>& out, int x, int y, const bn::string_view& text, tone shade = tone::bright);

// right-aligned: the text ends at x
void print_right(bn::ivector<bn::sprite_ptr>& out, int x, int y, const bn::string_view& text,
                 tone shade = tone::bright);

void set_tone(bn::ivector<bn::sprite_ptr>& sprites, tone shade);

// in pixels, by the font's widths
[[nodiscard]] int width(const bn::string_view& text);

// breaks text into lines (\n) no wider than width, and pages (\f) of two lines. the line and page
// breaks already in it are kept.
void wrap(const bn::string_view& text, int width, bn::istring& out);

}

#endif
