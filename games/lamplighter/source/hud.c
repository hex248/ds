// the bottom screen, like a page of the lamplighter's notebook: the score along the top, the line,
// lives and oil under it, and the map of the grove he's seen so far.
#include "hud.h"

#include <stdio.h>

#include "draw.h"
#include "game.h"

#define B (&BOTTOM)

/** the map: 8 pixels a tile, centred low on the screen */
#define MAP_CELL 8
#define MAP_X ((BOTTOM_W - GRID_W * MAP_CELL) / 2)
#define MAP_Y 106

static void number(char *out, int size, uint32_t n) {
  snprintf(out, (size_t)size, "%lu", (unsigned long)n);
}

static void clock(char *out, int size, uint32_t seconds) {
  snprintf(out, (size_t)size, "%lu:%02lu", (unsigned long)(seconds / 60), (unsigned long)(seconds % 60));
}

static void paper(void) {
  fillRect(B, 0, 0, BOTTOM_W, BOTTOM_H, COL_INK);
  frameRect(B, 4, 4, BOTTOM_W - 8, BOTTOM_H - 8, COL_BARK);
}

/** a little lantern for each life left */
static void drawLives(int x, int y) {
  for (int i = 0; i < LIVES; i++) {
    const Image8 *img = i < game.lives ? lantern_lit[0] : lantern_unlit[0];
    drawImage(B, img, x + i * 14, y, 0, 0);
  }
}

static void drawOil(int x, int y, int w) {
  text(B, x, y, "OIL", COL_STONE, 1);
  int bx = x + 22, bw = w - 22;
  frameRect(B, bx, y - 1, bw, 9, COL_BARK);
  int fill = (int)((int64_t)(bw - 4) * game.oil / OIL_FULL);
  bool low = game.oil < OIL_FULL / 4;
  uint8_t c = low ? ((game.frame & 16) ? COL_RED : COL_GLOW) : COL_FLAME;
  fillRect(B, bx + 2, y + 1, fill, 5, c);
}

/** the dawn meter: a strip of sky, warming from the left as it fills */
static void drawDawn(int x, int y, int w) {
  text(B, x, y, "DAWN", COL_STONE, 1);
  int bx = x + 28, bw = w - 28;
  frameRect(B, bx, y - 1, bw, 9, COL_BARK);
  int fill = (int)((int64_t)(bw - 4) * game.boss.dawn / DAWN_FULL);
  static const uint8_t sky[4] = { COL_NIGHT, COL_RED, COL_GLOW, COL_FLAME };
  for (int i = 0; i < fill; i++) {
    int band = i * 4 / (bw - 4);
    fillRect(B, bx + 2 + i, y + 1, 1, 5, sky[band > 3 ? 3 : band]);
  }
}

static void drawMap(void) {
  const Maze *m = &game.maze;
  frameRect(B, MAP_X - 3, MAP_Y - 3, GRID_W * MAP_CELL + 6, GRID_H * MAP_CELL + 6, COL_BARK);
  for (int y = 0; y < GRID_H; y++)
    for (int x = 0; x < GRID_W; x++) {
      int px = MAP_X + x * MAP_CELL, py = MAP_Y + y * MAP_CELL;
      uint8_t cell = m->cell[y][x];
      if (cell == CELL_SKY) {
        ditherRect(B, px, py, MAP_CELL, MAP_CELL, COL_NIGHT, 0);
        continue;
      }
      if (cell == CELL_PATH && game.seen[y][x]) {
        // the memory thins out as it fades
        if (game.seen[y][x] > SEEN_FULL / 3) fillRect(B, px, py, MAP_CELL, MAP_CELL, COL_BARK);
        else ditherRect(B, px, py, MAP_CELL, MAP_CELL, COL_BARK, 0);
      } else if (cell == CELL_WALL) {
        // a wall shows while a path beside it is remembered
        int beside = 0;
        if (y > 0 && game.seen[y - 1][x] > beside) beside = game.seen[y - 1][x];
        if (y + 1 < GRID_H && game.seen[y + 1][x] > beside) beside = game.seen[y + 1][x];
        if (x > 0 && game.seen[y][x - 1] > beside) beside = game.seen[y][x - 1];
        if (x + 1 < GRID_W && game.seen[y][x + 1] > beside) beside = game.seen[y][x + 1];
        if (beside > SEEN_FULL / 3) fillRect(B, px + 1, py + 1, MAP_CELL - 2, MAP_CELL - 2, COL_BAMBOO);
        else if (beside) ditherRect(B, px + 1, py + 1, MAP_CELL - 2, MAP_CELL - 2, COL_BAMBOO, 0);
      }
    }
  for (int i = 0; i < game.lampCount; i++) {
    const Lamp *l = &game.lamps[i];
    int px = MAP_X + l->x * MAP_CELL, py = MAP_Y + l->y * MAP_CELL;
    fillRect(B, px + 2, py + 2, 4, 4, l->state == LAMP_LIT ? COL_FLAME : COL_RED);
    if (l->state == LAMP_LIT) frameRect(B, px + 1, py + 1, 6, 6, COL_GLOW);
  }
  if (game.bossActive) {
    for (int i = 0; i < MAX_SHED; i++) {
      const Shed *s = &game.boss.shed[i];
      if (s->active && s->age >= SHED_ARC) fillRect(B, MAP_X + s->x * MAP_CELL + 2, MAP_Y + s->y * MAP_CELL + 2, 4, 4, COL_TEAL);
    }
  } else {
    int px = MAP_X + game.shrineX * MAP_CELL, py = MAP_Y + game.shrineY * MAP_CELL;
    bool calling = game.lineLength > 0 && (game.frame & 16);
    fillRect(B, px + 1, py + 1, 6, 6, calling ? COL_PAPER : COL_TEAL);
    fillRect(B, px + 3, py, 2, 1, COL_TEAL);
  }
  // he only finds himself on the map by a lit lantern; elsewhere he has to look about him
  if (!heroInLanternLight()) return;
  for (int i = 0; i < game.lineLength; i++) {
    int x, y;
    wispPixel(i, &x, &y);
    plot(B, MAP_X + x * MAP_CELL / TILE, MAP_Y + y * MAP_CELL / TILE, COL_TEAL);
  }
  int hx, hy;
  heroPixel(&hx, &hy);
  int px = MAP_X + hx * MAP_CELL / TILE, py = MAP_Y + hy * MAP_CELL / TILE;
  fillRect(B, px - 1, py - 1, 3, 3, (game.frame & 8) ? COL_FLAME : COL_PAPER);
}

