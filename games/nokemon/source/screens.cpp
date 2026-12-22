#include "screens.h"

#include "bn_keypad.h"
#include "bn_sprite_items_cursor.h"

#include "nk_maps.h"
#include "sfx.h"
#include "state.h"
#include "ui_text.h"

namespace nk
{

namespace
{
    using ui_text::tone;

    constexpr int ui_priority = 0;
    constexpr int cursor_z = -1;

    constexpr bn::string_view type_names[] = {
        "Normal", "Fire", "Water", "Grass", "Electric", "Ground", "Rock", "Flying", "Bug", "Poison", "Ghost", "Dark"
    };

    constexpr bn::string_view field_actions[] = { "Summary", "Move", "Cancel" };
    constexpr bn::string_view battle_actions[] = { "Switch", "Summary", "Cancel" };

    [[nodiscard]] bn::sprite_ptr make_cursor()
    {
        bn::sprite_ptr result = bn::sprite_items::cursor.create_sprite(0, 0);
        result.set_bg_priority(ui_priority);
        result.set_z_order(cursor_z);
        return result;
    }

    // "20/21"
    [[nodiscard]] bn::string<16> fraction(int value, int max)
    {
        bn::string<16> result = bn::to_string<16>(value);
        result.push_back('/');
        result.append(bn::to_string<8>(max));
        return result;
    }

    [[nodiscard]] bn::string<8> level_of(const monster& m)
    {
        bn::string<8> result = "Lv";
        result.append(bn::to_string<4>(m.level));
        return result;
    }
}

bn::string_view status_tag(data::status status)
{
    switch(status)
    {

    case data::status::burn:
        return "BRN";

    case data::status::poison:
        return "PSN";

    case data::status::paralysis:
        return "PAR";

    case data::status::sleep:
        return "SLP";

    default:
        return "";
    }
}

bool use_item(int item, monster& target, bn::istring& message)
{
    const data::item_data& data = data::items[item];
    message.clear();

    if(data.kind == data::use::heal && ! target.fainted() && target.hp < target.max_hp())
    {
        int healed = bn::min(int(data.amount), target.max_hp() - target.hp);
        target.hp = uint16_t(target.hp + healed);
        message.append(target.data().name);
        message.append("'s HP went up by ");
        message.append(bn::to_string<8>(healed));
        message.append(".");
        return true;
    }

    if(data.kind == data::use::cure && target.status != data::status::none && ! target.fainted())
    {
        target.status = data::status::none;
        target.sleep_turns = 0;
        message.append(target.data().name);
        message.append(" is well again.");
        return true;
    }

    message.append("It wouldn't do anything.");
    return false;
}

screen_origin::screen_origin(ui_layer& layer) :
    _layer(layer),
    _x(layer.origin_x()),
    _y(layer.origin_y())
{
    layer.set_origin(0, 0);
    layer.clear();
}

screen_origin::~screen_origin()
{
    _layer.clear();
    _layer.set_origin(_x, _y);
}

// --- a monster's card -----------------------------------------------------------------------------------

namespace
{
    // in the layer's tiles: above the text box, and left of a yes or no
    constexpr int card_x = 1;
    constexpr int card_y = 1;
    constexpr int card_width = 20;
    constexpr int card_height = 13;
}

monster_card::monster_card(ui_layer& layer, int species) :
    _layer(layer),
    _front(data::monsters[species].front, layer.origin_x() + card_x * ui_layer::tile + 4,
           layer.origin_y() + card_y * ui_layer::tile + 4 + (96 - data::monsters[species].front_bottom) / 2)
{
    const data::monster_data& data = data::monsters[species];
    _front.set_bg_priority(ui_priority);
    _layer.panel(card_x, card_y, card_width, card_height);
    int x = layer.origin_x() + card_x * ui_layer::tile + 102;
    int y = layer.origin_y() + card_y * ui_layer::tile + 36;
    ui_text::print(_labels, x, y, data.name);
    ui_text::print(_labels, x, y + 14, type_names[int(data.types[0])], tone::dim);

    if(data.types_count > 1)
    {
        ui_text::print(_labels, x, y + 26, type_names[int(data.types[1])], tone::dim);
    }

    sfx::cry(species);
}

monster_card::~monster_card()
{
    _layer.clear(card_x, card_y, card_width, card_height);
}

void monster_card::update()
{
    ++_frame;
    _front.set_frame((_frame / 32) % 4 == 3 ? 1 : 0);
}

// --- the summary ----------------------------------------------------------------------------------------

summary_screen::summary_screen(ui_layer& layer, bn::span<const monster> monsters, int index) :
    _origin(layer),
    _layer(layer),
    _monsters(monsters),
    _index(index)
{
    _draw();
}

summary_screen::~summary_screen()
{
    _layer.clear();
}

void summary_screen::_draw()
{
    const monster& m = _monsters[_index];
    const data::monster_data& data = m.data();
    _layer.clear();
    _labels.clear();
    _front.reset();
    _front.emplace(data.front, 8, 8 + (96 - data.front_bottom) / 2);
    _front->set_bg_priority(ui_priority);
    _layer.panel(14, 1, 15, 12);
    _layer.panel(1, 13, 28, 6);

    ui_text::print(_labels, 120, 11, data.name);
    ui_text::print_right(_labels, 224, 11, level_of(m), tone::dim);
    bn::string<24> types(type_names[int(data.types[0])]);

    if(data.types_count > 1)
    {
        types.append(" / ");
        types.append(type_names[int(data.types[1])]);
    }

    ui_text::print(_labels, 120, 23, types, tone::dim);
    ui_text::print_right(_labels, 224, 23, status_tag(m.status), tone::dim);

    constexpr bn::string_view stat_names[] = { "HP", "Attack", "Defense", "Sp. Attack", "Sp. Defense", "Speed" };

    for(int index = 0; index < 6; ++index)
    {
        int y = 37 + index * 11;
        ui_text::print(_labels, 120, y, stat_names[index], tone::dim);
        ui_text::print_right(_labels, 224, y, index == 0 ? fraction(m.hp, m.max_hp()) :
                                                           bn::string<16>(bn::to_string<8>(m.stat(stat_id(index)))));
    }

    for(int slot = 0; slot < max_moves; ++slot)
    {
        int x = 22 + (slot % 2) * 106;
        int y = 108 + (slot / 2) * 14;

        if(m.moves[slot] < 0)
        {
            ui_text::print(_labels, x, y, "-", tone::dim);
            continue;
        }

        const data::move_data& move = data::moves[m.moves[slot]];
        ui_text::print(_labels, x, y, move.name);
        ui_text::print_right(_labels, x + 98, y, fraction(m.pp[slot], move.pp), tone::dim);
    }

    bn::string<40> next = "To the next level: ";

    if(m.level < max_level)
    {
        next.append(bn::to_string<8>(exp_for_level(data, m.level + 1) - m.exp));
    }
    else
    {
        next.append("-");
    }

    ui_text::print(_labels, 22, 136, next, tone::dim);
}

bool summary_screen::update()
{
    sfx::menu_keys();

    if(bn::keypad::a_pressed() || bn::keypad::b_pressed())
    {
        return false;
    }

    int count = _monsters.size();

    if(count > 1 && (bn::keypad::up_pressed() || bn::keypad::down_pressed()))
    {
        // drawn next frame, once this one's sprite memory is free again
        _index = (_index + (bn::keypad::up_pressed() ? count - 1 : 1)) % count;
        _front.reset();
        _labels.clear();
        return true;
    }

    if(! _front)
    {
        _draw();
    }

    // a breath now and then
    ++_frame;
    _front->set_frame((_frame / 32) % 4 == 3 ? 1 : 0);
    return true;
}

// --- learning a move ------------------------------------------------------------------------------------

namespace
{
    // the panels, in tiles: the prompt, the numbers beside the list, and what the move does
    constexpr int numbers_width = 13;
    constexpr int lists_y = 3;
    constexpr int lists_height = 12;
    constexpr int about_y = 15;
    constexpr int about_height = 5;

