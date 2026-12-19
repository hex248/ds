#pragma once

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
  SFX_COUNT,
} Sfx;

void audioInit(void);
/** plays an effect; repeats of one effect within the same frame are dropped */
void sfxPlay(Sfx sfx);
void audioFrame(void);
void musicStart(void);
void musicStop(void);
void musicVolume(int volume);
