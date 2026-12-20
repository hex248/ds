#include "popup.h"

#include "bn_sprite_items_popup.h"
#include "bn_sprite_text_generator.h"

#include "nk_assets.h"
#include "nk_font.h"

namespace nk
{

namespace
{
    constexpr int left = 4;
    constexpr int rest_y = 4;
    constexpr int hidden_y = -assets::popup_height;
    constexpr int slide_frames = 16;
    constexpr int hold_frames = 120;
    // the ui's layer, over the actors (who keep the default priority, 3); the text over its panel
    constexpr int ui_priority = 0;
    constexpr int panel_z = 0;
    constexpr int text_z = -1;
    // the font draws each glyph 3px down its 16px cell; this centres the line in the panel's frame
    constexpr int text_top = 2;

    [[nodiscard]] int eased(int frame)
    {
        // eases out: fast, then settling
        int left_frames = slide_frames - frame;
        return hidden_y + (rest_y - hidden_y) - ((rest_y - hidden_y) * left_frames * left_frames) / (slide_frames * slide_frames);
    }
}

popup::popup(const bn::string_view& name) :
    _panel(bn::sprite_items::popup.create_sprite(0, 0)),
    _length(slide_frames * 2 + hold_frames),
    _y(hidden_y)
{
    _panel.set_bg_priority(ui_priority);
    _panel.set_z_order(panel_z);

    bn::sprite_text_generator text(font);
    text.set_left_alignment();
    text.set_bg_priority(ui_priority);
    text.set_z_order(text_z);
    int x = left + (assets::popup_width - text.width(name)) / 2;
    text.generate_top_left(x, _y + text_top, name, _text);
    _move_to(_y);
}

void popup::update()
{
    if(done())
    {
        return;
    }

    ++_frame;

    int y = rest_y;

    if(_frame < slide_frames)
    {
        y = eased(_frame);
    }
    else if(_frame > slide_frames + hold_frames)
    {
        y = eased(_length - _frame);
    }

    _move_to(y);

    if(done())
    {
        _panel.set_visible(false);

        for(bn::sprite_ptr& sprite : _text)
        {
            sprite.set_visible(false);
        }
    }
}

void popup::_move_to(int y)
{
    int dy = y - _y;
    _y = y;
    _panel.set_top_left_position(left, y);

    for(bn::sprite_ptr& sprite : _text)
    {
        sprite.set_y(sprite.y() + dy);
    }
}

}