static void drawPlay(void) {
  char buf[32];
  paper();
  text(B, 14, 12, "SCORE", COL_STONE, 1);
  number(buf, sizeof(buf), game.score);
  text(B, 14, 22, buf, COL_PAPER, 3);
  text(B, 200, 12, "BEST", COL_STONE, 1);
  number(buf, sizeof(buf), game.best > game.score ? game.best : game.score);
  text(B, 200, 22, buf, COL_STONE, 2);

  drawLives(250, 46);
  text(B, 14, 56, "LINE", COL_STONE, 1);
  number(buf, sizeof(buf), game.lineLength);
  text(B, 44, 52, buf, game.lineLength ? COL_TEAL : COL_MIST, 2);
  if (game.lineLength) {
    snprintf(buf, sizeof(buf), "+%lu", (unsigned long)(10u * game.lineLength * game.lineLength));
    text(B, 76, 56, buf, COL_MIST, 1);
  }
  if (game.bossActive) {
    text(B, 132, 56, game.lineLength ? "INTO A LIT LANTERN" : "GATHER THE WISPS", COL_MIST, 1);
    drawDawn(14, 76, 172);
  } else {
    text(B, 132, 56, "HOME", COL_STONE, 1);
    snprintf(buf, sizeof(buf), "%d/%d", game.guided < WISPS_TO_BOSS ? game.guided : WISPS_TO_BOSS, WISPS_TO_BOSS);
    text(B, 162, 56, buf, COL_PAPER, 1);
    drawOil(14, 76, 172);
  }
  if (game.bossActive) drawOil(200, 76, 106);
  drawMap();
}

static void drawTitle(void) {
  char buf[40];
  paper();
  drawImage(B, lantern_lit[(game.frame / 20) % 2], BOTTOM_W / 2 - 6, 22, 0, 0);
  if ((game.frame / 30) & 1) textCentred(B, BOTTOM_W / 2, 52, "PRESS START", COL_PAPER, 2);
  textCentred(B, BOTTOM_W / 2, 84, "D-PAD TO WALK", COL_STONE, 1);
  textCentred(B, BOTTOM_W / 2, 96, "LIGHT THE LANTERNS. LEAD THE WISPS HOME.", COL_MIST, 1);
  textCentred(B, BOTTOM_W / 2, 108, "DON'T WALK INTO YOUR OWN LINE.", COL_MIST, 1);
  textCentred(B, BOTTOM_W / 2, 144, "BEST", COL_STONE, 1);
  number(buf, sizeof(buf), game.best);
  textCentred(B, BOTTOM_W / 2, 156, buf, COL_FLAME, 2);
  if (game.dawnSeen) {
    char t[16];
    clock(t, sizeof(t), game.fastestDawn);
    snprintf(buf, sizeof(buf), "FASTEST DAWN %s", t);
    textCentred(B, BOTTOM_W / 2, 186, buf, COL_GLOW, 1);
  }
  textCentred(B, BOTTOM_W / 2, 218, "START TO PAUSE", COL_BARK, 1);
}

