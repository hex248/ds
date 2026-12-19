// the touch screen: stats while playing, upgrade cards on level up, and the
// title and game over pages. drawn in software into a 16-bit bitmap.
#include "hud.h"

#include <nds.h>
#include <string.h>

#include "assets.h"
#include "game.h"

#define W 256
#define H 192

static u16 backdrop[W * H];
static u16 frame[W * H];
static u16 *vram;
static uint32_t lastKey = 0xffffffff;
static uint32_t lastDraw;

static inline u16 colour(int index) {
  return game_palette[index] | BIT(15);
}

// --- primitives -------------------------------------------------------------------

static void fill(int x, int y, int w, int h, int index) {
  u16 c = colour(index);
  for (int yy = y < 0 ? 0 : y; yy < y + h && yy < H; yy++)
    for (int xx = x < 0 ? 0 : x; xx < x + w && xx < W; xx++) frame[yy * W + xx] = c;
}

/** a rounded panel with an outline and a drop shadow */
static void panel(int x, int y, int w, int h, int fillIndex) {
  // shadow, outline, then body; corners are cut by a pixel for a soft look
  fill(x + 3, y + 3, w, h, COL_UI_SOFT);
  fill(x + 1, y, w - 2, h, COL_OUTLINE);
  fill(x, y + 1, w, h - 2, COL_OUTLINE);
  fill(x + 2, y + 1, w - 4, h - 2, fillIndex);
  fill(x + 1, y + 2, w - 2, h - 4, fillIndex);
}

static void glyph(int x, int y, char ch, int scale, int index) {
  if (ch < 32 || ch > 127) return;
  const uint8_t *rows = &font5x7[(ch - 32) * 7];
  u16 c = colour(index);
  for (int gy = 0; gy < 7; gy++)
    for (int gx = 0; gx < 5; gx++) {
      if (!(rows[gy] & (1 << (4 - gx)))) continue;
      for (int sy = 0; sy < scale; sy++)
        for (int sx = 0; sx < scale; sx++) {
          int px = x + gx * scale + sx;
          int py = y + gy * scale + sy;
          if (px >= 0 && px < W && py >= 0 && py < H) frame[py * W + px] = c;
        }
    }
}

static int textWidth(const char *s, int scale) {
  int n = (int)strlen(s);
  return n ? n * 6 * scale - scale : 0;
}

/** text with an optional outline (0 = none) */
static void text(int x, int y, const char *s, int scale, int index, int outline) {
  if (outline) {
    for (int oy = -1; oy <= 1; oy++)
      for (int ox = -1; ox <= 1; ox++)
        if (ox || oy)
          for (int i = 0; s[i]; i++) glyph(x + i * 6 * scale + ox, y + oy, s[i], scale, outline);
  }
  for (int i = 0; s[i]; i++) glyph(x + i * 6 * scale, y, s[i], scale, index);
}

static void textCentred(int cx, int y, const char *s, int scale, int index, int outline) {
  text(cx - textWidth(s, scale) / 2, y, s, scale, index, outline);
}

static void image(const Image8 *img, int x, int y, int scale) {
  for (int iy = 0; iy < img->height; iy++)
    for (int ix = 0; ix < img->width; ix++) {
      uint8_t p = img->pixels[iy * img->width + ix];
      if (p) fill(x + ix * scale, y + iy * scale, scale, scale, p);
    }
}

static void bar(int x, int y, int w, int h, int value, int max, int fillIndex, int lightIndex) {
  fill(x, y, w, h, COL_OUTLINE);
  fill(x + 1, y + 1, w - 2, h - 2, COL_UI_PALE);
  int inner = max > 0 ? (w - 2) * value / max : 0;
  if (inner > w - 2) inner = w - 2;
  if (inner <= 0) return;
  fill(x + 1, y + 1, inner, h - 2, fillIndex);
  fill(x + 1, y + 1, inner, 2, lightIndex);
}

static char *formatInt(char *out, uint32_t v) {
  char tmp[12];
  int n = 0;
  do {
    tmp[n++] = '0' + v % 10;
    v /= 10;
  } while (v);
  while (n) *out++ = tmp[--n];
  *out = 0;
  return out;
}

