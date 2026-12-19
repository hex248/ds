// thin c api over desmume for the web worker (see src/emu/worker.ts).
// based on the wasm-port frontend from 44670/desmume-wasm.

#include <emscripten.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "../src/utils/colorspacehandler/colorspacehandler.h"
#include "MMU.h"
#include "NDSSystem.h"
#include "SPU.h"
#include "emufile.h"
#include "mic.h"
#include "rasterize.h"
#include "saves.h"
#include "utils/decrypt/header.h"

// symbols the patched desmume core expects the frontend to define
int emuLastError = 0;
EMUFILE_MEMORY *savFile = new EMUFILE_MEMORY();
u8 *romBuffer = NULL;
int romLen = 0;
int DESMUME_SAMPLE_RATE = 48000;
volatile bool execute = true;
extern double samples_per_hline;

static int romBufferCap = 0;

// ---------------------------------------------------------------------------
// audio: desmume pushes samples through this sound interface on demand.

#define AUDIO_CAPACITY 4096
static s16 audioBuffer[AUDIO_CAPACITY * 2];
static int samplesRead = 0;
static int samplesDesired = 0;

static void sndUpdateAudio(s16 *buffer, u32 count) {
  if (count > AUDIO_CAPACITY) count = AUDIO_CAPACITY;
  samplesRead = count;
  memcpy(audioBuffer, buffer, sizeof(s16) * count * 2);
}
static u32 sndGetAudioSpace() { return samplesDesired; }
static int sndInit(int) { return 0; }
static void sndNoop() {}
static void sndSetVolume(int) {}
static void sndFetchSamples(s16 *buffer, size_t count, ESynchMode mode,
                            ISynchronizingAudioBuffer *synchronizer) {
  if (mode == ESynchMode_Synchronous) synchronizer->enqueue_samples(buffer, count);
}

SoundInterface_struct SndWasm = {1,          "wasm",       sndInit,      sndNoop,
                                 sndUpdateAudio, sndGetAudioSpace, sndNoop, sndNoop,
                                 sndSetVolume, sndNoop,      sndFetchSamples, NULL};

SoundInterface_struct *SNDCoreList[] = {&SNDDummy, &SndWasm, NULL};
GPU3DInterface *core3DList[] = {&gpu3DNull, &gpu3DRasterize, NULL};

// ---------------------------------------------------------------------------
// microphone: a looped recording of a blow, played while the mic button is held.

#include "fakemic.h"
static size_t fakeMicPos = 0;
static int fakeMicEnabled = 0;

BOOL Mic_Init(void) { return TRUE; }
void Mic_Reset(void) { fakeMicPos = 0; }
void Mic_DeInit(void) {}
void Mic_DoNoise(BOOL) {}
u8 Mic_ReadSample(void) {
  if (!fakeMicEnabled) return 64;
  u8 sample = fakeMic[fakeMicPos] >> 1;
  fakeMicPos = (fakeMicPos + 1) % sizeof(fakeMic);
  return sample;
}
// the mic keeps no state; skip whatever chunk an older state holds
void mic_savestate(EMUFILE &) {}
bool mic_loadstate(EMUFILE &is, int size) {
  is.fseek(size, SEEK_CUR);
  return true;
}

// the port ships without the secure area key table, so encrypted dumps are
// rejected with a distinct error the ui can explain.
#define ERROR_ENCRYPTED_ROM -1001
bool DecryptSecureArea(u8 *romheader, u8 *secure) {
  int romType = DetectRomType(*(Header *)romheader, (char *)secure);
  if (romType == ROMTYPE_ENCRSECURE) {
    emuLastError = ERROR_ENCRYPTED_ROM;
    return false;
  }
  return romType != ROMTYPE_INVALID;
}

// desmume asks how many cores it can use for its worker threads; wasm has one.
unsigned cpu_features_get_core_amount(void) { return 1; }

// ---------------------------------------------------------------------------

static u32 frameBuffer[256 * 192 * 2];
static EMUFILE_MEMORY *stateFile = NULL;