    constexpr int numbers_right = numbers_width * ui_layer::tile - 8;
    constexpr int numbers_top = 29;
    constexpr int numbers_spacing = 17;
    constexpr int names_x = numbers_width * ui_layer::tile + 16;
    constexpr int pp_right = 232;
    constexpr int about_width = 212;
    // beside the yes or no
    constexpr int question_width = 168;

    constexpr bn::string_view category_names[] = { "Physical", "Special", "Status" };

    // the four it knows, then the new one under its heading
    constexpr int learn_row_y(int row)
    {
        return row < max_moves ? 28 + row * 14 : 101;
    }

    constexpr int new_heading_y = 87;
}

learn_screen::learn_screen(ui_layer& layer, const monster& learner, int move) :
    _origin(layer),
    _layer(layer),
    _learner(learner),
    _move(move),
    _cursor(make_cursor())
{
    _layer.panel(0, 0, 30, 3);
    _layer.panel(0, lists_y, numbers_width, lists_height);
    _layer.panel(numbers_width, lists_y, 30 - numbers_width, lists_height);
    _layer.panel(0, about_y, 30, about_height);

    bn::string<48> prompt("Which move should ");
    prompt.append(learner.data().name);
    prompt.append(" forget?");
    ui_text::print(_labels, 8, 4, prompt);
    ui_text::print(_labels, names_x, new_heading_y, "New move", tone::dim);
    constexpr bn::string_view number_names[] = { "Type", "Kind", "Power", "Accuracy", "PP" };

    for(int index = 0; index < 5; ++index)
    {
        ui_text::print(_labels, 8, numbers_top + index * numbers_spacing, number_names[index], tone::dim);
    }

    for(int row = 0; row < rows; ++row)
    {
        const data::move_data& shown = data::moves[_move_at(row)];
        int pp = row == new_row ? shown.pp : learner.pp[row];
        _names.emplace_back();
        ui_text::print(_names.back(), names_x, learn_row_y(row), shown.name, tone::dim);
        ui_text::print_right(_labels, pp_right, learn_row_y(row), fraction(pp, shown.pp), tone::dim);
    }

    _point(_selected);
    _describe();
}

learn_screen::~learn_screen()
{
    _layer.clear();
}

int learn_screen::_move_at(int row) const
{
    return row == new_row ? _move : _learner.moves[row];
}

void learn_screen::_point(int row)
{
    ui_text::set_tone(_names[_selected], tone::dim);
    _selected = row;
    ui_text::set_tone(_names[_selected], tone::bright);
    _cursor.set_top_left_position(names_x - 10, learn_row_y(row) + 4);
}

void learn_screen::_describe()
{
    const data::move_data& shown = data::moves[_move_at(_selected)];
    const bn::string<8> numbers[] = {
        type_names[int(shown.kind)], category_names[int(shown.group)],
        shown.power ? bn::to_string<8>(shown.power) : bn::string<8>("-"),
        shown.accuracy ? bn::to_string<8>(shown.accuracy) : bn::string<8>("-"), bn::to_string<8>(shown.pp)
    };

    for(int index = 0; index < 5; ++index)
    {
        ui_text::print_right(_numbers, numbers_right, numbers_top + index * numbers_spacing, numbers[index]);
    }

    _print_lines(shown.about, about_width);
}

void learn_screen::_ask()
{
    bn::string<64> question;

    if(_selected == new_row)
    {
        question.append("Give up on learning ");
    }
    else
    {
        question.append("Forget ");
        question.append(data::moves[_move_at(_selected)].name);
        question.append(" and learn ");
    }

    question.append(data::moves[_move].name);
    question.append("?");
    _lines.clear();
    _print_lines(question, question_width);
    // the new move can't be had back, so giving it up takes more than pressing a again
    _question.emplace(_layer, 29, about_y + about_height - 1, _selected == new_row ? 1 : 0);
}

void learn_screen::_print_lines(const bn::string_view& text, int width)
{
    bn::string<128> wrapped;
    ui_text::wrap(text, width, wrapped);
    int start = 0;
    int y = about_y * ui_layer::tile + 5;

    for(int index = 0; index <= wrapped.size(); ++index)
    {
        if(index == wrapped.size() || wrapped[index] == '\n')
        {
            ui_text::print(_lines, 8, y, bn::string_view(wrapped.data() + start, index - start));
            start = index + 1;
            y += 14;
        }
    }
}

int learn_screen::update()
{
    sfx::menu_keys();

    if(_question)
    {
        int answer = _question->update();

        if(answer == menu::waiting)
        {
            return menu::waiting;
        }

        _question.reset();

        if(answer == 0)
        {
            return _selected == new_row ? menu::cancelled : _selected;
        }

        _layer.panel(0, about_y, 30, about_height);
        _lines.clear();
        _numbers.clear();
        _stale = true;
        return menu::waiting;
    }

    if(_stale)
    {
        _stale = false;
        _describe();
    }

    if(bn::keypad::up_pressed() || bn::keypad::down_pressed())
    {
        _point((_selected + (bn::keypad::up_pressed() ? rows - 1 : 1)) % rows);
        _numbers.clear();
        _lines.clear();
        _stale = true;
    }
    else if(bn::keypad::a_pressed() || bn::keypad::b_pressed())
    {
        if(bn::keypad::b_pressed() && _selected != new_row)
        {
            _numbers.clear();
            _lines.clear();
            _point(new_row);
            _describe();
        }

        _ask();
    }

    return menu::waiting;
}

// --- the party ------------------------------------------------------------------------------------------

namespace
{
    // the menu for a monster, in tiles
    constexpr int actions_x = 19;
    constexpr int actions_y = 9;
    constexpr int actions_height = 7;