static void formatTime(char *out, uint32_t s) {
  uint32_t m = s / 60;
  s %= 60;
  out[0] = '0' + (m / 10) % 10;
  out[1] = '0' + m % 10;
  out[2] = ':';
  out[3] = '0' + s / 10;
  out[4] = '0' + s % 10;
  out[5] = 0;
}

// --- upgrades ---------------------------------------------------------------------

typedef struct {
  const Image8 *icon;
  const char *name[2];
  const char *about[2];
  int colour;
} UpgradeInfo;

static const UpgradeInfo upgradeInfo[UP_COUNT] = {
  [UP_DAMAGE] = { &img_icon_damage, { "SHARPER", "CANDY" }, { "+40% SWIRL", "DAMAGE" }, COL_PINK },
  [UP_SPEED] = { &img_icon_speed, { "SUGAR", "RUSH" }, { "SWIRL MORE", "OFTEN" }, COL_LEMON },
  [UP_SIZE] = { &img_icon_size, { "BIG", "SWIRL" }, { "+20% SWIRL", "SIZE" }, COL_GRAPE },
  [UP_TWIN] = { &img_icon_twin, { "TWIN", "SWIRL" }, { "ONE MORE", "SWIRL" }, COL_CYAN },
  [UP_FEET] = { &img_icon_feet, { "QUICK", "FEET" }, { "+12% MOVE", "SPEED" }, COL_BLUE },
  [UP_HEART] = { &img_icon_heart, { "EXTRA", "SWEET" }, { "+20 MAX HP", "HEAL 30" }, COL_CHERRY },
  [UP_MAGNET] = { &img_icon_magnet, { "SUGAR", "MAGNET" }, { "PULL GEMS", "FROM AFAR" }, COL_MINT },
  [UP_ARMOR] = { &img_icon_armor, { "HARD", "CANDY" }, { "-1 DAMAGE", "TAKEN" }, COL_BLUE_LIGHT },
  [UP_COCOA] = { &img_icon_cocoa, { "HOT", "COCOA" }, { "HEAL SLOWLY", "OVER TIME" }, COL_CHOC_LIGHT },
  [UP_ORBIT] = { &img_icon_orbit, { "LOLLY", "ORBIT" }, { "A LOLLIPOP", "CIRCLES YOU" }, COL_PINK_LIGHT },
  [UP_POPROCKS] = { &img_icon_poprocks, { "POP", "ROCKS" }, { "POPS MAY", "BURST" }, COL_GRAPE_LIGHT },
  [UP_SUGAR] = { &img_icon_sugar, { "SUGAR", "HIGH" }, { "+25% XP", "FROM GEMS" }, COL_LEMON_LIGHT },
};

#define CARD_W 78
#define CARD_H 116
#define CARD_Y 50

static int cardX(int i) {
  return 7 + i * (CARD_W + 6);
}

int hudCardAt(int x, int y) {
  if (y < CARD_Y - 6 || y > CARD_Y + CARD_H) return -1;
  for (int i = 0; i < 3; i++)
    if (x >= cardX(i) && x < cardX(i) + CARD_W) return i;
  return -1;
}

// --- pages ------------------------------------------------------------------------

static void header(void) {
  fill(0, 0, W, 20, COL_UI_DARK);
  fill(0, 20, W, 2, COL_PINK);
  text(8, 7, "SWEET", 1, COL_PINK_LIGHT, 0);
  text(8 + textWidth("SWEET ", 1), 7, "SLASHER", 1, COL_CYAN_LIGHT, 0);
}

