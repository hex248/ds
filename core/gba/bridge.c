// thin c api over mgba for the web worker (see src/emu/gba-worker.ts).
// runs game boy advance, game boy and game boy color games, everything in memory:
// the rom, the battery save and save states. based on mgba's libretro frontend.

#include <emscripten.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include <mgba-util/vfs.h>
#include <mgba/core/blip_buf.h>
#include <mgba/core/config.h>
#include <mgba/core/core.h>
#include <mgba/core/serialize.h>

#define VIDEO_WIDTH_MAX 256
#define VIDEO_HEIGHT_MAX 224
// stereo frames kept between reads; a frame makes about 800 at 48 khz
#define AUDIO_CAPACITY 4096

// errors reported to the worker
#define ERROR_NOT_A_GAME -2001
#define ERROR_LOAD_FAILED -2002

static struct mCore *core = NULL;
static int sampleRate = 48000;

static uint8_t *romBuffer = NULL;
static size_t romLength = 0;
static uint8_t *saveIn = NULL;
static size_t saveInLength = 0;

static color_t videoBuffer[VIDEO_WIDTH_MAX * VIDEO_HEIGHT_MAX];
// the picture packed tight, width x height, as rgba
static uint32_t frame[VIDEO_WIDTH_MAX * VIDEO_HEIGHT_MAX];
static unsigned width = 0;
static unsigned height = 0;

static int16_t audioBuffer[AUDIO_CAPACITY * 2];

// the battery save as last posted, to spot writes
static uint8_t *saveSeen = NULL;
static size_t saveSeenLength = 0;
static uint8_t *saveOut = NULL;
static size_t saveOutLength = 0;

static uint8_t *stateBuffer = NULL;
static size_t stateLength = 0;

static uint8_t *grow(uint8_t *buffer, size_t length) {
  return realloc(buffer, length ? length : 1);
}

EMSCRIPTEN_KEEPALIVE int gba_init(int rate) {
  sampleRate = rate;
  return 0;
}

EMSCRIPTEN_KEEPALIVE uint8_t *gba_rom_buffer(int length) {
  romBuffer = grow(romBuffer, length);
  romLength = length;
  return romBuffer;
}

EMSCRIPTEN_KEEPALIVE uint8_t *gba_save_buffer(int length) {
  saveIn = grow(saveIn, length);
  saveInLength = length;
  return saveIn;
}

EMSCRIPTEN_KEEPALIVE int gba_load_rom(void) {
  // the core reads the rom from this file as it runs, so it's kept for good
  struct VFile *rom = VFileFromMemory(romBuffer, romLength);
  core = mCoreFindVF(rom);
  if (!core) {
    rom->close(rom);
    return ERROR_NOT_A_GAME;
  }
  mCoreInitConfig(core, NULL);
  core->init(core);
  // full volume (the core's master volume is 0 until a config says otherwise), and the
  // core's own bios, so no bios file is needed
  struct mCoreOptions opts = {.useBios = false, .volume = 0x100};
  mCoreConfigLoadDefaults(&core->config, &opts);
  // no super game boy border: game boy games keep their own 160 x 144 picture
  mCoreConfigSetDefaultIntValue(&core->config, "sgb.borders", 0);
  mCoreLoadConfig(core);

  core->setVideoBuffer(core, videoBuffer, VIDEO_WIDTH_MAX);
  core->setAudioBufferSize(core, AUDIO_CAPACITY);
  blip_set_rates(core->getAudioChannel(core, 0), core->frequency(core), sampleRate);
  blip_set_rates(core->getAudioChannel(core, 1), core->frequency(core), sampleRate);

  if (!core->loadROM(core, rom)) return ERROR_LOAD_FAILED;
  // the save lives in a growable file in memory, starting from the stored one if any
  struct VFile *save = VFileMemChunk(saveInLength ? saveIn : NULL, saveInLength);
  core->loadSave(core, save);
  core->reset(core);

  core->desiredVideoDimensions(core, &width, &height);
  saveSeenLength = core->savedataClone(core, (void **)&saveSeen);
  return 0;
}

EMSCRIPTEN_KEEPALIVE int gba_width(void) { return width; }
EMSCRIPTEN_KEEPALIVE int gba_height(void) { return height; }

