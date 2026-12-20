#include "audio.h"

#include <math.h>

#include "sounds.h"
#include "synth.h"

typedef struct {
  const int16_t *data;
  uint32_t length;
  uint8_t volume;
} Sample;

#define SAMPLE(name, vol) { snd_##name, sizeof(snd_##name) / sizeof(int16_t), vol }

// the sounds are levelled when they're made (tools/sounds.ts), so these mostly sit together
static const Sample samples[SFX_COUNT] = {
  [SFX_LIGHT] = SAMPLE(light, 100),
  [SFX_PLUCK] = SAMPLE(pluck, 100),
  [SFX_CASH] = SAMPLE(cash, 110),
  [SFX_FADE] = SAMPLE(fade, 100),
  [SFX_DARK] = SAMPLE(dark, 115),
  [SFX_BUMP] = SAMPLE(bump, 115),
  [SFX_START] = SAMPLE(start, 105),
  [SFX_SELECT] = SAMPLE(select, 100),
  [SFX_RUMBLE] = SAMPLE(rumble, 120),
  [SFX_ROAR] = SAMPLE(roar, 120),
  [SFX_WARN] = SAMPLE(warn, 105),
  [SFX_SWEEP] = SAMPLE(sweep, 110),
  [SFX_EMBER] = SAMPLE(ember, 105),
  [SFX_GUST] = SAMPLE(gust, 110),
  [SFX_GAZE] = SAMPLE(gaze, 100),
  [SFX_INHALE] = SAMPLE(inhale, 105),
  [SFX_STRIKE] = SAMPLE(strike, 115),
  [SFX_SHED] = SAMPLE(shed, 90),
  [SFX_HURT] = SAMPLE(hurt, 115),
  [SFX_DAWN] = SAMPLE(dawn, 115),
  [SFX_LOW] = SAMPLE(low, 100),
};

/** frames an effect waits before it can play again, where once a frame is too often */
static const uint8_t minGap[SFX_COUNT] = {
  [SFX_EMBER] = 6,
  [SFX_SHED] = 10,
  [SFX_WARN] = 10,
};

/** effects can overlap this much; the oldest is cut off when they run out */
#define VOICES 12
/** sample positions are 20.12 fixed point */
#define POS_SHIFT 12
#define POS_MASK ((1u << POS_SHIFT) - 1)
#define MUSIC_BLOCK 256
/** the music's level against the effects */
#define MUSIC_LEVEL 0.8f
/** seconds the old track takes to fade when another starts over it */
#define MUSIC_FADE 0.15f

typedef struct {
  const int16_t *data;
  uint32_t length;
  uint32_t position;
  uint32_t step;
  int volume;
  bool active;
  uint32_t started;
} Voice;

static Voice voices[VOICES];
static uint8_t quiet[SFX_COUNT];
static int outputRate = 32000;
static uint32_t starts;

static bool musicOn;
static MusicTrack track;
static bool pending;
static float musicL[MUSIC_BLOCK], musicR[MUSIC_BLOCK];
static int musicPos = MUSIC_BLOCK;
static float musicGain, musicTarget;
static float fade = 1.0f, fadeStep;

static uint32_t stepFor(int rate) {
  return (uint32_t)(((uint64_t)rate << POS_SHIFT) / (uint32_t)outputRate);
}

void audioInit(int sampleRate) {
  outputRate = sampleRate > 0 ? sampleRate : 32000;
  for (int i = 0; i < VOICES; i++) voices[i].active = false;
  synthInit(outputRate);
  fadeStep = 1.0f / (MUSIC_FADE * (float)outputRate);
  musicOn = false;
  pending = false;
  musicTarget = MUSIC_LEVEL;
}

static void voice(Sfx sfx, int rate) {
  Voice *v = &voices[0];
  for (int i = 0; i < VOICES; i++) {
    if (!voices[i].active) {
      v = &voices[i];
      break;
    }
    if (voices[i].started < v->started) v = &voices[i];
  }
  *v = (Voice){
    .data = samples[sfx].data,
    .length = samples[sfx].length,
    .step = stepFor(rate),
    .volume = samples[sfx].volume,
    .active = true,
    .started = ++starts,
  };
}

void sfxPlay(Sfx sfx) {
  if (quiet[sfx]) return;
  quiet[sfx] = minGap[sfx] ? minGap[sfx] : 1;
  voice(sfx, SOUND_RATE);
}

void sfxPluck(int lineLength) {
  // the night's scale (a minor pentatonic), climbing two octaves and then staying at the top
  static const int8_t scale[5] = { 0, 3, 5, 7, 10 };
  int n = lineLength > 0 ? lineLength - 1 : 0;
  if (n > 10) n = 10;
  int semitones = scale[n % 5] + 12 * (n / 5);
  voice(SFX_PLUCK, (int)((float)SOUND_RATE * powf(2.0f, (float)semitones / 12.0f)));
}

void audioFrame(void) {
  for (int i = 0; i < SFX_COUNT; i++)
    if (quiet[i]) quiet[i]--;
}

static void musicStart(void) {
  synthPlay(&songs[track]);
  musicPos = MUSIC_BLOCK;
  fade = 1.0f;
  pending = false;
  musicOn = true;
}

void musicPlay(MusicTrack next) {
  track = next;
  if (musicOn && synthActive()) pending = true;
  else musicStart();
}

bool musicPlaying(MusicTrack which) {
  return musicOn && track == which;
}

void musicStop(void) {
  musicOn = false;
  pending = false;
  synthStop();
}

void musicVolume(int volume) {
  musicTarget = (float)volume / 60.0f * MUSIC_LEVEL;
}

static int32_t next(Voice *v) {
  if (!v->active) return 0;
  uint32_t index = v->position >> POS_SHIFT;
  if (index + 1 >= v->length) {
    v->active = false;
    return 0;
  }
  int32_t a = v->data[index], b = v->data[index + 1];
  int32_t sample = a + (((b - a) * (int32_t)(v->position & POS_MASK)) >> POS_SHIFT);
  v->position += v->step;
  return sample * v->volume;
}

/** a gentle limiter: untouched below 0.7, leaning over smoothly towards 1 */
static float limit(float x) {
  float a = x < 0.0f ? -x : x;
  if (a <= 0.7f) return x;
  float over = (a - 0.7f) / 0.3f;
  float y = 0.7f + 0.3f * over / (1.0f + over);
  return x < 0.0f ? -y : y;
}

static int16_t pcm(float x) {
  return (int16_t)(limit(x) * 32767.0f);
}

void audioMix(int16_t *out, int frames) {
  for (int f = 0; f < frames; f++) {
    float left = 0.0f, right = 0.0f;
    if (musicOn) {
      if (pending) {
        fade -= fadeStep;
        if (fade <= 0.0f) musicStart();
      }
      musicGain += (musicTarget - musicGain) * 0.002f;
      if (musicPos >= MUSIC_BLOCK) {
        synthRender(musicL, musicR, MUSIC_BLOCK);
        musicPos = 0;
      }
      left = musicL[musicPos] * musicGain * fade;
      right = musicR[musicPos] * musicGain * fade;
      musicPos++;
      if (!synthActive() && !pending) musicOn = false;
    }
    int32_t sfx = 0;
    for (int i = 0; i < VOICES; i++) sfx += next(&voices[i]);
    float effects = (float)sfx * (1.0f / (32768.0f * 127.0f));
    out[f * 2] = pcm(left + effects);
    out[f * 2 + 1] = pcm(right + effects);
  }
}
