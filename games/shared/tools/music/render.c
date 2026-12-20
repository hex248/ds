// renders a song with the games' synth into a 16-bit stereo wav, for
// listening and measuring on the host. built and run by tools/music/listen.ts.
//
//   render <track> <seconds> <rate> <muted channel bits> <curdle at, or -1> <out.wav>
#include <stdio.h>
#include <stdlib.h>

#include "music.h"
#include "synth.h"

#define BLOCK 512

static void put16(FILE *f, int v) {
  fputc(v & 0xff, f);
  fputc((v >> 8) & 0xff, f);
}

static void put32(FILE *f, uint32_t v) {
  put16(f, (int)(v & 0xffff));
  put16(f, (int)(v >> 16));
}

static int16_t pcm(float v) {
  if (v > 1.0f) v = 1.0f;
  if (v < -1.0f) v = -1.0f;
  return (int16_t)(v * 32767.0f);
}

int main(int argc, char **argv) {
  if (argc != 7) {
    fprintf(stderr, "usage: render <track> <seconds> <rate> <muted> <curdle at> <out.wav>\n");
    return 2;
  }
  int track = atoi(argv[1]);
  float seconds = (float)atof(argv[2]);
  int rate = atoi(argv[3]);
  uint32_t muted = (uint32_t)strtoul(argv[4], NULL, 10);
  float curdleAt = (float)atof(argv[5]);
  if (track < 0 || track >= MUSIC_COUNT) {
    fprintf(stderr, "no track %d\n", track);
    return 2;
  }
  FILE *out = fopen(argv[6], "wb");
  if (!out) {
    perror(argv[6]);
    return 1;
  }
  uint32_t frames = (uint32_t)(seconds * (float)rate);
  fwrite("RIFF", 1, 4, out);
  put32(out, 36 + frames * 4);
  fwrite("WAVEfmt ", 1, 8, out);
  put32(out, 16);
  put16(out, 1);
  put16(out, 2);
  put32(out, (uint32_t)rate);
  put32(out, (uint32_t)rate * 4);
  put16(out, 4);
  put16(out, 16);
  fwrite("data", 1, 4, out);
  put32(out, frames * 4);

  synthInit(rate);
  synthMute(muted);
  synthPlay(&songs[track]);
  uint32_t curdleFrame = curdleAt >= 0.0f ? (uint32_t)(curdleAt * (float)rate) : UINT32_MAX;
  float left[BLOCK], right[BLOCK];
  for (uint32_t done = 0; done < frames;) {
    int n = frames - done < BLOCK ? (int)(frames - done) : BLOCK;
    if (curdleFrame >= done && curdleFrame < done + (uint32_t)n) {
      // render up to the moment, then curdle
      int before = (int)(curdleFrame - done);
      if (before > 0) n = before;
      else synthCurdle(2.4f);
    }
    synthRender(left, right, n);
    for (int i = 0; i < n; i++) {
      put16(out, pcm(left[i]));
      put16(out, pcm(right[i]));
    }
    done += (uint32_t)n;
  }
  fclose(out);
  return 0;
}
