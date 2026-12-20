// the games' music: a small sequencer and synth that plays songs written as
// text in each game's tools/music and compiled into its gen/music.c (see
// tools/music/build.ts).
// everything is mixed in float, in stereo, at the platform's rate.
#pragma once

#include <stdbool.h>
#include <stdint.h>

/** ticks in a beat: 16ths are 12, triplet 16ths 8, 32nds 6 */
#define SYNTH_TICKS_PER_BEAT 48
/** arpeggio chords hold this many offsets, in semitones */
#define SYNTH_ARP_NOTES 4

typedef enum { WAVE_PULSE, WAVE_SAW, WAVE_TRIANGLE, WAVE_SINE, WAVE_NOISE, WAVE_METAL } SynthWave;
typedef enum { FILTER_NONE, FILTER_LOW, FILTER_HIGH, FILTER_BAND } SynthFilter;

enum {
  /** ducked by the sidechain */
  INSTRUMENT_DUCKED = 1,
  /** sets the sidechain off when it plays (the kick) */
  INSTRUMENT_DUCKS = 2,
};

typedef struct {
  uint8_t wave;
  /** oscillators per note, 1 to 3, detuned and spread across the stereo field */
  uint8_t unison;
  uint8_t filter;
  uint8_t flags;
  /** bit depth to crush to, 0 for none */
  uint8_t bits;
  /** pulse width 0..1, and its modulation */
  float width, pwmDepth, pwmRate;
  /** unison spread in semitones, and how wide it sits, 0..1 */
  float detune, spread;
  /** a square an octave down, as a level */
  float sub;
  /** seconds, and sustain as a level */
  float attack, decay, sustain, release;
  /** hz, q, octaves of envelope sweep, seconds it falls over, and 0..1 of the note's pitch it follows */
  float cutoff, resonance, filterEnv, filterDecay, keytrack;
  /** semitones the pitch starts away from the note, and seconds it takes to arrive */
  float pitchEnv, pitchDecay;
  /** semitones, hz, and seconds before it starts */
  float vibratoDepth, vibratoRate, vibratoDelay;
  /** seconds to slide between tied notes */
  float glide;
  /** seconds per arpeggio step */
  float arpRate;
  /** gain into a soft clipper, 0 for clean */
  float drive;
  float gain, pan, delaySend, reverbSend;
} SynthInstrument;

enum {
  /** slides from the channel's last note instead of starting a new one */
  EVENT_GLIDE = 1,
};

typedef struct {
  uint32_t tick;
  /** in ticks; 0 holds until the channel's next note */
  uint16_t length;
  uint8_t channel;
  uint8_t instrument;
  /** midi note number */
  uint8_t note;
  /** 1..127 */
  uint8_t velocity;
  /** an index into the song's arpeggios, 0 for none */
  uint8_t arp;
  uint8_t flags;
} SynthEvent;

typedef struct {
  const SynthInstrument *instruments;
  const SynthEvent *events;
  const int8_t (*arps)[SYNTH_ARP_NOTES];
  uint16_t eventCount;
  /** channels whose notes stack, one bit each; the rest cut their last note */
  uint16_t polyChannels;
  float bpm;
  uint32_t lengthTicks;
  /** where it loops back to; a song that doesn't loop ends instead */
  uint32_t loopTick;
  bool loops;
  /** seconds, 0 for no echo; feedback 0..1; tone 0..1 is how much top end each repeat keeps */
  float delayTime, delayFeedback, delayTone;
  /** size and damping 0..1, and how loud it comes back */
  float reverbSize, reverbDamping, reverbReturn;
  /** how far the sidechain pulls ducked parts down, 0..1, and the seconds it takes to recover */
  float duckDepth, duckRelease;
  float gain;
} SynthSong;

void synthInit(int sampleRate);
/** starts a song from its top */
void synthPlay(const SynthSong *song);
void synthStop(void);
/** true while a song plays or its tail rings out */
bool synthActive(void);
/**
 * the song's held notes sink out of tune, each its own way, and drain away
 * over `seconds`; nothing new starts
 */
void synthCurdle(float seconds);
/** mutes channels, one bit each, for listening to parts on their own */
void synthMute(uint32_t channels);
/** renders `frames` stereo frames, overwriting left and right */
void synthRender(float *left, float *right, int frames);