static void drawPlay(void) {
  char buf[24];
  header();
  formatInt(buf, game.level);
  int lvX = W - 8 - textWidth("LV", 1) - 4 - textWidth("99", 1);
  text(lvX, 7, "LV", 1, COL_LEMON_LIGHT, 0);
  text(W - 8 - textWidth(buf, 1), 7, buf, 1, COL_WHITE, 0);
  formatTime(buf, game.best);
  int bestX = lvX - 16 - textWidth("BEST 00:00", 1);
  text(bestX, 7, "BEST", 1, COL_UI_SOFT, 0);
  text(bestX + textWidth("BEST ", 1), 7, buf, 1, COL_WHITE, 0);

  // hp and xp
  panel(8, 30, 240, 50, COL_UI_LIGHT);
  image(&img_icon_heart, 16, 36, 1);
  bar(38, 38, 160, 12, game.hero.hp, game.hero.maxHp, COL_PINK, COL_PINK_LIGHT);
  formatInt(buf, game.hero.hp > 0 ? game.hero.hp : 0);
  text(206, 40, buf, 1, COL_UI_DARK, 0);
  image(&img_gem_0, 20, 60, 1);
  bar(38, 58, 160, 12, game.xp, game.xpNext, COL_CYAN, COL_CYAN_LIGHT);
  formatInt(buf, game.xp);
  char *p = buf + strlen(buf);
  *p++ = '/';
  formatInt(p, game.xpNext);
  text(206, 60, buf, 1, COL_UI_DARK, 0);

  // time and kills
  panel(8, 88, 116, 56, COL_PINK_PALE);
  textCentred(66, 96, "TIME", 1, COL_UI_SOFT, 0);
  formatTime(buf, seconds());
  textCentred(66, 112, buf, 3, COL_PINK, COL_OUTLINE);
  panel(132, 88, 116, 56, COL_CYAN_LIGHT);
  textCentred(190, 96, "POPPED", 1, COL_UI_SOFT, 0);
  formatInt(buf, game.kills);
  textCentred(190, 112, buf, 3, COL_CYAN, COL_OUTLINE);

  // upgrades taken, each with its level in the corner; all twelve fit
  panel(8, 152, 240, 32, COL_WHITE);
  int x = 14;
  for (int i = 0; i < UP_COUNT; i++) {
    if (!game.upgrades[i]) continue;
    image(upgradeInfo[i].icon, x, 158, 1);
    formatInt(buf, game.upgrades[i]);
    text(x + 16 - textWidth(buf, 1), 170, buf, 1, COL_UI_DARK, COL_WHITE);
    x += 19;
  }
  if (x == 14) text(16, 165, "SWIRL LV 1", 1, COL_UI_SOFT, 0);
}

static void drawLevelUp(void) {
  header();
  textCentred(W / 2, 28, "LEVEL UP!", 2, COL_LEMON, COL_OUTLINE);
  for (int i = 0; i < 3; i++) {
    const UpgradeInfo *info = &upgradeInfo[game.choices[i]];
    bool selected = i == game.choice;
    int x = cardX(i);
    int y = CARD_Y + (selected ? -4 : 0);
    if (selected) {
      fill(x - 2, y - 2, CARD_W + 4, CARD_H + 4, COL_LEMON);
    }
    panel(x, y, CARD_W, CARD_H, selected ? COL_WHITE : COL_UI_LIGHT);
    fill(x + 2, y + 2, CARD_W - 4, 40, info->colour);
    image(info->icon, x + CARD_W / 2 - 16, y + 6, 2);
    textCentred(x + CARD_W / 2, y + 48, info->name[0], 1, COL_UI_DARK, 0);
    textCentred(x + CARD_W / 2, y + 58, info->name[1], 1, COL_UI_DARK, 0);
    textCentred(x + CARD_W / 2, y + 76, info->about[0], 1, COL_UI_SOFT, 0);
    textCentred(x + CARD_W / 2, y + 86, info->about[1], 1, COL_UI_SOFT, 0);
    // pips for the level this card would reach
    int level = game.upgrades[game.choices[i]];
    int max = upgradeMax(game.choices[i]);
    if (max < 10) {
      int pipsX = x + CARD_W / 2 - (max * 6 - 2) / 2;
      for (int l = 0; l < max; l++) fill(pipsX + l * 6, y + 102, 4, 4, l < level ? info->colour : l == level ? COL_LEMON : COL_UI_PALE);
    }
  }
  textCentred(W / 2, 178, "TAP A CARD, OR D-PAD AND A", 1, COL_UI_DARK, 0);
}