extern "C" {

EMSCRIPTEN_KEEPALIVE int ds_init(int sampleRate) {
  srand(time(NULL));
  DESMUME_SAMPLE_RATE = sampleRate;
  samples_per_hline = (DESMUME_SAMPLE_RATE / 59.8261f) / 263.0f;
  NDS_Init();
  SPU_ChangeSoundCore(1, 16384);
  GPU->Change3DRendererByID(RENDERID_SOFTRASTERIZER);
  return 0;
}

EMSCRIPTEN_KEEPALIVE u8 *ds_rom_buffer(int length) {
  if (length > romBufferCap) {
    romBuffer = (u8 *)realloc(romBuffer, length);
    romBufferCap = length;
  }
  romLen = length;
  return romBuffer;
}

// call before ds_load_rom to restore battery save data
EMSCRIPTEN_KEEPALIVE u8 *ds_save_buffer(int length) {
  savFile->truncate(length);
  savFile->fseek(0, SEEK_SET);
  return savFile->buf();
}

EMSCRIPTEN_KEEPALIVE int ds_load_rom() {
  emuLastError = -2;
  if (NDS_LoadROM("rom.nds") < 0) return emuLastError;
  SPU_SetSynchMode(ESynchMode_Synchronous, ESynchMethod_N);
  SPU_SetVolume(100);
  return 0;
}

EMSCRIPTEN_KEEPALIVE void ds_reset() { NDS_Reset(); }

// keys bitmask, in NDS_setPad order:
// 0 right, 1 left, 2 down, 3 up, 4 select, 5 start, 6 b, 7 a, 8 y, 9 x,
// 10 l, 11 r, 12 debug, 13 lid, 14 mic
EMSCRIPTEN_KEEPALIVE void ds_run_frame(u32 keys, int touched, int touchX, int touchY) {
  if (touched) {
    NDS_setTouchPos(touchX, touchY);
  } else {
    NDS_releaseTouch();
  }
  NDS_setPad(keys & (1 << 0), keys & (1 << 1), keys & (1 << 2), keys & (1 << 3),
             keys & (1 << 4), keys & (1 << 5), keys & (1 << 6), keys & (1 << 7),
             keys & (1 << 8), keys & (1 << 9), keys & (1 << 10), keys & (1 << 11),
             keys & (1 << 12), keys & (1 << 13));
  fakeMicEnabled = (keys & (1 << 14)) ? 1 : 0;

  NDS_beginProcessingInput();
  NDS_endProcessingInput();
  NDS_exec<false>();

  // both screens, top first, as rgba8
  ColorspaceConvertBuffer555To8888Opaque<false, false>(
      (const u16 *)GPU->GetDisplayInfo().masterNativeBuffer, frameBuffer, 256 * 192 * 2);
}

EMSCRIPTEN_KEEPALIVE u32 *ds_frame_buffer() { return frameBuffer; }

// drains up to `wanted` stereo frames into the audio buffer; returns the count
EMSCRIPTEN_KEEPALIVE int ds_audio_fill(int wanted) {
  samplesDesired = wanted > AUDIO_CAPACITY ? AUDIO_CAPACITY : wanted;
  samplesRead = 0;
  SPU_Emulate_user();
  return samplesRead;
}

EMSCRIPTEN_KEEPALIVE s16 *ds_audio_buffer() { return audioBuffer; }

EMSCRIPTEN_KEEPALIVE int ds_save_size() { return savFile->size(); }
EMSCRIPTEN_KEEPALIVE u8 *ds_save_pointer() { return savFile->buf(); }

EMSCRIPTEN_KEEPALIVE int ds_save_changed() {
  int changed = savFile->changed ? 1 : 0;
  savFile->changed = false;
  return changed;
}

// serialises the whole machine; read it back with ds_state_pointer
EMSCRIPTEN_KEEPALIVE int ds_state_save() {
  delete stateFile;
  stateFile = new EMUFILE_MEMORY();
  if (!savestate_save(*stateFile, 0)) return -1;
  return stateFile->size();
}

EMSCRIPTEN_KEEPALIVE u8 *ds_state_pointer() { return stateFile ? stateFile->buf() : NULL; }

EMSCRIPTEN_KEEPALIVE u8 *ds_state_buffer(int length) {
  delete stateFile;
  stateFile = new EMUFILE_MEMORY(length);
  return stateFile->buf();
}

EMSCRIPTEN_KEEPALIVE int ds_state_load() {
  if (!stateFile) return -1;
  stateFile->fseek(0, SEEK_SET);
  return savestate_load(*stateFile) ? 0 : -1;
}

}  // extern "C"
