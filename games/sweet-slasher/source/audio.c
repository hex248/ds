#include "audio.h"

#include <nds.h>

#include "sounds.h"

typedef struct {
  const int8_t *data;
  uint32_t length;
  uint8_t volume;
} Sample;

#define SAMPLE(name, vol) { snd_##name, sizeof(snd_##name), vol }

static const Sample samples[SFX_COUNT] = {
  [SFX_SLASH] = SAMPLE(slash, 70),
  [SFX_HIT] = SAMPLE(hit, 80),
  [SFX_POP] = SAMPLE(pop, 70),
  [SFX_GEM] = SAMPLE(gem, 60),
  [SFX_LEVELUP] = SAMPLE(levelup, 110),
  [SFX_HURT] = SAMPLE(hurt, 110),
  [SFX_CRASH] = SAMPLE(crash, 120),
  [SFX_SELECT] = SAMPLE(select, 90),
  [SFX_START] = SAMPLE(start, 110),
  [SFX_DASH] = SAMPLE(dash, 90),
  [SFX_SHOOT] = SAMPLE(shoot, 70),
  [SFX_BURST] = SAMPLE(burst, 80),
  [SFX_WARN] = SAMPLE(warn, 110),
};

static bool playedThisFrame[SFX_COUNT];
static int musicChannel = -1;
static int gemPitch;

void audioInit(void) {
  soundEnable();
}

void sfxPlay(Sfx sfx) {
  if (playedThisFrame[sfx]) return;
  playedThisFrame[sfx] = true;
  const Sample *s = &samples[sfx];
  uint16_t freq = SOUND_RATE;
  // gems climb in pitch while you hoover them up
  if (sfx == SFX_GEM) {
    gemPitch = (gemPitch + 1) % 6;
    freq += gemPitch * 1200;
  }
  soundPlaySample(s->data, SoundFormat_8Bit, s->length, freq, s->volume, 64, false, 0);
}

void audioFrame(void) {
  for (int i = 0; i < SFX_COUNT; i++) playedThisFrame[i] = false;
}

void musicStart(void) {
  if (musicChannel >= 0) return;
  musicChannel = soundPlaySample(snd_music, SoundFormat_8Bit, sizeof(snd_music), SOUND_RATE, 60, 64, true, 0);
}

void musicStop(void) {
  if (musicChannel < 0) return;
  soundKill(musicChannel);
  musicChannel = -1;
}

void musicVolume(int volume) {
  if (musicChannel >= 0) soundSetVolume(musicChannel, volume);
}
