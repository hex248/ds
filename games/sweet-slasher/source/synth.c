#include "synth.h"

#include <math.h>
#include <string.h>

#define VOICES 24
#define UNISON_MAX 3
/** samples between updates of pitch, filter and pulse width */
#define CONTROL 16
/** the longest echo, and the reverb's buffers, are sized for this rate */
#define MAX_RATE 48000
#define DELAY_FRAMES MAX_RATE
#define SINE_SIZE 1024
/** a tail of this long rings out after a song that doesn't loop */
#define TAIL_SECONDS 3.0f
/** how fast a note is cut when its channel moves on */
#define CUT_SECONDS 0.004f
/** -60 db, as a natural log */
#define LN_1000 6.9077553f
#define PI 3.14159265f

typedef enum { ENV_OFF, ENV_ATTACK, ENV_DECAY, ENV_RELEASE } EnvStage;

typedef struct {
  const SynthInstrument *ins;
  uint8_t stage;
  uint8_t channel;
  uint8_t unison;
  uint8_t arpStep;
  uint8_t index;
  /** where in the song it started, so a chord's notes don't cut each other */
  uint32_t startedAt;
  uint32_t serial;
  /** samples until it's released; held until cut when not timed */
  uint32_t held;
  bool timed;
  /** semitones: where the pitch is, and where it's heading */
  float pitch, target;
  float glideCoef;
  float velocity;
  const int8_t *arp;
  float arpClock;
  /** seconds since it started, at control rate */
  float time;
  float env, attackInc, decayCoef, releaseCoef;
  float phase[UNISON_MAX], inc[UNISON_MAX], detune[UNISON_MAX];
  float gainL[UNISON_MAX], gainR[UNISON_MAX];
  float subPhase, subInc;
  float width;
  /** state-variable filter coefficients and state, per side */
  float k, a1, a2, a3;
  float ic1[2], ic2[2];
  uint32_t lfsr;
  float noise, noisePhase, noiseInc;
  int control;
} Voice;

static float rate = 32000.0f;
static float invRate = 1.0f / 32000.0f;
static float sineTable[SINE_SIZE + 1];

static Voice voices[VOICES];
static uint32_t serial;
static uint32_t seed = 0x12345678u;
static uint32_t muted;

static const SynthSong *song;
static bool active;
static bool sequencing;
static double samplesPerTick;
static uint32_t position;
static uint32_t nextEvent;
static uint32_t nextEventAt;
static uint32_t endAt, loopAt, loopEvent;
static float tail;

static float duckEnv, duckReleaseCoef;

/** a highpass at 20 hz on the way out, so drive and crushing can't leave the mix off centre */
static float dcCoef, dcInL, dcInR, dcOutL, dcOutR;
static bool duckRising;

static bool curdling;
static float curdleTime, curdleLength, curdleGain, curdleFade;

static float delayL[DELAY_FRAMES], delayR[DELAY_FRAMES];
static int delayWrite, delayLength;
static float delayLowL, delayLowR;

// a small freeverb: four combs and two allpasses a side
static const int COMB_TUNING[4] = { 1116, 1188, 1277, 1356 };
static const int ALLPASS_TUNING[2] = { 556, 441 };
#define STEREO_SPREAD 23
#define COMB_MAX 1536
#define ALLPASS_MAX 640

typedef struct {
  float buffer[COMB_MAX];
  int length, index;
  float low;
} Comb;

typedef struct {
  float buffer[ALLPASS_MAX];
  int length, index;
} Allpass;

static Comb combs[2][4];
static Allpass allpasses[2][2];
static float combFeedback, combDamping;

static float sine01(float phase) {
  float x = phase * SINE_SIZE;
  int i = (int)x;
  float f = x - (float)i;
  return sineTable[i] + (sineTable[i + 1] - sineTable[i]) * f;
}

static float wrap01(float x) {
  return x - floorf(x);
}

static float softClip(float x) {
  if (x > 3.0f) return 1.0f;
  if (x < -3.0f) return -1.0f;
  float x2 = x * x;
  return x * (27.0f + x2) / (27.0f + 9.0f * x2);
}

static uint32_t nextRandom(void) {
  seed ^= seed << 13;
  seed ^= seed >> 17;
  seed ^= seed << 5;
  return seed;
}

