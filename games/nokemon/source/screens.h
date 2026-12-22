#ifndef NK_SCREENS_H
#define NK_SCREENS_H

#include "bn_optional.h"
#include "bn_span.h"
#include "bn_sprite_ptr.h"
#include "bn_string.h"
#include "bn_vector.h"

#include "front_sprite.h"
#include "menu.h"
#include "monster.h"
#include "ui_layer.h"

// the full-screen menus the field and the battle share: the party, a monster's summary, the bag and
// the storage box. each draws on its owner's ui layer, with the layer's origin at the screen's top left
// while it's open; the owner hides its own things meanwhile.
namespace nk
{

// a short tag for a status, or empty
[[nodiscard]] bn::string_view status_tag(data::status status);

// uses a healing or curing item on a monster. what happened goes in message; false when it would do
// nothing (and the item isn't used up)
bool use_item(int item, monster& target, bn::istring& message);

// keeps the layer's origin at the screen's corner while a screen is open
class screen_origin
{

public:
    explicit screen_origin(ui_layer& layer);
    ~screen_origin();

    screen_origin(const screen_origin&) = delete;
    screen_origin& operator=(const screen_origin&) = delete;

private:
    ui_layer& _layer;
    int _x;
    int _y;
};

// a monster's front, name and types in a panel over the field, beside the text box: what's in a jar
// before choosing it
class monster_card
{

public:
    monster_card(ui_layer& layer, int species);
    ~monster_card();

    monster_card(const monster_card&) = delete;
    monster_card& operator=(const monster_card&) = delete;

    void update();

private:
    ui_layer& _layer;
    front_sprite _front;
    bn::vector<bn::sprite_ptr, 12> _labels;
    int _frame = 0;
};

// one monster's front, types, stats and moves. up and down go through the others in the list
class summary_screen
{

public:
    summary_screen(ui_layer& layer, bn::span<const monster> monsters, int index);
    ~summary_screen();

    // false once closed
    bool update();

private:
    screen_origin _origin;
    ui_layer& _layer;
    bn::span<const monster> _monsters;
    int _index;
    bn::optional<front_sprite> _front;
    bn::vector<bn::sprite_ptr, 64> _labels;
    int _frame = 0;

    void _draw();
};

// a monster that knows four moves could learn another: all five, with what the one pointed at does. it
// starts on the new one. choosing an old move forgets it; choosing the new one, or b, leaves them be. both
// ask first.
class learn_screen
{

public:
    learn_screen(ui_layer& layer, const monster& learner, int move);
    ~learn_screen();

    // menu::waiting, menu::cancelled if it isn't learned, or the slot to forget
    int update();

private:
    // the new move's place in the list, after the four it knows
    static constexpr int new_row = max_moves;
    static constexpr int rows = max_moves + 1;

    screen_origin _origin;
    ui_layer& _layer;
    const monster& _learner;
    int _move;
    int _selected = new_row;
    bn::vector<bn::sprite_ptr, 24> _labels;
    bn::vector<bn::vector<bn::sprite_ptr, 4>, rows> _names;
    // the numbers, and what it does (or the question)
    bn::vector<bn::sprite_ptr, 10> _numbers;
    bn::vector<bn::sprite_ptr, 20> _lines;
    // the move pointed at has changed, and is shown once the last one's sprite memory is free
    bool _stale = false;
    bn::optional<yes_no> _question;
    bn::sprite_ptr _cursor;

    [[nodiscard]] int _move_at(int row) const;
    void _point(int row);
    void _describe();
    void _ask();
    void _print_lines(const bn::string_view& text, int width);
};

class party_screen
{

public:
    enum class mode : uint8_t
    {
        // look at summaries and reorder the party
        field,
        // choose who to switch in
        battle,
        // as battle, after a faint: no going back
        forced,
        // choose who an item is for
        item
    };

    // active: who's out in battle, or -1
    party_screen(ui_layer& layer, mode purpose, int active = -1);
    ~party_screen();

