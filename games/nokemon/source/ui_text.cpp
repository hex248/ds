#include "ui_text.h"

#include "bn_sprite_palette_items_font_dim.h"
#include "bn_sprite_text_generator.h"
#include "bn_sprite_items_font.h"

#include "nk_font.h"

namespace nk::ui_text
{

namespace
{
    // the ui's layer; text over its panels
    constexpr int ui_priority = 0;
    constexpr int text_z = -1;
    constexpr int lines_per_page = 2;

    [[nodiscard]] bn::sprite_text_generator generator(tone shade)
    {
        bn::sprite_text_generator result(font);
        result.set_left_alignment();
        result.set_bg_priority(ui_priority);
        result.set_z_order(text_z);

        if(shade == tone::dim)
        {
            result.set_palette_item(bn::sprite_palette_items::font_dim);
        }

        return result;
    }

    [[nodiscard]] bool continuation(char c)
    {
        return (static_cast<unsigned char>(c) & 0xC0) == 0x80;
    }
}

void print(bn::ivector<bn::sprite_ptr>& out, int x, int y, const bn::string_view& text, tone shade)
{
    if(! text.empty())
    {
        generator(shade).generate_top_left(x, y, text, out);
    }
}

void print_right(bn::ivector<bn::sprite_ptr>& out, int x, int y, const bn::string_view& text, tone shade)
{
    print(out, x - width(text), y, text, shade);
}

void set_tone(bn::ivector<bn::sprite_ptr>& sprites, tone shade)
{
    const bn::sprite_palette_item& palette = shade == tone::dim ? bn::sprite_palette_items::font_dim :
                                                                  bn::sprite_items::font.palette_item();

    for(bn::sprite_ptr& sprite : sprites)
    {
        sprite.set_palette(palette);
    }
}

int width(const bn::string_view& text)
{
    int result = 0;

    for(int index = 0, size = text.size(); index < size; ++index)
    {
        auto c = static_cast<unsigned char>(text[index]);

        if(continuation(char(c)))
        {
            continue;
        }

        // ascii from the space, then the extra characters (only é so far)
        int glyph = c < 0x80 ? c - ' ' : 95;

        if(glyph >= 0 && glyph < int(sizeof(font_character_widths)))
        {
            result += font_character_widths[glyph];
        }
    }

    return result;
}

void wrap(const bn::string_view& text, int max_width, bn::istring& out)
{
    out.clear();
    int line_width = 0;
    int lines = 1;
    int index = 0;
    int size = text.size();

    while(index < size)
    {
        char c = text[index];

        if(c == '\f')
        {
            out.push_back('\f');
            line_width = 0;
            lines = 1;
            ++index;
            continue;
        }

        if(c == '\n' || c == ' ')
        {
            if(c == '\n')
            {
                out.push_back(++lines > lines_per_page ? '\f' : '\n');
                lines = lines > lines_per_page ? 1 : lines;
                line_width = 0;
            }
            else if(line_width)
            {
                // a space only counts between words
                out.push_back(' ');
                line_width += width(" ");
            }

            ++index;
            continue;
        }

        int end = index;

        while(end < size && text[end] != ' ' && text[end] != '\n' && text[end] != '\f')
        {
            ++end;
        }

        bn::string_view word = text.substr(index, end - index);
        int word_width = width(word);

        if(line_width && line_width + word_width > max_width)
        {
            // the space before it ends the line instead
            out.pop_back();
            out.push_back(++lines > lines_per_page ? '\f' : '\n');
            lines = lines > lines_per_page ? 1 : lines;
            line_width = 0;
        }

        out.append(word);
        line_width += word_width;
        index = end;
    }
}

}