static float noteHz(float note) {
  return 440.0f * exp2f((note - 69.0f) / 12.0f);
}

/** the step a decaying level takes each sample to fall 60 db in `seconds` */
static float fallCoef(float seconds) {
  if (seconds < 0.001f) seconds = 0.001f;
  return expf(-LN_1000 / (seconds * rate));
}

static float polyBlep(float t, float dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1.0f;
  }
  if (t > 1.0f - dt) {
    t = (t - 1.0f) / dt;
    return t * t + t + t + 1.0f;
  }
  return 0.0f;
}

static float oscillate(const Voice *v, int k) {
  float t = v->phase[k];
  float dt = v->inc[k];
  switch (v->ins->wave) {
    case WAVE_SAW:
      return 2.0f * t - 1.0f - polyBlep(t, dt);
    case WAVE_PULSE: {
      float w = v->width;
      float out = (t < w ? 1.0f : -1.0f) + polyBlep(t, dt) - polyBlep(wrap01(t + 1.0f - w), dt);
      // centred, so narrow pulses don't push the mix off zero
      return out - (2.0f * w - 1.0f);
    }
    case WAVE_TRIANGLE:
      return 1.0f - 4.0f * fabsf(t - 0.5f);
    case WAVE_SINE:
      return sine01(t);
    default:
      return 0.0f;
  }
}

// --- effects ----------------------------------------------------------------------------

static void effectsClear(void) {
  memset(delayL, 0, sizeof(delayL));
  memset(delayR, 0, sizeof(delayR));
  delayLowL = delayLowR = 0.0f;
  for (int side = 0; side < 2; side++) {
    for (int i = 0; i < 4; i++) {
      memset(combs[side][i].buffer, 0, sizeof(combs[side][i].buffer));
      combs[side][i].low = 0.0f;
    }
    for (int i = 0; i < 2; i++) memset(allpasses[side][i].buffer, 0, sizeof(allpasses[side][i].buffer));
  }
  duckEnv = 0.0f;
  duckRising = false;
  dcInL = dcInR = dcOutL = dcOutR = 0.0f;
}

static int scaled(int length, int max) {
  int n = (int)((float)length * rate / 44100.0f);
  if (n < 1) n = 1;
  return n > max ? max : n;
}

static void effectsSetup(void) {
  for (int side = 0; side < 2; side++) {
    for (int i = 0; i < 4; i++) {
      combs[side][i].length = scaled(COMB_TUNING[i] + side * STEREO_SPREAD, COMB_MAX);
      combs[side][i].index = 0;
    }
    for (int i = 0; i < 2; i++) {
      allpasses[side][i].length = scaled(ALLPASS_TUNING[i] + side * STEREO_SPREAD, ALLPASS_MAX);
      allpasses[side][i].index = 0;
    }
  }
}

static float reverbSide(int side, float in) {
  float out = 0.0f;
  for (int i = 0; i < 4; i++) {
    Comb *c = &combs[side][i];
    float y = c->buffer[c->index];
    c->low = y * (1.0f - combDamping) + c->low * combDamping;
    c->buffer[c->index] = in + c->low * combFeedback;
    if (++c->index >= c->length) c->index = 0;
    out += y;
  }
  for (int i = 0; i < 2; i++) {
    Allpass *a = &allpasses[side][i];
    float y = a->buffer[a->index];
    a->buffer[a->index] = out + y * 0.5f;
    if (++a->index >= a->length) a->index = 0;
    out = y - out;
  }
  return out;
}

// --- voices -----------------------------------------------------------------------------

static void release(Voice *v, float seconds) {
  if (v->stage == ENV_OFF) return;
  v->stage = ENV_RELEASE;
  v->releaseCoef = fallCoef(seconds);
}

static Voice *allocate(void) {
  Voice *best = NULL;
  for (int i = 0; i < VOICES; i++) {
    Voice *v = &voices[i];
    if (v->stage == ENV_OFF) return v;
    // the quietest released note, or failing that the oldest
    if (!best) best = v;
    else if (v->stage == ENV_RELEASE && (best->stage != ENV_RELEASE || v->env < best->env)) best = v;
    else if (best->stage != ENV_RELEASE && v->serial < best->serial) best = v;
  }
  return best;
}