    constexpr int slot_top(int index)
    {
        return 8 + index * 32;
    }
}

party_screen::party_screen(ui_layer& layer, mode purpose, int active) :
    _origin(layer),
    _layer(layer),
    _mode(purpose),
    _active(active),
    _selected(bn::max(active, 0)),
    _cursor(make_cursor())
{
    _draw();
}

party_screen::~party_screen()
{
    _layer.clear();
}

void party_screen::_draw()
{
    const game_state& s = state();
    _layer.clear();
    _labels.clear();

    for(int index = 0; index < s.party_count; ++index)
    {
        const monster& m = s.party[index];
        int top = slot_top(index);
        _layer.panel(1, 1 + index * 4, 28, 4);
        ui_text::print(_labels, 22, top + 3, m.data().name, index == _moving ? tone::dim : tone::bright);
        ui_text::print(_labels, 88, top + 3, level_of(m), tone::dim);
        ui_text::print(_labels, 22, top + 14, status_tag(m.status), tone::dim);
        ui_text::print(_labels, 110, top + 14, "HP", tone::dim);
        _layer.bar(16, 3 + index * 4, 6, m.hp, m.max_hp(), bar_kind::hp);
        ui_text::print_right(_labels, 224, top + 14, fraction(m.hp, m.max_hp()));
    }

    _layer.panel(0, 17, 30, 3);
    _say(_mode == mode::item ? "Use it on which monster?" :
         _mode == mode::forced ? "Who goes next?" :
         _moving >= 0 ? "Move it where?" : "Choose a monster.");
    _point();
}

void party_screen::_say(const bn::string_view& text)
{
    _prompt.clear();
    ui_text::print(_prompt, 8, 140, text);
}

void party_screen::_point()
{
    _cursor.set_top_left_position(11, slot_top(_selected) + 8);
}

int party_screen::update()
{
    sfx::menu_keys();

    game_state& s = state();

    if(_summary)
    {
        if(! _summary->update())
        {
            _summary.reset();
            _change = change::list;
        }

        return menu::waiting;
    }

    // sprite memory is only given back at the next frame, and in a battle there isn't enough for the list
    // and a summary at once, so each waits for the other to have gone
    if(_change == change::list)
    {
        _change = change::none;
        _cursor.set_visible(true);
        _draw();
        return menu::waiting;
    }

    if(_change == change::summary)
    {
        _change = change::none;
        _summary.emplace(_layer, bn::span<const monster>(s.party.data(), s.party_count), _selected);
        return menu::waiting;
    }

    if(_actions)
    {
        int chosen = _actions->update();

        if(chosen == menu::waiting)
        {
            return chosen;
        }

        _actions.reset();

        if(chosen != menu::cancelled && (_mode == mode::field ? field_actions : battle_actions)[chosen] == "Summary")
        {
            _layer.clear();
            _labels.clear();
            _prompt.clear();
            _cursor.set_visible(false);
            _change = change::summary;
            return menu::waiting;
        }

        _draw();
        return chosen == menu::cancelled ? menu::waiting : _act(chosen);
    }

    if(bn::keypad::up_pressed() || bn::keypad::down_pressed())
    {
        _selected = (_selected + (bn::keypad::up_pressed() ? s.party_count - 1 : 1)) % s.party_count;
        _point();
        return menu::waiting;
    }

    if(bn::keypad::b_pressed())
    {
        if(_moving >= 0)
        {
            _moving = -1;
            _draw();
            return menu::waiting;
        }

        return _mode == mode::forced ? menu::waiting : menu::cancelled;
    }

    if(! bn::keypad::a_pressed())
    {
        return menu::waiting;
    }

    if(_mode == mode::item)
    {
        return _selected;
    }

    if(_moving >= 0)
    {
        bn::swap(s.party[_moving], s.party[_selected]);
        _moving = -1;
        _draw();
        return menu::waiting;
    }

    bn::string<40> question = "Do what with ";
    question.append(s.party[_selected].data().name);
    question.append("?");
    _say(question);
    bool field = _mode == mode::field;
    _actions.emplace(_layer, actions_x, actions_y, 10, actions_height, field ? bn::span<const bn::string_view>(field_actions) :
                                                    bn::span<const bn::string_view>(battle_actions));

    // the text under the menu would show through its panel
    for(bn::sprite_ptr& letters : _labels)
    {
        bn::fixed_point corner = letters.top_left_position();

        if(corner.x() + letters.dimensions().width() > actions_x * ui_layer::tile &&
           corner.y() + letters.dimensions().height() > actions_y * ui_layer::tile &&
           corner.y() < (actions_y + actions_height) * ui_layer::tile)
        {
            letters.set_visible(false);
        }
    }

    return menu::waiting;
}

int party_screen::_act(int action)
{
    game_state& s = state();
    bool field = _mode == mode::field;
    bn::string_view chosen = (field ? field_actions : battle_actions)[action];

    if(chosen == "Move")
    {
        _moving = _selected;
        _draw();
        return menu::waiting;
    }

    if(chosen == "Switch")
    {
        const monster& m = s.party[_selected];
        bn::string<40> problem(m.data().name);

        if(_selected == _active)
        {
            problem.append(" is already out!");
        }
        else if(m.fainted())
        {
            problem.append(" can't fight!");
        }
        else
        {
            return _selected;
        }

        _say(problem);
    }

    return menu::waiting;
}

// --- the bag --------------------------------------------------------------------------------------------

bag_screen::bag_screen(ui_layer& layer) :
    _origin(layer),
    _layer(layer),
    _cursor(make_cursor())
{
    const game_state& s = state();

    for(int item = 0; item < data::items_count; ++item)
    {
        if(s.bag[item])
        {
            _items.push_back(int8_t(item));
        }
    }

    _draw();
}

bag_screen::~bag_screen()
{
    _layer.clear();
}

void bag_screen::_draw()
{
    const game_state& s = state();
    _labels.clear();
    _layer.panel(1, 1, 28, 13);
    _layer.panel(0, 14, 30, 6);

    // the items, then "Close"
    int count = _items.size() + 1;

    for(int row = 0; row < rows && _top + row < count; ++row)
    {
        int entry = _top + row;
        int y = 12 + row * 14;

        if(entry == _items.size())
        {
            ui_text::print(_labels, 22, y, "Close", tone::dim);
            continue;
        }

        const data::item_data& item = data::items[_items[entry]];
        ui_text::print(_labels, 22, y, item.name);
        bn::string<8> amount = "x";
        amount.append(bn::to_string<4>(s.bag[_items[entry]]));
        ui_text::print_right(_labels, 220, y, amount, tone::dim);
    }

    _cursor.set_top_left_position(12, 12 + (_selected - _top) * 14 + 5);
    _describe();
}

void bag_screen::_describe()
{
    _about.clear();
    bn::string_view text = _selected < _items.size() ? bn::string_view(data::items[_items[_selected]].about) :
                                                         bn::string_view("Put the bag away.");
    bn::string<160> wrapped;
    ui_text::wrap(text, 220, wrapped);
    int line = 0;
    int start = 0;

    for(int index = 0; index <= wrapped.size() && line < 2; ++index)
    {
        if(index == wrapped.size() || wrapped[index] == '\n' || wrapped[index] == '\f')
        {
            ui_text::print(_about, 8, 118 + line * 14, bn::string_view(wrapped.data() + start, index - start));
            start = index + 1;
            ++line;
        }
    }
}

int bag_screen::update()
{
    sfx::menu_keys();

    int count = _items.size() + 1;

    if(bn::keypad::b_pressed())
    {
        return menu::cancelled;
    }

    if(bn::keypad::a_pressed())
    {
        return _selected == _items.size() ? menu::cancelled : _items[_selected];
    }

    if(bn::keypad::up_pressed() || bn::keypad::down_pressed())
    {
        _selected = (_selected + (bn::keypad::up_pressed() ? count - 1 : 1)) % count;
        _top = bn::clamp(_top, _selected - rows + 1, _selected);
        _draw();
    }

    return menu::waiting;
}

// --- the dex --------------------------------------------------------------------------------------------

namespace
{
    [[nodiscard]] bn::string<4> dex_number(int index)
    {
        bn::string<4> number;

        if(index + 1 < 100)
        {
            number.append('0');
        }

        if(index + 1 < 10)
        {
            number.append('0');
        }

        number.append(bn::to_string<4>(index + 1));
        return number;
    }

