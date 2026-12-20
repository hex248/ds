// lamplighter's sound: effects and music mixed in software, so any platform only has to play a
// stream of 16-bit stereo samples. effects are samples (tools/sounds.ts); music is played by the
// shared synth (games/shared/source/synth.h, tools/music.ts).
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "music.h"

typedef enum {
  SFX_LIGHT,
  SFX_PLUCK,
  SFX_CASH,
  SFX_FADE,
  SFX_DARK,
  SFX_BUMP,
  SFX_START,
  SFX_SELECT,
  SFX_RUMBLE,
  SFX_ROAR,
  SFX_WARN,
  SFX_SWEEP,
  SFX_EMBER,
  SFX_GUST,
  SFX_GAZE,
  SFX_INHALE,
  SFX_STRIKE,
  SFX_SHED,
  SFX_HURT,
  SFX_DAWN,
  SFX_LOW,
  SFX_COUNT,
} Sfx;

void audioInit(int sampleRate);
/** mixes `frames` stereo frames into out (interleaved left, right) */
void audioMix(int16_t *out, int frames);
void sfxPlay(Sfx sfx);
/** the pluck as a wisp joins: the line's length picks the note, up the night's scale */
void sfxPluck(int lineLength);
/** a frame has passed: effects that were just played may play again */
void audioFrame(void);

/** switches to a track from its start, after a moment's fade if another is playing */
void musicPlay(MusicTrack track);
bool musicPlaying(MusicTrack track);
void musicStop(void);
/** 60 is full */
void musicVolume(int volume);