static void control(Voice *v) {
  const SynthInstrument *ins = v->ins;
  float seconds = (float)CONTROL * invRate;
  v->time += seconds;
  v->pitch = v->target + (v->pitch - v->target) * v->glideCoef;
  float note = v->pitch;
  if (v->arp) {
    v->arpClock += seconds;
    if (ins->arpRate > 0.0f && v->arpClock >= ins->arpRate) {
      v->arpClock -= ins->arpRate;
      v->arpStep = (uint8_t)((v->arpStep + 1) % SYNTH_ARP_NOTES);
      // a chord shorter than four notes ends early and wraps round
      if (v->arpStep && v->arp[v->arpStep] == 0) v->arpStep = 0;
    }
    note += v->arp[v->arpStep];
  }
  if (ins->pitchEnv != 0.0f) note += ins->pitchEnv * expf(-v->time * LN_1000 / (ins->pitchDecay > 0.001f ? ins->pitchDecay : 0.001f));
  if (ins->vibratoDepth > 0.0f && v->time > ins->vibratoDelay) {
    float t = v->time - ins->vibratoDelay;
    float fade = t < 0.25f ? t * 4.0f : 1.0f;
    note += ins->vibratoDepth * fade * sine01(wrap01(t * ins->vibratoRate));
  }
  if (curdling) {
    // each note sinks its own way, so the chord curdles as it goes
    float t = curdleTime;
    float progress = t / curdleLength;
    float sink = (v->index % 2 ? 1.5f : 2.5f) * progress * sqrtf(progress) + 0.08f * (float)(v->index % 5) * t;
    note -= sink;
    note += 0.2f * sine01(wrap01(t * (5.0f + (float)(v->index % 5)) / (2.0f * PI))) * (t < 1.0f ? t : 1.0f);
  }
  float hz = noteHz(note);
  for (int k = 0; k < v->unison; k++) {
    v->inc[k] = hz * exp2f(v->detune[k] / 12.0f) * invRate;
    if (v->inc[k] > 0.49f) v->inc[k] = 0.49f;
  }
  v->subInc = hz * 0.5f * invRate;
  // noise steps four times a cycle, so the top notes are full white noise
  v->noiseInc = hz * 4.0f * invRate;
  if (v->noiseInc > 1.0f) v->noiseInc = 1.0f;
  float width = ins->width;
  if (ins->pwmDepth > 0.0f) width += ins->pwmDepth * sine01(wrap01(v->time * ins->pwmRate));
  if (curdling) width += 0.2f * (curdleTime / curdleLength);
  v->width = width < 0.05f ? 0.05f : width > 0.95f ? 0.95f : width;
  if (ins->filter != FILTER_NONE) {
    float octaves = ins->keytrack * (note - 60.0f) / 12.0f;
    if (ins->filterEnv != 0.0f) octaves += ins->filterEnv * expf(-v->time * LN_1000 / (ins->filterDecay > 0.001f ? ins->filterDecay : 0.001f));
    float cutoff = ins->cutoff * exp2f(octaves);
    float limit = rate * 0.45f;
    if (cutoff > limit) cutoff = limit;
    if (cutoff < 20.0f) cutoff = 20.0f;
    float g = tanf(PI * cutoff * invRate);
    v->k = 1.0f / (ins->resonance > 0.1f ? ins->resonance : 0.1f);
    v->a1 = 1.0f / (1.0f + g * (g + v->k));
    v->a2 = g * v->a1;
    v->a3 = g * v->a2;
  }
}

