#ifndef NK_MUSIC_H
#define NK_MUSIC_H

#include "nk_music.h"

// what's playing. a change of track fades the old one out first, and asking for the one already playing
// does nothing, so whoever's in charge can just say what it should be every frame.
namespace nk::music
{

void play(track wanted);

// changes at once, for a battle or a cut to silence
void cut(track wanted);

// once a frame
void update();

}

#endif
