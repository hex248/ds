#include "audio.h"

#include <stdbool.h>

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
  [SFX_DASH] = SAMPLE(dash, 45),
  [SFX_SHOOT] = SAMPLE(shoot, 70),
  [SFX_BURST] = SAMPLE(burst, 80),
  [SFX_WARN] = SAMPLE(warn, 110),
  [SFX_POWERUP] = SAMPLE(powerup, 100),
  [SFX_FUSE] = SAMPLE(fuse, 55),
  [SFX_BOOM] = SAMPLE(boom, 100),
  [SFX_HOP] = SAMPLE(hop, 60),
  [SFX_BUBBLE] = SAMPLE(bubble, 70),
  [SFX_STAMPEDE] = SAMPLE(stampede, 100),
  [SFX_SPLAT] = SAMPLE(splat, 120),
  [SFX_SOB] = SAMPLE(sob, 100),
  [SFX_LUNGE] = SAMPLE(lunge, 70),
  [SFX_WEEP] = SAMPLE(weep, 60),
  [SFX_BLINK] = SAMPLE(blink, 70),
  [SFX_HANDS] = SAMPLE(hands, 80),
  [SFX_ROAR] = SAMPLE(roar, 120),
  [SFX_CLEAVE] = SAMPLE(cleave, 90),
  [SFX_WIN] = SAMPLE(win, 110),
  [SFX_SOUR] = SAMPLE(sour, 100),
};

/** frames an effect waits before it can play again, where once a frame is too often */
static const uint8_t minGap[SFX_COUNT] = {
  // a crowd of bonbons would otherwise whoosh constantly
  [SFX_DASH] = 30,
  [SFX_SHOOT] = 6,
  [SFX_FUSE] = 12,
  [SFX_BOOM] = 4,
  [SFX_HOP] = 8,
  [SFX_BUBBLE] = 4,
  [SFX_LUNGE] = 10,
  [SFX_WEEP] = 8,
  [SFX_BLINK] = 10,
  [SFX_HANDS] = 10,
};

/** effects can overlap this much; the oldest is cut off when they run out */
#define VOICES 12
/** sample positions are 20.12 fixed point: room for the music's half a million samples */
#define POS_SHIFT 12

typedef struct {
  const int8_t *data;
  uint32_t length;
  uint32_t position;
  uint32_t step;
  int volume;
  bool loop;
  bool active;
  uint32_t started;
} Voice;

static Voice voices[VOICES];
static Voice music;
static uint8_t quiet[SFX_COUNT];
static int outputRate = 32000;
static int gemPitch;
static uint32_t starts;

static uint32_t stepFor(int rate) {
  return (uint32_t)(((uint64_t)rate << POS_SHIFT) / (uint32_t)outputRate);
}

void audioInit(int sampleRate) {
  outputRate = sampleRate > 0 ? sampleRate : 32000;
  for (int i = 0; i < VOICES; i++) voices[i].active = false;
  music.active = false;
}

void sfxPlay(Sfx sfx) {
  if (quiet[sfx]) return;
  quiet[sfx] = minGap[sfx] ? minGap[sfx] : 1;
  int rate = SOUND_RATE;
  // gems climb in pitch while you hoover them up
  if (sfx == SFX_GEM) {
    gemPitch = (gemPitch + 1) % 6;
    rate += gemPitch * 1200;
  }
  Voice *voice = &voices[0];
  for (int i = 0; i < VOICES; i++) {
    if (!voices[i].active) {
      voice = &voices[i];
      break;
    }
    if (voices[i].started < voice->started) voice = &voices[i];
  }
  *voice = (Voice){
    .data = samples[sfx].data,
    .length = samples[sfx].length,
    .step = stepFor(rate),
    .volume = samples[sfx].volume,
    .active = true,
    .started = ++starts,
  };
}

void audioFrame(void) {
  for (int i = 0; i < SFX_COUNT; i++)
    if (quiet[i]) quiet[i]--;
}

void musicPlay(MusicTrack track) {
  int volume = music.active ? music.volume : 60;
  music = (Voice){
    .data = track == MUSIC_NIGHTMARE ? snd_nightmare : snd_music,
    .length = track == MUSIC_NIGHTMARE ? sizeof(snd_nightmare) : sizeof(snd_music),
    .step = stepFor(SOUND_RATE),
    .volume = volume,
    .loop = true,
    .active = true,
  };
}

void musicStart(void) {
  if (music.active) return;
  musicPlay(MUSIC_CANDY);
}

void musicWarp(int permille) {
  if (permille < 1) permille = 1;
  music.step = stepFor(SOUND_RATE * permille / 1000);
}

void musicStop(void) {
  music.active = false;
}

void musicVolume(int volume) {
  music.volume = volume;
}

static int32_t next(Voice *v) {
  if (!v->active) return 0;
  uint32_t index = v->position >> POS_SHIFT;
  if (index >= v->length) {
    if (!v->loop) {
      v->active = false;
      return 0;
    }
    v->position -= v->length << POS_SHIFT;
    index = v->position >> POS_SHIFT;
  }
  int32_t sample = v->data[index] * v->volume;
  v->position += v->step;
  return sample;
}

void audioMix(int16_t *out, int frames) {
  for (int f = 0; f < frames; f++) {
    // 8-bit samples times 0..127 volume: a loud voice peaks near 15000
    int32_t mix = next(&music);
    for (int i = 0; i < VOICES; i++) mix += next(&voices[i]);
    if (mix > 32767) mix = 32767;
    if (mix < -32768) mix = -32768;
    out[f * 2] = (int16_t)mix;
    out[f * 2 + 1] = (int16_t)mix;
  }
}