EMSCRIPTEN_KEEPALIVE void gba_reset(void) {
  if (core) core->reset(core);
}

// the site's key mask is the ds one (src/input/bindings.ts); mgba's is the gba's own
EMSCRIPTEN_KEEPALIVE void gba_run_frame(uint32_t keys) {
  if (!core) return;
  static const int map[][2] = {
      {7, 0},  // a
      {6, 1},  // b
      {4, 2},  // select
      {5, 3},  // start
      {0, 4},  // right
      {1, 5},  // left
      {3, 6},  // up
      {2, 7},  // down
      {11, 8}, // r
      {10, 9}, // l
  };
  uint32_t gba = 0;
  for (size_t i = 0; i < sizeof(map) / sizeof(map[0]); i++) {
    if (keys & (1u << map[i][0])) gba |= 1u << map[i][1];
  }
  core->setKeys(core, gba);
  core->runFrame(core);
}

EMSCRIPTEN_KEEPALIVE uint32_t *gba_frame_buffer(void) {
  for (unsigned y = 0; y < height; y++) {
    const color_t *row = videoBuffer + y * VIDEO_WIDTH_MAX;
    uint32_t *out = frame + y * width;
    // xbgr in memory reads as r, g, b, x: set the x to opaque
    for (unsigned x = 0; x < width; x++) out[x] = row[x] | 0xFF000000u;
  }
  return frame;
}

EMSCRIPTEN_KEEPALIVE int gba_audio_fill(int wanted) {
  if (!core) return 0;
  blip_t *left = core->getAudioChannel(core, 0);
  blip_t *right = core->getAudioChannel(core, 1);
  int count = blip_samples_avail(left);
  if (count > wanted) count = wanted;
  if (count > AUDIO_CAPACITY) count = AUDIO_CAPACITY;
  if (count <= 0) return 0;
  blip_read_samples(left, audioBuffer, count, 1);
  blip_read_samples(right, audioBuffer + 1, count, 1);
  return count;
}

EMSCRIPTEN_KEEPALIVE int16_t *gba_audio_buffer(void) { return audioBuffer; }

// 1 when the battery save differs from the last one posted (and takes a copy to post)
EMSCRIPTEN_KEEPALIVE int gba_save_changed(void) {
  if (!core) return 0;
  void *now = NULL;
  size_t length = core->savedataClone(core, &now);
  int changed = length != saveSeenLength || (length && memcmp(now, saveSeen, length) != 0);
  if (changed) {
    free(saveSeen);
    saveSeen = now;
    saveSeenLength = length;
  } else {
    free(now);
  }
  return changed;
}

EMSCRIPTEN_KEEPALIVE uint8_t *gba_save_pointer(void) {
  free(saveOut);
  saveOutLength = saveSeenLength;
  saveOut = grow(NULL, saveOutLength);
  if (saveOutLength) memcpy(saveOut, saveSeen, saveOutLength);
  return saveOut;
}

EMSCRIPTEN_KEEPALIVE int gba_save_size(void) { return saveOutLength; }

EMSCRIPTEN_KEEPALIVE int gba_state_save(void) {
  if (!core) return 0;
  struct VFile *vf = VFileMemChunk(NULL, 0);
  if (!mCoreSaveStateNamed(core, vf, SAVESTATE_SAVEDATA | SAVESTATE_RTC)) {
    vf->close(vf);
    return 0;
  }
  stateLength = vf->size(vf);
  stateBuffer = grow(stateBuffer, stateLength);
  vf->seek(vf, 0, SEEK_SET);
  vf->read(vf, stateBuffer, stateLength);
  vf->close(vf);
  return stateLength;
}

EMSCRIPTEN_KEEPALIVE uint8_t *gba_state_pointer(void) { return stateBuffer; }

EMSCRIPTEN_KEEPALIVE uint8_t *gba_state_buffer(int length) {
  stateBuffer = grow(stateBuffer, length);
  stateLength = length;
  return stateBuffer;
}

EMSCRIPTEN_KEEPALIVE int gba_state_load(void) {
  if (!core) return -1;
  struct VFile *vf = VFileFromConstMemory(stateBuffer, stateLength);
  int ok = mCoreLoadStateNamed(core, vf, SAVESTATE_RTC);
  vf->close(vf);
  return ok ? 0 : -1;
}
