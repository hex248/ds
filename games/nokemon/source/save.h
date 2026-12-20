#ifndef NK_SAVE_H
#define NK_SAVE_H

namespace nk::save
{

// the newest valid save into the game state; false when there's none
bool load();

// whether there's a valid save, without loading it
[[nodiscard]] bool exists();

// the game state into the older of the two slots, so a save cut off half way leaves the other intact
void write();

}

#endif