static const char *causeText(void) {
  switch (game.cause) {
    case CAUSE_LINE: return "TANGLED IN HIS OWN LINE";
    case CAUSE_BOSS: return "THE FLAME CAUGHT HIM";
    default: return "THE DARK TOOK HIM";
  }
}

static void drawEnd(bool dawn) {
  char buf[40];
  paper();
  textCentred(B, BOTTOM_W / 2, 24, dawn ? "DAWN" : "THE LAMP GOES OUT", dawn ? COL_FLAME : COL_RED, 2);
  if (!dawn) textCentred(B, BOTTOM_W / 2, 48, causeText(), COL_MIST, 1);
  textCentred(B, BOTTOM_W / 2, 72, "SCORE", COL_STONE, 1);
  number(buf, sizeof(buf), game.score);
  textCentred(B, BOTTOM_W / 2, 84, buf, COL_PAPER, 3);
  bool record = game.score > 0 && game.score >= game.best;
  if (record && (game.frame & 16)) textCentred(B, BOTTOM_W / 2, 112, "NEW BEST", COL_FLAME, 1);
  else {
    snprintf(buf, sizeof(buf), "BEST %lu", (unsigned long)game.best);
    textCentred(B, BOTTOM_W / 2, 112, buf, COL_STONE, 1);
  }
  snprintf(buf, sizeof(buf), "WISPS GUIDED HOME  %u", game.guided);
  textCentred(B, BOTTOM_W / 2, 140, buf, COL_MIST, 1);
  snprintf(buf, sizeof(buf), "LONGEST LINE  %u", game.longestLine);
  textCentred(B, BOTTOM_W / 2, 154, buf, COL_MIST, 1);
  if (dawn) {
    char t[16];
    clock(t, sizeof(t), game.runFrames / FPS);
    snprintf(buf, sizeof(buf), "NIGHT LASTED  %s", t);
    textCentred(B, BOTTOM_W / 2, 168, buf, COL_MIST, 1);
  }
  if (game.stateTimer > 60 && ((game.frame / 30) & 1)) textCentred(B, BOTTOM_W / 2, 206, dawn ? "START" : "START TO TRY AGAIN", COL_PAPER, 1);
}

void hudDraw(void) {
  switch (game.state) {
    case STATE_TITLE: drawTitle(); break;
    case STATE_GAMEOVER: drawEnd(false); break;
    case STATE_DAWN:
      if (game.stateTimer > DAWN_SCORE) drawEnd(true);
      else drawPlay();
      break;
    default: drawPlay(); break;
  }
}

/** the boss fight's lesson, along the bottom of the top screen, until the first delivery lands */
static void bossPrompt(const Target *t) {
  const Boss *b = &game.boss;
  const char *prompt = 0;
  if (b->strikes == 0) prompt = game.lineLength ? "LEAD THEM INTO A LIT LANTERN" : "GATHER THE FALLEN WISPS";
  else if (b->strikes == 1 && b->clock - b->struckAt < 150) prompt = "THE LIGHT BRINGS DAWN SOONER";
  if (prompt) textShadowed(t, TOP_W / 2 - textWidth(prompt, 1) / 2, TOP_H - 12, prompt, COL_PAPER, 1);
}

void hudOverlay(void) {
  const Target *t = &TOP;
  switch (game.state) {
    case STATE_PLAY:
      if (game.bossActive) bossPrompt(t);
      break;
    case STATE_PAUSE:
      ditherRect(t, 0, 0, TOP_W, TOP_H, COL_INK, 0);
      textShadowed(t, TOP_W / 2 - textWidth("PAUSED", 3) / 2, TOP_H / 2 - 10, "PAUSED", COL_PAPER, 3);
      break;
    case STATE_DYING:
      if (game.stateTimer > 30) {
        const char *why = causeText();
        textShadowed(t, TOP_W / 2 - textWidth(why, 1) / 2, 12, why, COL_PAPER, 1);
      }
      break;
    case STATE_GAMEOVER:
      if (game.stateTimer > 20) {
        ditherRect(t, 0, TOP_H / 2 - 22, TOP_W, 40, COL_INK, 0);
        textShadowed(t, TOP_W / 2 - textWidth("THE NIGHT IS LONG", 2) / 2, TOP_H / 2 - 10, "THE NIGHT IS LONG", COL_PAPER, 2);
      }
      break;
    default: break;
  }
}