static void start(const SynthEvent *e) {
  const SynthInstrument *ins = &song->instruments[e->instrument];
  if (ins->flags & INSTRUMENT_DUCKS) duckRising = true;
  uint32_t held = (uint32_t)((double)e->length * samplesPerTick);
  const int8_t *arp = e->arp ? song->arps[e->arp] : NULL;
  bool mono = !(song->polyChannels & (1u << e->channel));

  if (e->flags & EVENT_GLIDE) {
    Voice *last = NULL;
    for (int i = 0; i < VOICES; i++) {
      Voice *v = &voices[i];
      if (v->stage != ENV_OFF && v->stage != ENV_RELEASE && v->channel == e->channel && (!last || v->serial > last->serial)) last = v;
    }
    if (last) {
      last->target = (float)e->note;
      last->held = held;
      last->timed = e->length > 0;
      last->arp = arp;
      return;
    }
  }
  if (mono) {
    for (int i = 0; i < VOICES; i++) {
      Voice *v = &voices[i];
      if (v->stage != ENV_OFF && v->channel == e->channel && v->startedAt != position) release(v, CUT_SECONDS);
    }
  }

  Voice *v = allocate();
  int index = (int)(v - voices);
  float prev = v->stage != ENV_OFF ? v->env : 0.0f;
  memset(v, 0, sizeof(*v));
  v->ins = ins;
  v->index = (uint8_t)index;
  v->channel = e->channel;
  v->startedAt = position;
  v->serial = ++serial;
  v->held = held;
  v->timed = e->length > 0;
  v->pitch = v->target = (float)e->note;
  v->glideCoef = ins->glide > 0.0f ? expf(-(float)CONTROL * invRate * 4.0f / ins->glide) : 0.0f;
  v->velocity = (float)e->velocity / 127.0f;
  v->arp = arp;
  // a stolen voice starts from where it was, rather than clicking to silence
  v->env = prev;
  v->stage = ENV_ATTACK;
  v->attackInc = 1.0f / ((ins->attack > 0.001f ? ins->attack : 0.001f) * rate);
  v->decayCoef = fallCoef(ins->decay);
  v->releaseCoef = fallCoef(ins->release);
  v->lfsr = nextRandom() | 1u;

  int n = ins->unison < 1 ? 1 : ins->unison > UNISON_MAX ? UNISON_MAX : ins->unison;
  if (ins->wave == WAVE_NOISE || ins->wave == WAVE_METAL) n = 1;
  v->unison = (uint8_t)n;
  float level = 1.0f / sqrtf((float)n);
  for (int k = 0; k < n; k++) {
    float spread = n == 1 ? 0.0f : -1.0f + 2.0f * (float)k / (float)(n - 1);
    v->detune[k] = spread * ins->detune * (n == 2 ? 0.5f : 1.0f);
    float pan = ins->pan + spread * ins->spread;
    if (pan < -1.0f) pan = -1.0f;
    if (pan > 1.0f) pan = 1.0f;
    // equal power: a quarter turn from hard left to hard right
    float angle = (pan + 1.0f) * 0.125f;
    v->gainL[k] = sine01(wrap01(angle + 0.25f)) * level;
    v->gainR[k] = sine01(angle) * level;
    // detuned copies start at random phases, or they'd all click in together
    v->phase[k] = n > 1 ? (float)(nextRandom() >> 8) / 16777216.0f : 0.0f;
  }
  control(v);
  v->time = 0.0f;
  v->control = CONTROL;
}

