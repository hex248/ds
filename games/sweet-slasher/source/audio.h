// sweet slasher's sound: effects and music mixed in software, so any platform
// only has to play a stream of 16-bit stereo samples.
#pragma once

#include <stdint.h>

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
  SFX_COUNT,
} Sfx;

void audioInit(int sampleRate);
/** mixes `frames` stereo frames into out (interleaved left, right) */
void audioMix(int16_t *out, int frames);
/** plays an effect; repeats too close together (the same frame, or closer for some) are dropped */
void sfxPlay(Sfx sfx);
void audioFrame(void);
void musicStart(void);
void musicStop(void);
void musicVolume(int volume);