    // menu::waiting, menu::cancelled, or who was chosen
    int update();

private:
    screen_origin _origin;
    ui_layer& _layer;
    mode _mode;
    int _active;
    int _selected = 0;
    // the monster being moved in the field, or -1
    int _moving = -1;
    bn::vector<bn::sprite_ptr, 64> _labels;
    bn::vector<bn::sprite_ptr, 16> _prompt;
    bn::sprite_ptr _cursor;
    bn::optional<menu> _actions;
    bn::optional<summary_screen> _summary;

    // what comes on next frame, once what it replaces has gone
    enum class change : uint8_t
    {
        none,
        list,
        summary
    };

    change _change = change::none;

    void _draw();
    void _say(const bn::string_view& text);
    void _point();
    int _act(int action);
};

class bag_screen
{

public:
    explicit bag_screen(ui_layer& layer);
    ~bag_screen();

    // menu::waiting, menu::cancelled, or the chosen item
    int update();

private:
    static constexpr int rows = 7;

    screen_origin _origin;
    ui_layer& _layer;
    // the items there are any of
    bn::vector<int8_t, data::items_count> _items;
    int _selected = 0;
    int _top = 0;
    bn::vector<bn::sprite_ptr, 48> _labels;
    bn::vector<bn::sprite_ptr, 32> _about;
    bn::sprite_ptr _cursor;

    void _draw();
    void _describe();
};

// a shop: buy from its stock or sell from the bag at half price, a few at a time
class shop_screen
{

public:
    shop_screen(ui_layer& layer, int shop);
    ~shop_screen();

    // false once closed
    bool update();

private:
    static constexpr int rows = 7;

    enum class mode : uint8_t
    {
        // buy, sell or leave
        choose,
        list,
        quantity,
        // a line that waits for a or b
        told
    };

    screen_origin _origin;
    ui_layer& _layer;
    int _shop;
    mode _mode = mode::choose;
    bool _selling = false;
    bn::vector<int8_t, data::items_count> _items;
    int _selected = 0;
    int _top = 0;
    int _count = 1;
    bn::optional<menu> _choice;
    bn::vector<bn::sprite_ptr, 48> _labels;
    bn::vector<bn::sprite_ptr, 32> _about;
    bn::vector<bn::sprite_ptr, 16> _money;
    bn::sprite_ptr _cursor;

    [[nodiscard]] int _price(int item) const;
    void _open_choice();
    void _open_list(bool selling);
    void _draw_list();
    void _draw_money();
    void _draw_quantity();
    void _say(const bn::string_view& text);
    void _trade();
};

// the dex: every monster by number, seen and caught; a seen one's entry shows its front, types and
// where it lives, and a caught one's its dex text too
class dex_screen
{

public:
    explicit dex_screen(ui_layer& layer);
    ~dex_screen();

    // false once closed
    bool update();

private:
    static constexpr int rows = 8;
    static constexpr int entries = data::monsters_count;

    screen_origin _origin;
    ui_layer& _layer;
    int _selected = 0;
    int _top = 0;
    // the entry open, or -1 for the list; the page of its text
    int _open = -1;
    int _page = 0;
    int _pages = 1;
    bn::vector<bn::sprite_ptr, 72> _labels;
    bn::sprite_ptr _cursor;
    bn::optional<front_sprite> _front;
    int _frame = 0;

    void _draw_list();
    void _draw_entry();
    void _draw_page();
    bn::vector<bn::sprite_ptr, 24> _text;
};

// moves monsters between the party and the box
class box_screen
{

public:
    explicit box_screen(ui_layer& layer);
    ~box_screen();

    // false once closed
    bool update();

private:
    static constexpr int rows = 6;

    screen_origin _origin;
    ui_layer& _layer;
    // 0 the party, 1 the box
    int _side = 0;
    int _selected = 0;
    int _top = 0;
    bn::vector<bn::sprite_ptr, 48> _labels;
    bn::vector<bn::sprite_ptr, 32> _message;
    bn::sprite_ptr _cursor;

    void _draw();
    void _say(const bn::string_view& text);
    void _point();
};

}

#endif