/** one voice's next stereo sample */
static void voiceSample(Voice *v, float *outL, float *outR) {
  const SynthInstrument *ins = v->ins;
  if (--v->control <= 0) {
    v->control = CONTROL;
    control(v);
  }
  if (v->timed && !curdling) {
    if (v->held) v->held--;
    else if (v->stage != ENV_RELEASE) release(v, ins->release);
  }
  switch (v->stage) {
    case ENV_ATTACK:
      v->env += v->attackInc;
      if (v->env >= 1.0f) {
        v->env = 1.0f;
        v->stage = ENV_DECAY;
      }
      break;
    case ENV_DECAY:
      v->env = ins->sustain + (v->env - ins->sustain) * v->decayCoef;
      break;
    case ENV_RELEASE:
      v->env *= v->releaseCoef;
      if (v->env < 0.0001f) {
        v->stage = ENV_OFF;
        return;
      }
      break;
  }

  float l = 0.0f, r = 0.0f;
  if (ins->wave == WAVE_NOISE || ins->wave == WAVE_METAL) {
    v->noisePhase += v->noiseInc;
    if (v->noisePhase >= 1.0f) {
      v->noisePhase -= floorf(v->noisePhase);
      // the metallic kind is a short loop of the noise, so it rings at a pitch
      uint32_t tap = ins->wave == WAVE_METAL ? 6 : 1;
      uint32_t bit = (v->lfsr ^ (v->lfsr >> tap)) & 1u;
      v->lfsr = (v->lfsr >> 1) | (bit << 14);
      v->noise = (v->lfsr & 1u) ? 1.0f : -1.0f;
    }
    l = v->noise * v->gainL[0];
    r = v->noise * v->gainR[0];
  } else {
    for (int k = 0; k < v->unison; k++) {
      float s = oscillate(v, k);
      l += s * v->gainL[k];
      r += s * v->gainR[k];
      v->phase[k] += v->inc[k];
      if (v->phase[k] >= 1.0f) v->phase[k] -= 1.0f;
    }
  }
  if (ins->sub > 0.0f) {
    float s = (v->subPhase < 0.5f ? 1.0f : -1.0f) * ins->sub * 0.7f;
    l += s;
    r += s;
    v->subPhase += v->subInc;
    if (v->subPhase >= 1.0f) v->subPhase -= 1.0f;
  }
  if (ins->drive > 0.0f) {
    l = softClip(l * ins->drive);
    r = softClip(r * ins->drive);
  }
  if (ins->bits) {
    float steps = (float)(1 << (ins->bits - 1));
    l = floorf(l * steps + 0.5f) / steps;
    r = floorf(r * steps + 0.5f) / steps;
  }
  if (ins->filter != FILTER_NONE) {
    float *in[2] = { &l, &r };
    for (int side = 0; side < 2; side++) {
      float v0 = *in[side];
      float v3 = v0 - v->ic2[side];
      float v1 = v->a1 * v->ic1[side] + v->a2 * v3;
      float v2 = v->ic2[side] + v->a2 * v->ic1[side] + v->a3 * v3;
      v->ic1[side] = 2.0f * v1 - v->ic1[side];
      v->ic2[side] = 2.0f * v2 - v->ic2[side];
      *in[side] = ins->filter == FILTER_LOW ? v2 : ins->filter == FILTER_BAND ? v1 : v0 - v->k * v1 - v2;
    }
  }
  float amp = v->env * v->velocity * ins->gain;
  *outL = l * amp;
  *outR = r * amp;
}

// --- the song ---------------------------------------------------------------------------

static uint32_t sampleAt(uint32_t tick) {
  return (uint32_t)((double)tick * samplesPerTick + 0.5);
}

static void sequence(void) {
  while (nextEvent < song->eventCount && position >= nextEventAt) {
    start(&song->events[nextEvent]);
    if (++nextEvent < song->eventCount) nextEventAt = sampleAt(song->events[nextEvent].tick);
  }
  if (++position < endAt) return;
  if (song->loops) {
    position = loopAt;
    nextEvent = loopEvent;
    nextEventAt = nextEvent < song->eventCount ? sampleAt(song->events[nextEvent].tick) : endAt;
  } else {
    sequencing = false;
  }
}

void synthInit(int sampleRate) {
  rate = sampleRate > 0 ? (float)sampleRate : 32000.0f;
  invRate = 1.0f / rate;
  dcCoef = 1.0f - 2.0f * PI * 20.0f * invRate;
  for (int i = 0; i <= SINE_SIZE; i++) sineTable[i] = sinf((float)i * 2.0f * PI / SINE_SIZE);
  effectsSetup();
  synthStop();
}

void synthPlay(const SynthSong *next) {
  synthStop();
  song = next;
  samplesPerTick = (double)rate * 60.0 / ((double)next->bpm * SYNTH_TICKS_PER_BEAT);
  position = 0;
  nextEvent = 0;
  nextEventAt = next->eventCount ? sampleAt(next->events[0].tick) : 0;
  endAt = sampleAt(next->lengthTicks);
  loopAt = sampleAt(next->loopTick);
  loopEvent = 0;
  while (loopEvent < next->eventCount && next->events[loopEvent].tick < next->loopTick) loopEvent++;
  delayLength = (int)(next->delayTime * rate);
  if (delayLength < 1) delayLength = 1;
  if (delayLength >= DELAY_FRAMES) delayLength = DELAY_FRAMES - 1;
  delayWrite = 0;
  combFeedback = 0.7f + 0.28f * next->reverbSize;
  combDamping = next->reverbDamping * 0.4f;
  duckReleaseCoef = fallCoef(next->duckRelease);
  tail = TAIL_SECONDS;
  active = true;
  sequencing = true;
}

