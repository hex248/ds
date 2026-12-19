#include "audio.h"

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
  [SFX_SLASH] = SAMPLE(slash, 100),
  [SFX_HIT] = SAMPLE(hit, 100),
  [SFX_POP] = SAMPLE(pop, 100),
  [SFX_GEM] = SAMPLE(gem, 90),
  [SFX_LEVELUP] = SAMPLE(levelup, 110),
  [SFX_HURT] = SAMPLE(hurt, 110),
  [SFX_CRASH] = SAMPLE(crash, 120),
  [SFX_SELECT] = SAMPLE(select, 105),
  [SFX_START] = SAMPLE(start, 110),
  [SFX_DASH] = SAMPLE(dash, 90),
  [SFX_SHOOT] = SAMPLE(shoot, 100),
  [SFX_BURST] = SAMPLE(burst, 105),
  [SFX_WARN] = SAMPLE(warn, 110),
  [SFX_POWERUP] = SAMPLE(powerup, 110),
  [SFX_FUSE] = SAMPLE(fuse, 90),
  [SFX_BOOM] = SAMPLE(boom, 110),
  [SFX_HOP] = SAMPLE(hop, 90),
  [SFX_BUBBLE] = SAMPLE(bubble, 100),
  [SFX_STAMPEDE] = SAMPLE(stampede, 110),
  [SFX_SPLAT] = SAMPLE(splat, 120),
  [SFX_SOB] = SAMPLE(sob, 110),
  [SFX_LUNGE] = SAMPLE(lunge, 100),
  [SFX_WEEP] = SAMPLE(weep, 90),
  [SFX_BLINK] = SAMPLE(blink, 100),
  [SFX_HANDS] = SAMPLE(hands, 105),
  [SFX_ROAR] = SAMPLE(roar, 120),
  [SFX_CLEAVE] = SAMPLE(cleave, 110),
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
/** sample positions are 20.12 fixed point */
#define POS_SHIFT 12
#define POS_MASK ((1u << POS_SHIFT) - 1)
/** music frames rendered at a time, read back at the tape's speed */
#define MUSIC_BLOCK 256
/** the music's level against the effects */
#define MUSIC_LEVEL 0.8f
/** seconds the old track takes to fade when another starts over it */
#define MUSIC_FADE 0.15f
/** the length of the win chord's curdle, in seconds */
#define CURDLE_SECONDS 2.4f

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
static int gemPitch;
static uint32_t starts;

static bool musicOn;
static MusicTrack track;
static bool pending;
static float musicL[MUSIC_BLOCK + 1], musicR[MUSIC_BLOCK + 1];
static float musicPos;
static int musicFilled = 1;
static float musicStep = 1.0f;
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

void sfxPlay(Sfx sfx) {
  if (quiet[sfx]) return;
  quiet[sfx] = minGap[sfx] ? minGap[sfx] : 1;
  int rate = SOUND_RATE;
  // gems climb in pitch while you hoover them up
  if (sfx == SFX_GEM) {
    gemPitch = (gemPitch + 1) % 6;
    rate += gemPitch * 1600;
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

static void musicStart(void) {
  synthPlay(&songs[track]);
  musicL[0] = musicR[0] = 0.0f;
  musicPos = 0.0f;
  musicFilled = 1;
  musicStep = 1.0f;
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

void musicWarp(int permille) {
  if (permille < 1) permille = 1;
  musicStep = (float)permille / 1000.0f;
}

void musicCurdle(void) {
  synthCurdle(CURDLE_SECONDS);
}

void musicStop(void) {
  musicOn = false;
  pending = false;
  synthStop();
}

void musicVolume(int volume) {
  musicTarget = (float)volume / 60.0f * MUSIC_LEVEL;
}

/** the music's next frame, read through the tape at its current speed */
static void musicNext(float *left, float *right) {
  while (musicPos + 1.0f >= (float)musicFilled) {
    // keep the last frame, to read between it and the next block
    musicL[0] = musicL[musicFilled - 1];
    musicR[0] = musicR[musicFilled - 1];
    musicPos -= (float)(musicFilled - 1);
    synthRender(musicL + 1, musicR + 1, MUSIC_BLOCK);
    musicFilled = MUSIC_BLOCK + 1;
  }
  int i = (int)musicPos;
  float f = musicPos - (float)i;
  *left = musicL[i] + (musicL[i + 1] - musicL[i]) * f;
  *right = musicR[i] + (musicR[i + 1] - musicR[i]) * f;
  musicPos += musicStep;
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
      musicNext(&left, &right);
      left *= musicGain * fade;
      right *= musicGain * fade;
      if (!synthActive() && !pending) musicOn = false;
    }
    // 16-bit samples times 0..127 volume
    int32_t sfx = 0;
    for (int i = 0; i < VOICES; i++) sfx += next(&voices[i]);
    float effects = (float)sfx * (1.0f / (32768.0f * 127.0f));
    out[f * 2] = pcm(left + effects);
    out[f * 2 + 1] = pcm(right + effects);
  }
}
