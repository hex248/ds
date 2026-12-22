#ifndef NK_SFX_H
#define NK_SFX_H

#include "nk_music.h"

// the sound effects and the monsters' cries, over the music
namespace nk::sfx
{

using music::effect;

void play(effect sound);

// a monster's cry; lower and slower when it faints
void cry(int species, bool fainting = false);

// what a menu or a screen sounds like when its keys are pressed. whichever's in charge calls it as it
// updates; only the first a frame counts, so a menu over a screen doesn't sound twice
void menu_keys();

// once a frame
void update();

}

#endif