void synthStop(void) {
  active = false;
  sequencing = false;
  curdling = false;
  song = NULL;
  for (int i = 0; i < VOICES; i++) voices[i].stage = ENV_OFF;
  effectsClear();
}

bool synthActive(void) {
  return active;
}

void synthCurdle(float seconds) {
  if (!active) return;
  sequencing = false;
  curdling = true;
  curdleTime = 0.0f;
  curdleLength = seconds > 0.1f ? seconds : 0.1f;
  curdleGain = 1.0f;
  curdleFade = expf(-1.6f * invRate);
}

void synthMute(uint32_t channels) {
  muted = channels;
}

void synthRender(float *left, float *right, int frames) {
  if (!active) {
    memset(left, 0, sizeof(float) * (size_t)frames);
    memset(right, 0, sizeof(float) * (size_t)frames);
    return;
  }
  float delayReturn = song->delayTime > 0.0f ? 1.0f : 0.0f;
  float delayTone = song->delayTone;
  for (int f = 0; f < frames; f++) {
    if (sequencing) sequence();
    if (duckRising) {
      duckEnv += 1.0f / (0.003f * rate);
      if (duckEnv >= 1.0f) {
        duckEnv = 1.0f;
        duckRising = false;
      }
    } else {
      duckEnv *= duckReleaseCoef;
    }
    float duck = 1.0f - song->duckDepth * duckEnv;

    float dryL = 0.0f, dryR = 0.0f, delayIn = 0.0f, reverbL = 0.0f, reverbR = 0.0f;
    bool sounding = false;
    for (int i = 0; i < VOICES; i++) {
      Voice *v = &voices[i];
      if (v->stage == ENV_OFF) continue;
      sounding = true;
      float l = 0.0f, r = 0.0f;
      voiceSample(v, &l, &r);
      if (v->stage == ENV_OFF || (muted & (1u << v->channel))) continue;
      const SynthInstrument *ins = v->ins;
      if (ins->flags & INSTRUMENT_DUCKED) {
        l *= duck;
        r *= duck;
      }
      dryL += l;
      dryR += r;
      delayIn += (l + r) * 0.5f * ins->delaySend;
      reverbL += l * ins->reverbSend;
      reverbR += r * ins->reverbSend;
    }

    // ping-pong: the left echo feeds the right, and the right the left
    int read = delayWrite - delayLength;
    if (read < 0) read += DELAY_FRAMES;
    float echoL = delayL[read] * delayReturn, echoR = delayR[read] * delayReturn;
    delayLowL += delayTone * (echoR - delayLowL);
    delayLowR += delayTone * (echoL - delayLowR);
    delayL[delayWrite] = delayIn + delayLowL * song->delayFeedback;
    delayR[delayWrite] = delayLowR * song->delayFeedback;
    if (++delayWrite >= DELAY_FRAMES) delayWrite = 0;

    float wetL = reverbSide(0, (reverbL + echoL * 0.3f) * 0.03f) * song->reverbReturn;
    float wetR = reverbSide(1, (reverbR + echoR * 0.3f) * 0.03f) * song->reverbReturn;

    float gain = song->gain;
    if (curdling) {
      curdleTime += invRate;
      curdleGain *= curdleFade;
      gain *= curdleGain;
      if (curdleTime >= curdleLength) {
        synthStop();
        for (; f < frames; f++) left[f] = right[f] = 0.0f;
        return;
      }
    }
    float outL = (dryL + echoL + wetL) * gain, outR = (dryR + echoR + wetR) * gain;
    dcOutL = outL - dcInL + dcCoef * dcOutL;
    dcOutR = outR - dcInR + dcCoef * dcOutR;
    dcInL = outL;
    dcInR = outR;
    left[f] = dcOutL;
    right[f] = dcOutR;

    if (!sequencing && !sounding) {
      tail -= invRate;
      if (tail <= 0.0f) {
        synthStop();
        for (f++; f < frames; f++) left[f] = right[f] = 0.0f;
        return;
      }
    }
  }
}