static void drawTitle(bool blink) {
  header();
  panel(16, 32, 224, 60, COL_WHITE);
  textCentred(W / 2, 44, "TAP TO PLAY", 2, blink ? COL_PINK : COL_CYAN, COL_OUTLINE);
  char buf[8];
  formatTime(buf, game.best);
  text(W / 2 - textWidth("BEST 00:00", 1) / 2, 72, "BEST", 1, COL_UI_SOFT, 0);
  text(W / 2 + textWidth("BEST 00:00", 1) / 2 - textWidth(buf, 1), 72, buf, 1, COL_UI_DARK, 0);

  panel(16, 104, 224, 76, COL_PINK_PALE);
  image(&img_hero_0, 26, 116, 2);
  text(68, 114, "D-PAD     MOVE", 1, COL_UI_DARK, 0);
  text(68, 128, "START     PAUSE", 1, COL_UI_DARK, 0);
  text(68, 146, "YOUR SWIRL IS", 1, COL_UI_SOFT, 0);
  text(68, 156, "AUTOMATIC. GRAB", 1, COL_UI_SOFT, 0);
  text(68, 166, "GEMS TO LEVEL UP!", 1, COL_UI_SOFT, 0);
}

static void drawGameOver(bool blink) {
  char buf[16];
  header();
  panel(16, 32, 224, 92, COL_WHITE);
  textCentred(W / 2, 42, "YOU SURVIVED", 1, COL_UI_SOFT, 0);
  formatTime(buf, seconds());
  textCentred(W / 2, 56, buf, 4, COL_PINK, COL_OUTLINE);
  char line[32] = "POPPED ";
  formatInt(line + strlen(line), game.kills);
  strcat(line, "   LEVEL ");
  formatInt(line + strlen(line), game.level);
  textCentred(W / 2, 92, line, 1, COL_UI_DARK, 0);
  if (game.newBest) textCentred(W / 2, 106, "NEW BEST!", 1, blink ? COL_LEMON : COL_PINK, COL_OUTLINE);
  else {
    char best[24] = "BEST ";
    formatTime(best + 5, game.best);
    textCentred(W / 2, 106, best, 1, COL_UI_SOFT, 0);
  }
  if (game.stateTimer > 60) {
    panel(40, 140, 176, 34, COL_PINK_PALE);
    textCentred(W / 2, 151, "TAP TO TRY AGAIN", 1, blink ? COL_PINK : COL_UI_DARK, 0);
  }
}

static void drawPause(void) {
  drawPlay();
  panel(40, 94, 176, 40, COL_WHITE);
  textCentred(W / 2, 102, "PAUSED", 2, COL_GRAPE, COL_OUTLINE);
  textCentred(W / 2, 120, "START TO RESUME", 1, COL_UI_SOFT, 0);
}

// --- frame ------------------------------------------------------------------------

void hudInit(void) {
  vramSetBankC(VRAM_C_SUB_BG);
  videoSetModeSub(MODE_5_2D);
  int bg = bgInitSub(3, BgType_Bmp16, BgSize_B16_256x256, 0, 0);
  vram = bgGetGfxPtr(bg);
  // candy stripes behind every page
  for (int y = 0; y < H; y++)
    for (int x = 0; x < W; x++) backdrop[y * W + x] = colour(((x + y) >> 3) & 1 ? COL_PINK_PALE : COL_UI_LIGHT);
}

void hudDraw(void) {
  bool blink = (game.frames + game.stateTimer) & 32;
  uint32_t key = game.state | (blink << 4) | (game.choice << 5) | ((game.stateTimer > 60) << 8) | ((game.stateTimer > 20) << 9);
  bool changed = key != lastKey || game.hudDirty;
  // stats can change every frame while playing; a few redraws a second is plenty
  if (!changed || (game.state == STATE_PLAY && key == lastKey && game.frames - lastDraw < 4)) return;
  lastKey = key;
  lastDraw = game.frames;
  game.hudDirty = false;

  memcpy(frame, backdrop, sizeof(frame));
  switch (game.state) {
    case STATE_TITLE: drawTitle(blink); break;
    case STATE_PLAY: drawPlay(); break;
    case STATE_PAUSE: drawPause(); break;
    case STATE_LEVELUP: drawLevelUp(); break;
    case STATE_GAMEOVER: drawGameOver(blink); break;
  }
  DC_FlushRange(frame, sizeof(frame));
  dmaCopy(frame, vram, sizeof(frame));
}
