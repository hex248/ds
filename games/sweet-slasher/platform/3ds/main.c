// sweet slasher on the 3ds: runs the portable core with libctru. the core
// draws both screens into one buffer; this copies them into the framebuffers,
// feeds it the buttons and touch screen, plays its sound through the dsp and
// keeps the best time on the sd card.
#include <3ds.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>

#include "core.h"

#define SAVE_DIR "sdmc:/3ds/sweet-slasher"
#define SAVE_PATH SAVE_DIR "/best.sav"

#define SAMPLE_RATE 32000
/** stereo frames per dsp buffer; a few of them in flight keeps the sound gapless */
#define WAVE_FRAMES 512
#define WAVE_BUFFERS 3

static ndspWaveBuf waves[WAVE_BUFFERS];
static int16_t *waveData;
static bool audioOn;

static void loadSave(void) {
  FILE *file = fopen(SAVE_PATH, "rb");
  if (!file) return;
  fread(ss_save_buffer(), 1, SS_SAVE_SIZE, file);
  fclose(file);
}

static void writeSave(void) {
  mkdir("sdmc:/3ds", 0777);
  mkdir(SAVE_DIR, 0777);
  FILE *file = fopen(SAVE_PATH, "wb");
  if (!file) return;
  fwrite(ss_save_buffer(), 1, SS_SAVE_SIZE, file);
  fclose(file);
}

static void audioInit(void) {
  // the dsp needs its firmware dumped to the sd card; without it the game just plays silent
  if (R_FAILED(ndspInit())) return;
  audioOn = true;
  ndspSetOutputMode(NDSP_OUTPUT_STEREO);
  ndspChnSetInterp(0, NDSP_INTERP_LINEAR);
  ndspChnSetRate(0, SAMPLE_RATE);
  ndspChnSetFormat(0, NDSP_FORMAT_STEREO_PCM16);
  waveData = linearAlloc(WAVE_FRAMES * WAVE_BUFFERS * 2 * sizeof(int16_t));
  memset(waves, 0, sizeof(waves));
  for (int i = 0; i < WAVE_BUFFERS; i++) {
    waves[i].data_vaddr = waveData + i * WAVE_FRAMES * 2;
    waves[i].nsamples = WAVE_FRAMES;
    waves[i].status = NDSP_WBUF_DONE;
  }
}

/** tops up every dsp buffer that has finished playing */
static void audioPump(void) {
  if (!audioOn) return;
  for (int i = 0; i < WAVE_BUFFERS; i++) {
    if (waves[i].status != NDSP_WBUF_DONE) continue;
    int frames = ss_audio(WAVE_FRAMES);
    int16_t *out = (int16_t *)waves[i].data_vaddr;
    memcpy(out, ss_audio_buffer(), frames * 2 * sizeof(int16_t));
    DSP_FlushDataCache(out, WAVE_FRAMES * 2 * sizeof(int16_t));
    ndspChnWaveBufAdd(0, &waves[i]);
  }
}

static void audioExit(void) {
  if (!audioOn) return;
  ndspChnWaveBufClear(0);
  ndspExit();
  linearFree(waveData);
}

/** the 3ds buttons (and circle pad) as the core's key bits */
static uint32_t coreKeys(u32 held) {
  static const struct {
    u32 from;
    uint32_t to;
  } map[] = {
    { KEY_DRIGHT | KEY_CPAD_RIGHT, SS_KEY_RIGHT },
    { KEY_DLEFT | KEY_CPAD_LEFT, SS_KEY_LEFT },
    { KEY_DDOWN | KEY_CPAD_DOWN, SS_KEY_DOWN },
    { KEY_DUP | KEY_CPAD_UP, SS_KEY_UP },
    { KEY_SELECT, SS_KEY_SELECT },
    { KEY_START, SS_KEY_START },
    { KEY_B, SS_KEY_B },
    { KEY_A, SS_KEY_A },
    { KEY_Y, SS_KEY_Y },
    { KEY_X, SS_KEY_X },
    { KEY_L, SS_KEY_L },
    { KEY_R, SS_KEY_R },
  };
  uint32_t keys = 0;
  for (size_t i = 0; i < sizeof(map) / sizeof(map[0]); i++)
    if (held & map[i].from) keys |= map[i].to;
  return keys;
}

/**
 * copies one screen from the core's buffer into a framebuffer. 3ds
 * framebuffers are stored rotated: each column of the screen, bottom to top,
 * is a run of bgr pixels.
 */
static void present(gfxScreen_t screen, const uint32_t *pixels, int width, int height) {
  u8 *fb = gfxGetFramebuffer(screen, GFX_LEFT, NULL, NULL);
  for (int x = 0; x < width; x++) {
    u8 *column = fb + x * height * 3;
    for (int y = 0; y < height; y++) {
      uint32_t p = pixels[y * SCREENS_STRIDE + x];
      u8 *out = column + (height - 1 - y) * 3;
      out[0] = (u8)(p >> 16);
      out[1] = (u8)(p >> 8);
      out[2] = (u8)p;
    }
  }
}

int main(void) {
  gfxInitDefault();
  gfxSet3D(false);
  audioInit();

  ss_init(SAMPLE_RATE);
  loadSave();
  ss_boot();

  while (aptMainLoop()) {
    hidScanInput();
    u32 held = hidKeysHeld();
    // select on the title screen goes back to the homebrew launcher
    if ((hidKeysDown() & KEY_SELECT) && ss_on_title()) break;

    touchPosition touch;
    hidTouchRead(&touch);
    int touching = (held & KEY_TOUCH) != 0;
    ss_frame(coreKeys(held), touching, touch.px, touch.py);
    if (ss_save_changed()) writeSave();
    audioPump();

    present(GFX_TOP, ss_screens, TOP_W, TOP_H);
    present(GFX_BOTTOM, ss_screens + TOP_H * SCREENS_STRIDE, BOTTOM_W, BOTTOM_H);
    gfxFlushBuffers();
    gfxSwapBuffers();
    gspWaitForVBlank();
  }

  // keep the candydex counts from a run cut short
  ss_save_sync();
  if (ss_save_changed()) writeSave();
  audioExit();
  gfxExit();
  return 0;
}