    [[nodiscard]] bool seen(int index)
    {
        return index < data::monsters_count && state().seen[index];
    }

    [[nodiscard]] bool caught(int index)
    {
        return index < data::monsters_count && state().caught[index];
    }
}

dex_screen::dex_screen(ui_layer& layer) :
    _origin(layer),
    _layer(layer),
    _cursor(make_cursor())
{
    _draw_list();
}

dex_screen::~dex_screen()
{
    _layer.clear();
}

void dex_screen::_draw_list()
{
    _layer.clear();
    _labels.clear();
    _text.clear();
    _front.reset();
    _cursor.set_visible(true);
    _layer.panel(1, 1, 28, 18);
    int seen_count = 0;
    int caught_count = 0;

    for(int index = 0; index < data::monsters_count; ++index)
    {
        seen_count += seen(index);
        caught_count += caught(index);
    }

    bn::string<32> counts = "Seen ";
    counts.append(bn::to_string<4>(seen_count));
    counts.append("   Caught ");
    counts.append(bn::to_string<4>(caught_count));
    ui_text::print(_labels, 22, 10, "Dex");
    ui_text::print_right(_labels, 220, 10, counts, tone::dim);

    for(int row = 0; row < rows && _top + row < entries; ++row)
    {
        int index = _top + row;
        int y = 28 + row * 14;
        ui_text::print(_labels, 22, y, dex_number(index), tone::dim);

        if(! seen(index))
        {
            ui_text::print(_labels, 50, y, "---", tone::dim);
            continue;
        }

        ui_text::print(_labels, 50, y, data::monsters[index].name, caught(index) ? tone::bright : tone::dim);

        if(caught(index))
        {
            ui_text::print_right(_labels, 220, y, "Caught", tone::dim);
        }
    }

    _cursor.set_top_left_position(12, 28 + (_selected - _top) * 14 + 5);
}

void dex_screen::_draw_entry()
{
    const data::monster_data& data = data::monsters[_open];
    _layer.clear();
    _labels.clear();
    _cursor.set_visible(false);
    _front.reset();
    _front.emplace(data.front, 8, 8 + (96 - data.front_bottom) / 2);
    _front->set_bg_priority(ui_priority);
    _frame = 0;
    _layer.panel(14, 1, 15, 12);
    _layer.panel(1, 13, 28, 6);

    ui_text::print(_labels, 120, 11, data.name);
    bn::string<8> number = "No. ";
    number.append(dex_number(_open));
    ui_text::print_right(_labels, 224, 11, number, tone::dim);
    bn::string<24> types(type_names[int(data.types[0])]);

    if(data.types_count > 1)
    {
        types.append(" / ");
        types.append(type_names[int(data.types[1])]);
    }

    ui_text::print(_labels, 120, 23, types, tone::dim);

    // where it lives, a line or a few under its types
    bn::string_view places = maps::habitats[_open];
    bn::string<160> wrapped;
    ui_text::wrap(places.empty() ? bn::string_view("Unknown") : places, 104, wrapped);
    ui_text::print(_labels, 120, 41, "Lives", tone::dim);
    int line = 0;
    int start = 0;

    for(int index = 0; index <= wrapped.size() && line < 4; ++index)
    {
        if(index == wrapped.size() || wrapped[index] == '\n' || wrapped[index] == '\f')
        {
            ui_text::print(_labels, 120, 53 + line * 12, bn::string_view(wrapped.data() + start, index - start));
            start = index + 1;
            ++line;
        }
    }

    _page = 0;
    _draw_page();
}

void dex_screen::_draw_page()
{
    _text.clear();
    bn::string<320> wrapped;
    ui_text::wrap(caught(_open) ? bn::string_view(data::monsters[_open].dex) : bn::string_view("Not caught yet."), 212,
                  wrapped);
    _pages = 1;

    for(char c : wrapped)
    {
        _pages += c == '\f';
    }

    // the page's two lines
    int page = 0;
    int line = 0;
    int start = 0;

    for(int index = 0; index <= wrapped.size(); ++index)
    {
        bool end = index == wrapped.size() || wrapped[index] == '\n' || wrapped[index] == '\f';

        if(! end)
        {
            continue;
        }

        if(page == _page)
        {
            ui_text::print(_text, 22, 112 + line * 14, bn::string_view(wrapped.data() + start, index - start));
        }

        if(index < wrapped.size() && wrapped[index] == '\f')
        {
            ++page;
            line = 0;
        }
        else
        {
            ++line;
        }

        start = index + 1;
    }

    if(_pages > 1)
    {
        bn::string<8> of = bn::to_string<4>(_page + 1);
        of.append("/");
        of.append(bn::to_string<4>(_pages));
        ui_text::print_right(_text, 224, 136, of, tone::dim);
    }
}

bool dex_screen::update()
{
    sfx::menu_keys();

    if(_open >= 0)
    {
        if(bn::keypad::b_pressed())
        {
            _open = -1;
            _draw_list();
        }
        else if(bn::keypad::a_pressed() && _pages > 1)
        {
            _page = (_page + 1) % _pages;
            _draw_page();
        }
        else if(_front)
        {
            // a breath now and then, as on the summary
            _frame = (_frame + 1) % 64;
            _front->set_frame(_frame < 32 ? 0 : 1);
        }

        return true;
    }

    if(bn::keypad::b_pressed())
    {
        return false;
    }

    if(bn::keypad::a_pressed() && seen(_selected))
    {
        _open = _selected;
        _draw_entry();
        sfx::cry(_selected);
        return true;
    }

    int step = bn::keypad::up_pressed() ? -1 : bn::keypad::down_pressed() ? 1 : bn::keypad::left_pressed() ? -rows :
               bn::keypad::right_pressed() ? rows : 0;

    if(step)
    {
        _selected = bn::clamp(_selected + step, 0, entries - 1);
        _top = bn::clamp(_top, _selected - rows + 1, _selected);
        _draw_list();
    }

    return true;
}

// --- the shop -------------------------------------------------------------------------------------------

namespace
{
    constexpr bn::string_view shop_options[] = { "Buy", "Sell", "Leave" };
    // the most of one thing at once
    constexpr int max_trade = 99;
    constexpr int max_money = 999999;
}

shop_screen::shop_screen(ui_layer& layer, int shop) :
    _origin(layer),
    _layer(layer),
    _shop(shop),
    _cursor(make_cursor())
{
    _layer.panel(0, 14, 30, 6);
    _draw_money();
    _open_choice();
}

shop_screen::~shop_screen()
{
    _layer.clear();
}

int shop_screen::_price(int item) const
{
    int price = data::items[item].price;
    return _selling ? price / 2 : price;
}

void shop_screen::_open_choice()
{
    _mode = mode::choose;
    _labels.clear();
    _layer.clear(1, 1, 20, 13);
    _layer.clear(21, 6, 8, 4);
    _cursor.set_visible(false);
    _choice.emplace(_layer, 1, 1, 8, 7, shop_options, 1, true, _selling ? 1 : 0);
    _say("Welcome! What can I do for you?");
}

void shop_screen::_open_list(bool selling)
{
    _selling = selling;
    _items.clear();

    if(selling)
    {
        const game_state& s = state();

        for(int item = 0; item < data::items_count; ++item)
        {
            if(s.bag[item])
            {
                _items.push_back(int8_t(item));
            }
        }
    }
    else
    {
        for(uint8_t item : data::shops[_shop])
        {
            _items.push_back(int8_t(item));
        }
    }

    _selected = 0;
    _top = 0;
    _mode = mode::list;
    _cursor.set_visible(true);
    _draw_list();
}

void shop_screen::_draw_list()
{
    const game_state& s = state();
    _labels.clear();
    _layer.panel(1, 1, 20, 13);
    int count = _items.size() + 1;

    for(int row = 0; row < rows && _top + row < count; ++row)
    {
        int entry = _top + row;
        int y = 12 + row * 14;

        if(entry == _items.size())
        {
            ui_text::print(_labels, 22, y, "Back", tone::dim);
            continue;
        }

        int item = _items[entry];
        ui_text::print(_labels, 22, y, data::items[item].name);
        bn::string<16> right = bn::to_string<8>(_price(item));

        if(_selling)
        {
            right.append("  x");
            right.append(bn::to_string<4>(s.bag[item]));
        }

        ui_text::print_right(_labels, 156, y, right, tone::dim);
    }

    _cursor.set_top_left_position(12, 12 + (_selected - _top) * 14 + 5);
    _say(_selected < _items.size() ? bn::string_view(data::items[_items[_selected]].about) :
                                     bn::string_view(_selling ? "Done selling." : "Done buying."));
}

void shop_screen::_draw_money()
{
    _money.clear();
    _layer.panel(21, 1, 8, 4);
    ui_text::print(_money, 176, 10, "Coins", tone::dim);
    ui_text::print_right(_money, 226, 22, bn::to_string<8>(state().money));
}

void shop_screen::_draw_quantity()
{
    _layer.panel(21, 6, 8, 4);
    bn::vector<bn::sprite_ptr, 16>& out = _money;
    _draw_money();
    bn::string<8> count = "x";
    count.append(bn::to_string<4>(_count));
    ui_text::print(out, 176, 50, count);
    ui_text::print_right(out, 226, 62, bn::to_string<8>(_price(_items[_selected]) * _count), tone::dim);
}

void shop_screen::_say(const bn::string_view& text)
{
    _about.clear();
    bn::string<160> wrapped;
    ui_text::wrap(text, 220, wrapped);
    int line = 0;
    int start = 0;

    for(int index = 0; index <= wrapped.size() && line < 2; ++index)
    {
        if(index == wrapped.size() || wrapped[index] == '\n' || wrapped[index] == '\f')
        {
            ui_text::print(_about, 8, 118 + line * 14, bn::string_view(wrapped.data() + start, index - start));
            start = index + 1;
            ++line;
        }
    }
}

void shop_screen::_trade()
{
    game_state& s = state();
    int item = _items[_selected];
    int total = _price(item) * _count;
    bn::string<96> line;

    if(_selling)
    {
        s.bag[item] = uint8_t(s.bag[item] - _count);
        s.money = int32_t(bn::min(int(s.money) + total, max_money));
        line.append("Sold ");
    }
    else if(total > s.money)
    {
        _say("You haven't got enough coins for that.");
        _mode = mode::told;
        return;
    }
    else
    {
        s.money -= total;
        s.bag[item] = uint8_t(bn::min(s.bag[item] + _count, max_trade));
        line.append("Here you are: ");
    }

    line.append(bn::to_string<4>(_count));
    line.append(" ");
    line.append(data::items[item].name);
    line.append(_count > 1 ? "s" : "");
    line.append(_selling ? " for " : ", for ");
    line.append(bn::to_string<8>(total));
    line.append(" coins.");
    sfx::play(sfx::effect::item);
    _draw_money();
    _layer.clear(21, 6, 8, 4);
    _say(line);
    _mode = mode::told;
}

bool shop_screen::update()
{
    sfx::menu_keys();

    switch(_mode)
    {

    case mode::choose:
    {
        int chosen = _choice->update();

        if(chosen == menu::waiting)
        {
            return true;
        }

        _choice.reset();

        if(chosen == menu::cancelled || chosen == 2)
        {
            return false;
        }

        _open_list(chosen == 1);
        return true;
    }

    case mode::list:
    {
        int count = _items.size() + 1;

        if(bn::keypad::b_pressed() || (bn::keypad::a_pressed() && _selected == _items.size()))
        {
            _open_choice();
        }
        else if(bn::keypad::a_pressed())
        {
            _count = 1;
            _mode = mode::quantity;
            _draw_quantity();
        }
        else if(bn::keypad::up_pressed() || bn::keypad::down_pressed())
        {
            _selected = (_selected + (bn::keypad::up_pressed() ? count - 1 : 1)) % count;
            _top = bn::clamp(_top, _selected - rows + 1, _selected);
            _draw_list();
        }

        return true;
    }

    case mode::quantity:
    {
        int item = _items[_selected];
        int most = _selling ? state().bag[item] : max_trade - state().bag[item];
        most = bn::max(most, 1);

        if(bn::keypad::b_pressed())
        {
            _layer.clear(21, 6, 8, 4);
            _draw_money();
            _mode = mode::list;
        }
        else if(bn::keypad::a_pressed())
        {
            _trade();
        }
        else if(bn::keypad::up_pressed() || bn::keypad::down_pressed() || bn::keypad::left_pressed() ||
                bn::keypad::right_pressed())
        {
            // up and down by one, left and right by ten
            int step = bn::keypad::up_pressed() ? 1 : bn::keypad::down_pressed() ? -1 : bn::keypad::right_pressed() ?
                                                                                     10 : -10;
            _count = bn::clamp(_count + step, 1, most);
            _draw_quantity();
        }

        return true;
    }

    case mode::told:
        if(bn::keypad::a_pressed() || bn::keypad::b_pressed())
        {
            if(_selling)
            {
                // what's left to sell
                _open_list(true);
            }
            else
            {
                _layer.clear(21, 6, 8, 4);
                _draw_money();
                _mode = mode::list;
                _draw_list();
            }
        }

        return true;

    default:
        return true;
    }
}

// --- the box --------------------------------------------------------------------------------------------

box_screen::box_screen(ui_layer& layer) :
    _origin(layer),
    _layer(layer),
    _cursor(make_cursor())
{
    _draw();
    _say("A moves a monster across. B closes the box.");
}

box_screen::~box_screen()
{
    _layer.clear();
}

void box_screen::_draw()
{
    const game_state& s = state();
    _labels.clear();
    _layer.panel(1, 1, 13, 13);
    _layer.panel(15, 1, 14, 13);
    _layer.panel(0, 14, 30, 6);
    ui_text::print(_labels, 16, 10, "Party", tone::dim);
    bn::string<16> title = "Box ";
    title.append(fraction(s.box_count, box_size));
    ui_text::print(_labels, 128, 10, title, tone::dim);

    for(int index = 0; index < s.party_count; ++index)
    {
        const monster& m = s.party[index];
        ui_text::print(_labels, 26, 26 + index * 14, m.data().name);
        ui_text::print_right(_labels, 104, 26 + index * 14, level_of(m), tone::dim);
    }

    for(int row = 0; row < rows && _top + row < s.box_count; ++row)
    {
        const monster& m = s.box[_top + row];
        ui_text::print(_labels, 138, 26 + row * 14, m.data().name);
        ui_text::print_right(_labels, 224, 26 + row * 14, level_of(m), tone::dim);
    }

    _point();
}

void box_screen::_say(const bn::string_view& text)
{
    _message.clear();
    ui_text::print(_message, 8, 118, text);
}

void box_screen::_point()
{
    bool empty = _side == 1 && state().box_count == 0;
    _cursor.set_visible(! empty);
    int x = _side == 0 ? 16 : 128;
    _cursor.set_top_left_position(x, 26 + (_selected - (_side ? _top : 0)) * 14 + 5);
}

bool box_screen::update()
{
    sfx::menu_keys();

    const game_state& s = state();
    int count = _side == 0 ? s.party_count : s.box_count;

    if(bn::keypad::b_pressed())
    {
        return false;
    }

    if(bn::keypad::left_pressed() || bn::keypad::right_pressed())
    {
        _side = bn::keypad::right_pressed() ? 1 : 0;
        _selected = 0;
        _top = 0;
        _draw();
        return true;
    }

    if(count && (bn::keypad::up_pressed() || bn::keypad::down_pressed()))
    {
        _selected = (_selected + (bn::keypad::up_pressed() ? count - 1 : 1)) % count;

        if(_side == 1)
        {
            int top = bn::clamp(_top, _selected - rows + 1, _selected);

            if(top != _top)
            {
                _top = top;
                _draw();
            }
        }

        _point();
        return true;
    }

    if(! count || ! bn::keypad::a_pressed())
    {
        return true;
    }

    bn::string<48> said(_side == 0 ? s.party[_selected].data().name : s.box[_selected].data().name);

    if(_side == 0)
    {
        if(s.party_count <= 1)
        {
            _say("You can't put your last monster away.");
            return true;
        }

        if(! deposit(_selected))
        {
            _say("The box is full.");
            return true;
        }

        said.append(" went into the box.");
    }
    else
    {
        if(! withdraw(_selected))
        {
            _say("Your party is full.");
            return true;
        }

        said.append(" joined your party.");
    }

    int left = _side == 0 ? s.party_count : s.box_count;
    _selected = bn::min(_selected, bn::max(left - 1, 0));
    _top = bn::clamp(_top, bn::max(_selected - rows + 1, 0), _selected);
    _draw();
    _say(said);
    return true;
}

}
