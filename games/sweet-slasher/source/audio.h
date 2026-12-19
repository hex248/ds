// sweet slasher's sound: effects and music mixed in software, so any platform
// only has to play a stream of 16-bit stereo samples. effects are samples
// (tools/sounds.ts); music is played by the synth (synth.h, tools/music.ts).
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "music.h"

typedef enum {
  SFX_SLASH,
  SFX_HIT,
  SFX_POP,
  SFX_GEM,
  SFX_LEVELUP,
  SFX_HURT,
  SFX_CRASH,
  SFX_SELECT,
  SFX_START,
  SFX_DASH,
  SFX_SHOOT,
  SFX_BURST,
  SFX_WARN,
  SFX_POWERUP,
  SFX_FUSE,
  SFX_BOOM,
  SFX_HOP,
  SFX_BUBBLE,
  SFX_STAMPEDE,
  SFX_SPLAT,
  SFX_SOB,
  SFX_LUNGE,
  SFX_WEEP,
  SFX_BLINK,
  SFX_HANDS,
  SFX_ROAR,
  SFX_CLEAVE,
  SFX_COUNT,
} Sfx;

void audioInit(int sampleRate);
/** mixes `frames` stereo frames into out (interleaved left, right) */
void audioMix(int16_t *out, int frames);
/** plays an effect; repeats too close together (the same frame, or closer for some) are dropped */
void sfxPlay(Sfx sfx);
void audioFrame(void);

/** switches to a track from its start, after a moment's fade if another is playing */
void musicPlay(MusicTrack track);
/** true if the track is playing, or about to */
bool musicPlaying(MusicTrack track);
/** bends the music's pitch and speed, in thousandths (1000 is as written), for the tape stall */
void musicWarp(int permille);
/** the music's held notes sink out of tune and drain away */
void musicCurdle(void);
void musicStop(void);
/** 60 is full */
void musicVolume(int volume);
