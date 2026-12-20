// the touch screen: stats while playing, upgrade cards on level up, and the
// title and game over pages. drawn in software into the bottom of ss_screens,
// and only when something on it changes.
#include "hud.h"

#include <string.h>

#include "assets.h"
#include "candy_ui.h"
#include "core.h"
#include "game.h"

#define W BOTTOM_W
#define H BOTTOM_H

static uint32_t *const frame = ss_screens + TOP_H * SCREENS_STRIDE;
static const UiScreen screen = { ss_screens + TOP_H * SCREENS_STRIDE, SCREENS_STRIDE, W, H };
static uint32_t backdrop[W * H];
static uint32_t darkBackdrop[W * H];
/** the nightmare's colours for the touch screen, by palette index; 0 leaves a colour as it is */
static uint8_t darkColours[256];
static bool dark;
static uint32_t lastKey = 0xffffffff;
static uint32_t lastDraw;

static inline uint32_t colour(int index) {
  if (dark && darkColours[index]) index = darkColours[index];
  return game_palette_rgba[index];
}

// --- primitives -------------------------------------------------------------------

static void fill(int x, int y, int w, int h, int index) {
  uiFill(&screen, x, y, w, h, colour(index));
}

/** a strip of colour inside a panel, glossed along its top and shaded along its bottom */
static void band(int x, int y, int w, int h, int index) {
  uint32_t body = colour(index);
  uiFill(&screen, x, y, w, h, body);
  uiFill(&screen, x + 1, y, w - 2, 1, uiMix(body, colour(COL_WHITE), 150));
  uiFill(&screen, x, y + h - 2, w, 2, uiMix(body, colour(COL_OUTLINE), 36));
}

/** a rounded candy panel: a drop shadow, an outline, and a glossy body with a glint */
static void panel(int x, int y, int w, int h, int fillIndex) {
  uiRounded(&screen, x + 3, y + 3, w, h, 2, colour(COL_UI_SOFT));
  uiRounded(&screen, x, y, w, h, 2, colour(COL_OUTLINE));
  uiRounded(&screen, x + 1, y + 1, w - 2, h - 2, 1, colour(fillIndex));
  band(x + 2, y + 1, w - 4, h - 2, fillIndex);
  uiFill(&screen, x + 4, y + 3, 4, 1, colour(COL_WHITE));
  uiFill(&screen, x + 3, y + 4, 1, 2, colour(COL_WHITE));
}

static void glyph(int x, int y, char ch, int scale, int index) {
  if (ch < 32 || ch > 127) return;
  const uint8_t *rows = &font5x7[(ch - 32) * 7];
  uint32_t c = colour(index);
  for (int gy = 0; gy < 7; gy++)
    for (int gx = 0; gx < 5; gx++) {
      if (!(rows[gy] & (1 << (4 - gx)))) continue;
      for (int sy = 0; sy < scale; sy++)
        for (int sx = 0; sx < scale; sx++) {
          int px = x + gx * scale + sx;
          int py = y + gy * scale + sy;
          if (px >= 0 && px < W && py >= 0 && py < H) frame[py * SCREENS_STRIDE + px] = c;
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

/** an image shrunk by `step`, keeping every step-th pixel, for the biggest things in small spaces; one colour if `shape` isn't 0 */
static void imageShrunk(const Image8 *img, int x, int y, int step, int shape) {
  for (int iy = 0; iy < img->height; iy += step)
    for (int ix = 0; ix < img->width; ix += step) {
      uint8_t p = img->pixels[iy * img->width + ix];
      if (p) fill(x + ix / step, y + iy / step, 1, 1, shape ? shape : p);
    }
}

/** an image as a flat shape in one colour, for what hasn't been seen yet */
static void silhouette(const Image8 *img, int x, int y, int scale, int index) {
  for (int iy = 0; iy < img->height; iy++)
    for (int ix = 0; ix < img->width; ix++)
      if (img->pixels[iy * img->width + ix]) fill(x + ix * scale, y + iy * scale, scale, scale, index);
}

static void bar(int x, int y, int w, int h, int value, int max, int fillIndex, int lightIndex) {
  UiBarColours c = { colour(fillIndex), colour(lightIndex), colour(COL_UI_PALE), colour(COL_OUTLINE), colour(COL_WHITE) };
  uiBar(&screen, x, y, w, h, value, max, &c);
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
  [UP_CRUNCH] = { &img_icon_crunch, { "CANDY", "CRUNCH" }, { "SOME HITS", "DEAL 3X" }, COL_MINT },
  [UP_STREAK] = { &img_icon_streak, { "SWEET", "STREAK" }, { "POPS BUILD", "DAMAGE" }, COL_ORANGE },
  [UP_SCYTHE] = { &img_icon_scythe, { "BONE", "SCYTHE" }, { "SWEEPS ALL", "AROUND YOU" }, COL_BONE },
  [UP_TEETH] = { &img_icon_teeth, { "HAUNTED", "TEETH" }, { "TEETH HUNT", "THEM DOWN" }, COL_GLOW_EDGE },
  [UP_POOL] = { &img_icon_pool, { "BLOOD", "POOL" }, { "YOUR TRAIL", "BURNS THEM" }, COL_PINK },
  [UP_SHADOW] = { &img_icon_shadow, { "SHADOW", "PIP" }, { "ONE MORE", "CIRCLES YOU" }, COL_VIOLET },
  [UP_BONEBREAK] = { &img_icon_bonebreak, { "BONE", "BREAKER" }, { "SOME HITS", "DEAL 3X" }, COL_BONE },
  [UP_LIFEBLOOD] = { &img_icon_lifeblood, { "LIFE", "BLOOD" }, { "POPS MAY", "HEAL YOU" }, COL_BLOOD_FRESH },
  [UP_EYES] = { &img_icon_eyes, { "WATCHING", "EYES" }, { "AN EYE", "CIRCLES YOU" }, COL_GLOW },
  [UP_WAIL] = { &img_icon_wail, { "BANSHEE", "WAIL" }, { "A SCREAM", "BLASTS OUT" }, COL_ASH_LIGHT },
  [UP_DREAD] = { &img_icon_dread, { "COLD", "DREAD" }, { "SLOWS THEM", "NEAR YOU" }, COL_VIOLET },
};

/** an upgrade's icon; extra sweet's heart turns to blood in the nightmare */
static const Image8 *upgradeIcon(int upgrade) {
  return dark && upgrade == UP_HEART ? &img_icon_heart_dark : upgradeInfo[upgrade].icon;
}

// --- the candydex ------------------------------------------------------------------

typedef struct {
  const Image8 *image;
  const char *name;
  const char *about[2];
} DexInfo;

static const DexInfo dexInfo[ENEMY_KINDS] = {
  [ENEMY_GUMMY] = { &img_gummy_cherry_0, "GUMMY", { "A HUNGRY GUMMY BEAR, FOUR FLAVOURS.", "IT ONLY WANTS A HUG. A BITEY HUG." } },
  [ENEMY_JELLY] = { &img_jelly_0, "JELLY", { "A WOBBLY JELLY, FRESH OUT THE MOULD.", "TOUGHER THAN IT LOOKS." } },
  [ENEMY_BONBON] = { &img_bonbon_0, "BONBON", { "A FOIL-WRAPPED BONBON WITH A TEMPER.", "IT SHAKES, THEN CHARGES. SIDESTEP!" } },
  [ENEMY_FIZZ] = { &img_fizz_0, "FIZZ BOMB", { "A COLA BOTTLE, FIZZING OVER.", "POP IT BEFORE IT POPS, OR RUN!" } },
  [ENEMY_GUMBALL] = { &img_gumball_0, "GUMBALL", { "A GLASS JAR, FULL OF GUMMIES.", "POP IT AND THREE SPILL OUT." } },
  [ENEMY_CORN] = { &img_corn_0, "CANDY CORN", { "KEEPS ITS DISTANCE AND SPITS PELLETS.", "YOUR SWIRL CAN SWAT THEM AWAY." } },
  [ENEMY_SPRINKLE] = { &img_sprinkle_0, "SPRINKLES", { "THEY COME IN A STAMPEDE, ALL AT ONCE.", "WATCH THE ARROWS. FIND THE GAP!" } },
  [ENEMY_MACARON] = { &img_macaron_0, "MACARON", { "HOPS ABOUT ON A WHIM. MIND THE RING:", "THAT'S WHERE IT LANDS." } },
  [ENEMY_CAKE] = { &img_cake_0, "SHORTCAKE", { "A STRAWBERRY SHORTCAKE. VERY CROSS.", "BIG, SLOW, AND WORTH A LOT OF GEMS." } },
  [ENEMY_KING] = { &img_king_0, "GUMDROP KING", { "RULER OF THE CANDY FLOOR. RINGS OF", "PELLETS, AND GUMMY GUARDS ON CALL." } },
  [ENEMY_FLOSS] = { &img_floss_0, "FLOSS PUFF", { "A SLEEPY COTTON CANDY CLOUD.", "ITS STICKY TRAIL SLOWS YOU DOWN." } },
  [ENEMY_JAWBREAKER] = { &img_jawbreaker_0, "JAWBREAKER", { "THREE HARD SHELLS ROUND A SOFT CORE.", "CRACK THEM ALL AND IT GETS ANGRY." } },
  [ENEMY_LICORICE] = { &img_licorice_0, "LICORICE", { "A LONG RED ROPE THAT SNAKES ABOUT.", "ONLY ITS HEAD CAN BE HURT." } },
  [ENEMY_BLOWER] = { &img_blower_0, "GUM BLOWER", { "BLOWS BUBBLES THAT FOLLOW YOU ABOUT.", "POP THEM WITH YOUR SWIRL." } },
  [ENEMY_HUSK] = { &img_husk_0, "HUSK", { "WHAT'S LEFT OF A GUMMY. HOLLOW.", "IT STILL REMEMBERS BEING HUNGRY." } },
  [ENEMY_CRAWLER] = { &img_crawler_0, "CRAWLER", { "IT DRAGS ITSELF ALONG BY WHAT'S", "LEFT. DON'T STEP IN THE TRAIL." } },
  [ENEMY_LURCHER] = { &img_lurcher_0, "LURCHER", { "ALL MOUTH. IT TWITCHES, THEN", "LUNGES. THEN LUNGES AGAIN." } },
  [ENEMY_WEEPER] = { &img_weeper_0, "WEEPER", { "IT KEEPS ITS DISTANCE AND CRIES.", "THE TEARS ARE NOT TEARS." } },
  [ENEMY_BROOD] = { &img_brood_0, "BROOD SAC", { "SOMETHING INSIDE IS MOVING.", "MANY SOMETHINGS." } },
  [ENEMY_MITE] = { &img_mite_0, "MITE", { "IT CAME OUT OF THE SAC.", "SO DID ITS BROTHERS." } },
  [ENEMY_STALKER] = { &img_stalker_0, "STALKER", { "IT'S NOT THERE. THEN IT'S RIGHT", "BESIDE YOU. WATCH FOR THE SHADOW." } },
  [ENEMY_BUTCHER] = { &img_butcher_0, "THE BUTCHER", { "IT WORKS THE NIGHTMARE'S KITCHEN.", "STAY OUT OF REACH OF THE CLEAVER." } },
  [ENEMY_SWEETTOOTH] = { &img_sweettooth_0, "THE SWEET TOOTH", { "IT ATE PIP'S WORLD. EVERY LAST", "CRUMB. NOW IT WANTS DESSERT." } },
};

static bool seen(EnemyKind kind) {
  return (registry.seen >> kind) & 1;
}

static bool nightmareKnown(void) {
  return registry.flags & REGISTRY_NIGHTMARE;
}

/** the candydex page on show: its entries and how many */
static const EnemyKind *dexPage(int *size) {
  *size = game.dexPage ? DEX_NIGHTMARE_SIZE : DEX_SIZE;
  return game.dexPage ? DEX_NIGHTMARE_ORDER : DEX_ORDER;
}

#define DEX_COLUMNS (DEX_SIZE / 2)
#define DEX_CELL_W 40
#define DEX_CELL_H 44
#define DEX_GAP 4
#define DEX_Y 32

static int dexCellX(int i) {
  return (W - DEX_COLUMNS * DEX_CELL_W - (DEX_COLUMNS - 1) * DEX_GAP) / 2 + (i % DEX_COLUMNS) * (DEX_CELL_W + DEX_GAP);
}

static int dexCellY(int i) {
  return DEX_Y + (i / DEX_COLUMNS) * (DEX_CELL_H + DEX_GAP);
}

#define DEX_BACK_X 236
#define DEX_BACK_Y 216
#define DEX_BACK_W 76
#define DEX_BACK_H 20
#define DEX_PAGE_X 136
#define DEX_PAGE_W 94

int hudDexAt(int x, int y) {
  if (x >= DEX_BACK_X && x < DEX_BACK_X + DEX_BACK_W && y >= DEX_BACK_Y && y < DEX_BACK_Y + DEX_BACK_H) return HUD_DEX_BACK;
  if (nightmareKnown() && x >= DEX_PAGE_X && x < DEX_PAGE_X + DEX_PAGE_W && y >= DEX_BACK_Y && y < DEX_BACK_Y + DEX_BACK_H)
    return HUD_DEX_PAGE;
  for (int i = 0; i < DEX_SIZE; i++)
    if (x >= dexCellX(i) && x < dexCellX(i) + DEX_CELL_W && y >= dexCellY(i) && y < dexCellY(i) + DEX_CELL_H) return i;
  return -1;
}

#define CARD_W 98
#define CARD_H 150
#define CARD_Y 60
#define CARD_GAP 8

static int cardX(int i) {
  return (W - 3 * CARD_W - 2 * CARD_GAP) / 2 + i * (CARD_W + CARD_GAP);
}

int hudCardAt(int x, int y) {
  if (y < CARD_Y - 6 || y > CARD_Y + CARD_H) return -1;
  for (int i = 0; i < 3; i++)
    if (x >= cardX(i) && x < cardX(i) + CARD_W) return i;
  return -1;
}

// --- pages ------------------------------------------------------------------------

#define HEADER_H 24

static void header(void) {
  // a sweet wrapper across the top: dark foil, its crimped edge in pink
  fill(0, 0, W, HEADER_H, dark ? COL_VOID : COL_UI_DARK);
  fill(0, 1, W, 1, dark ? COL_ASH : COL_UI_MID);
  fill(0, HEADER_H - 1, W, 1, COL_PINK);
  for (int x = 0; x < W; x++) {
    int tooth = 3 - (x % 6 < 3 ? x % 6 : 5 - x % 6);
    fill(x, HEADER_H, 1, tooth, COL_PINK);
    fill(x, HEADER_H + tooth, 1, 1, COL_OUTLINE);
  }
  text(10, 9, "SWEET", 1, COL_PINK_LIGHT, 0);
  text(10 + textWidth("SWEET ", 1), 9, "SLASHER", 1, COL_CYAN_LIGHT, 0);
}

static void drawPlay(void) {
  char buf[24];
  header();
  formatInt(buf, game.level);
  int lvX = W - 10 - textWidth("LV", 1) - 4 - textWidth("99", 1);
  text(lvX, 9, "LV", 1, COL_LEMON_LIGHT, 0);
  text(W - 10 - textWidth(buf, 1), 9, buf, 1, COL_WHITE, 0);
  formatTime(buf, game.best);
  int bestX = lvX - 20 - textWidth("BEST 00:00", 1);
  text(bestX, 9, "BEST", 1, COL_UI_SOFT, 0);
  text(bestX + textWidth("BEST ", 1), 9, buf, 1, COL_WHITE, 0);

  // hp and xp
  panel(10, 34, 300, 60, COL_UI_LIGHT);
  image(upgradeIcon(UP_HEART), 16, 38, 1);
  bar(46, 43, 204, 14, game.hero.hp, game.hero.maxHp, COL_PINK, COL_PINK_LIGHT);
  formatInt(buf, game.hero.hp > 0 ? game.hero.hp : 0);
  text(258, 47, buf, 1, COL_UI_DARK, 0);
  image(&img_gem_0, 22, 69, 1);
  bar(46, 68, 204, 14, game.xp, game.xpNext, COL_CYAN, COL_CYAN_LIGHT);
  formatInt(buf, game.xp);
  char *p = buf + strlen(buf);
  *p++ = '/';
  formatInt(p, game.xpNext);
  text(258, 72, buf, 1, COL_UI_DARK, 0);

  // time and kills
  panel(10, 104, 145, 66, COL_PINK_PALE);
  textCentred(82, 113, "TIME", 1, COL_UI_SOFT, 0);
  formatTime(buf, seconds());
  textCentred(82, 132, buf, 3, COL_PINK, COL_OUTLINE);
  panel(165, 104, 145, 66, COL_CYAN_LIGHT);
  textCentred(237, 113, "POPPED", 1, COL_UI_SOFT, 0);
  formatInt(buf, game.kills);
  textCentred(237, 132, buf, 3, COL_CYAN, COL_OUTLINE);
  // the sweet streak's bonus, as it builds and breaks
  if (game.upgrades[UP_STREAK]) {
    char *q = buf;
    strcpy(q, "STREAK +");
    q = formatInt(q + strlen(q), (uint32_t)streakBonus());
    strcpy(q, "%");
    textCentred(237, 157, buf, 1, streakBonus() ? COL_ORANGE : COL_UI_SOFT, 0);
  }

  // upgrades taken, each with its level in the corner, in one row; past twelve they overlap
  panel(10, 180, 300, 48, COL_WHITE);
  int owned = 0;
  for (int i = 0; i < UP_COUNT; i++) owned += game.upgrades[i] > 0;
  int step = owned > 12 ? 288 / owned : 24;
  int x = 16, y = 189;
  for (int i = 0; i < UP_COUNT; i++) {
    if (!game.upgrades[i]) continue;
    image(upgradeIcon(i), x, y, 1);
    formatInt(buf, game.upgrades[i]);
    text(x + 23 - textWidth(buf, 1), y + 17, buf, 1, COL_UI_DARK, COL_WHITE);
    x += step;
  }
  if (!owned) text(20, 200, "SWIRL LV 1", 1, COL_UI_SOFT, 0);
}

static void drawLevelUp(void) {
  header();
  textCentred(W / 2, 34, "LEVEL UP!", 2, COL_LEMON, COL_OUTLINE);
  for (int i = 0; i < 3; i++) {
    const UpgradeInfo *info = &upgradeInfo[game.choices[i]];
    bool selected = i == game.choice;
    int x = cardX(i);
    int y = CARD_Y + (selected ? -4 : 0);
    int cx = x + CARD_W / 2;
    if (selected) fill(x - 2, y - 2, CARD_W + 4, CARD_H + 4, COL_LEMON);
    panel(x, y, CARD_W, CARD_H, selected ? COL_WHITE : COL_UI_LIGHT);
    band(x + 2, y + 2, CARD_W - 4, 54, info->colour);
    image(upgradeIcon(game.choices[i]), cx - 24, y + 5, 2);
    textCentred(cx, y + 64, info->name[0], 1, COL_UI_DARK, 0);
    textCentred(cx, y + 75, info->name[1], 1, COL_UI_DARK, 0);
    textCentred(cx, y + 96, info->about[0], 1, COL_UI_SOFT, 0);
    textCentred(cx, y + 107, info->about[1], 1, COL_UI_SOFT, 0);
    // pips for the level this card would reach
    int level = game.upgrades[game.choices[i]];
    int max = upgradeMax(game.choices[i]);
    if (max < 10) {
      int pipsX = cx - (max * 8 - 3) / 2;
      for (int l = 0; l < max; l++)
        fill(pipsX + l * 8, y + 130, 5, 5, l < level ? info->colour : l == level ? COL_LEMON : COL_UI_PALE);
    }
  }
  textCentred(W / 2, 224, "TAP A CARD, OR D-PAD AND A", 1, COL_UI_DARK, 0);
}

// the title page's candydex button
#define TITLE_DEX_X 214
#define TITLE_DEX_Y 128
#define TITLE_DEX_W 86
#define TITLE_DEX_H 98

/** the way straight into the nightmare, beside "tap to play", once it's been reached */
#define TITLE_NIGHT_X TITLE_DEX_X
#define TITLE_NIGHT_Y 40
#define TITLE_NIGHT_W TITLE_DEX_W
#define TITLE_NIGHT_H 76

int hudTitleNightmareAt(int x, int y) {
  return nightmareKnown() && x >= TITLE_NIGHT_X && x < TITLE_NIGHT_X + TITLE_NIGHT_W && y >= TITLE_NIGHT_Y &&
         y < TITLE_NIGHT_Y + TITLE_NIGHT_H;
}

int hudTitleDexAt(int x, int y) {
  return x >= TITLE_DEX_X && x < TITLE_DEX_X + TITLE_DEX_W && y >= TITLE_DEX_Y && y < TITLE_DEX_Y + TITLE_DEX_H;
}

static void drawTitle(bool blink) {
  header();
  // once the nightmare's been reached, play shares its row with the way straight there
  bool night = nightmareKnown();
  int playW = night ? 186 : 280;
  int cx = 20 + playW / 2;
  panel(20, 40, playW, 76, COL_WHITE);
  textCentred(cx, 56, "TAP TO PLAY", 2, blink ? COL_PINK : COL_CYAN, COL_OUTLINE);
  char buf[8];
  formatTime(buf, game.best);
  text(cx - textWidth("BEST 00:00", 1) / 2, 92, "BEST", 1, COL_UI_SOFT, 0);
  text(cx + textWidth("BEST 00:00", 1) / 2 - textWidth(buf, 1), 92, buf, 1, COL_UI_DARK, 0);
  if (night) {
    int nx = TITLE_NIGHT_X + TITLE_NIGHT_W / 2;
    panel(TITLE_NIGHT_X, TITLE_NIGHT_Y, TITLE_NIGHT_W, TITLE_NIGHT_H, COL_BLOOD_DARK);
    image(&img_hero_cry_0, nx - 16, TITLE_NIGHT_Y + 3, 2);
    textCentred(nx, TITLE_NIGHT_Y + 46, "NIGHTMARE", 1, COL_BONE, 0);
    textCentred(nx, TITLE_NIGHT_Y + 60, "X BUTTON", 1, COL_ASH_LIGHT, 0);
  }

  panel(20, 128, 186, 98, COL_PINK_PALE);
  image(&img_hero_0, 26, 146, 2);
  text(82, 142, "D-PAD   MOVE", 1, COL_UI_DARK, 0);
  text(82, 156, "START   PAUSE", 1, COL_UI_DARK, 0);
  text(82, 180, "AUTOMATIC SWIRL!", 1, COL_UI_SOFT, 0);
  text(82, 192, "GRAB GEMS TO", 1, COL_UI_SOFT, 0);
  text(82, 204, "LEVEL UP.", 1, COL_UI_SOFT, 0);

  panel(TITLE_DEX_X, TITLE_DEX_Y, TITLE_DEX_W, TITLE_DEX_H, COL_LEMON_LIGHT);
  cx = TITLE_DEX_X + TITLE_DEX_W / 2;
  image(&img_gummy_cherry_0, cx - 24, TITLE_DEX_Y + 2, 2);
  textCentred(cx, TITLE_DEX_Y + 52, "CANDYDEX", 1, COL_UI_DARK, 0);
  char count[8];
  bool both = nightmareKnown();
  char *p = formatInt(count, (uint32_t)(dexSeenCount() + (both ? dexNightmareSeenCount() : 0)));
  *p++ = '/';
  formatInt(p, DEX_SIZE + (both ? DEX_NIGHTMARE_SIZE : 0));
  textCentred(cx, TITLE_DEX_Y + 66, count, 1, COL_UI_SOFT, 0);
  textCentred(cx, TITLE_DEX_Y + 82, "Y BUTTON", 1, COL_UI_SOFT, 0);
}

static void drawDex(void) {
  char buf[24];
  int size;
  const EnemyKind *order = dexPage(&size);
  header();
  char *p = formatInt(buf, (uint32_t)(game.dexPage ? dexNightmareSeenCount() : dexSeenCount()));
  *p++ = '/';
  p = formatInt(p, (uint32_t)size);
  strcpy(p, " SEEN");
  text(W - 10 - textWidth(buf, 1), 9, buf, 1, COL_LEMON_LIGHT, 0);
  text(10 + textWidth("SWEET SLASHER ", 1), 9, game.dexPage ? "NIGHTMARE" : "CANDYDEX", 1, COL_WHITE, 0);

  for (int i = 0; i < size; i++) {
    EnemyKind kind = order[i];
    const DexInfo *info = &dexInfo[kind];
    int x = dexCellX(i);
    int y = dexCellY(i);
    bool selected = i == game.dexChoice;
    if (selected) fill(x - 2, y - 2, DEX_CELL_W + 4, DEX_CELL_H + 4, COL_LEMON);
    panel(x, y, DEX_CELL_W, DEX_CELL_H, selected ? COL_WHITE : COL_UI_LIGHT);
    // small enemies at double size, big ones as they are, the heavies at half and the sweet tooth at a third
    int w = info->image->width;
    if (w > 32) {
      int step = w > 48 ? 3 : 2;
      int iy = y + 2 + (32 - info->image->height / step) / 2;
      imageShrunk(info->image, x + (DEX_CELL_W - w / step) / 2, iy, step, seen(kind) ? 0 : COL_UI_PALE);
    } else {
      int scale = w == 16 ? 2 : 1;
      int ix = x + (DEX_CELL_W - w * scale) / 2;
      // centred in the 32 px above the count
      int iy = y + 2 + (32 - info->image->height * scale) / 2;
      if (seen(kind)) image(info->image, ix, iy, scale);
      else silhouette(info->image, ix, iy, scale, COL_UI_PALE);
    }
    uint32_t popped = registry.popped[kind];
    if (!seen(kind)) strcpy(buf, "?");
    else if (popped > 99999) strcpy(buf, "LOTS");
    else formatInt(buf, popped);
    textCentred(x + DEX_CELL_W / 2, y + DEX_CELL_H - 9, buf, 1, COL_UI_DARK, 0);
  }

  // the entry picked
  EnemyKind kind = order[game.dexChoice];
  const DexInfo *info = &dexInfo[kind];
  panel(8, 132, 304, 78, COL_WHITE);
  if (seen(kind)) {
    text(18, 142, info->name, 2, COL_PINK, COL_OUTLINE);
    text(18, 164, info->about[0], 1, COL_UI_DARK, 0);
    text(18, 175, info->about[1], 1, COL_UI_DARK, 0);
    char *q = formatInt(buf, registry.popped[kind]);
    strcpy(q, " POPPED");
    text(18, 194, buf, 1, COL_UI_SOFT, 0);
  } else {
    text(18, 142, "?????", 2, COL_UI_SOFT, COL_OUTLINE);
    text(18, 164, "NOT SEEN YET. KEEP SURVIVING", 1, COL_UI_SOFT, 0);
    text(18, 175, "TO FIND IT.", 1, COL_UI_SOFT, 0);
  }

  text(10, 222, "D-PAD OR TAP TO PICK", 1, COL_UI_DARK, 0);
  if (nightmareKnown()) {
    panel(DEX_PAGE_X, DEX_BACK_Y, DEX_PAGE_W, DEX_BACK_H, COL_PINK_PALE);
    textCentred(DEX_PAGE_X + DEX_PAGE_W / 2, DEX_BACK_Y + 7, game.dexPage ? "L/R: CANDY" : "L/R: NIGHTMARE", 1, COL_UI_DARK, 0);
  }
  panel(DEX_BACK_X, DEX_BACK_Y, DEX_BACK_W, DEX_BACK_H, COL_PINK_PALE);
  textCentred(DEX_BACK_X + DEX_BACK_W / 2, DEX_BACK_Y + 7, "B: BACK", 1, COL_UI_DARK, 0);
}

static void drawGameOver(bool blink) {
  char buf[16];
  header();
  panel(20, 40, 280, 116, COL_WHITE);
  textCentred(W / 2, 52, "YOU SURVIVED", 1, COL_UI_SOFT, 0);
  formatTime(buf, seconds());
  textCentred(W / 2, 68, buf, 4, COL_PINK, COL_OUTLINE);
  char line[32] = "POPPED ";
  formatInt(line + strlen(line), game.kills);
  strcat(line, "   LEVEL ");
  formatInt(line + strlen(line), game.level);
  textCentred(W / 2, 112, line, 1, COL_UI_DARK, 0);
  if (game.newBest) textCentred(W / 2, 132, "NEW BEST!", 1, blink ? COL_LEMON : COL_PINK, COL_OUTLINE);
  else {
    char best[24] = "BEST ";
    formatTime(best + 5, game.best);
    textCentred(W / 2, 132, best, 1, COL_UI_SOFT, 0);
  }
  if (game.newSeen) {
    char found[32];
    char *p = formatInt(found, game.newSeen);
    strcpy(p, " NEW IN THE CANDYDEX!");
    textCentred(W / 2, 146, found, 1, COL_GRAPE, 0);
  }
  if (game.stateTimer > 60) {
    panel(50, 174, 220, 42, COL_PINK_PALE);
    textCentred(W / 2, 191, "TAP TO TRY AGAIN", 1, blink ? COL_PINK : COL_UI_DARK, 0);
  }
}

static void drawWin(bool blink) {
  char buf[16];
  header();
  if (game.stateTimer < WIN_CHEER) {
    panel(20, 48, 280, 120, COL_WHITE);
    textCentred(W / 2, 70, "YOU WIN!!", 4, blink ? COL_LEMON : COL_PINK, COL_OUTLINE);
    textCentred(W / 2, 120, "THE SWEET TOOTH IS BEATEN!", 1, COL_UI_DARK, 0);
    formatTime(buf, seconds());
    textCentred(W / 2, 140, buf, 2, COL_CYAN, COL_OUTLINE);
    return;
  }
  panel(20, 40, 280, 124, COL_WHITE);
  textCentred(W / 2, 52, "YOU SURVIVED THE NIGHTMARE", 1, COL_UI_SOFT, 0);
  formatTime(buf, seconds());
  textCentred(W / 2, 68, buf, 4, COL_PINK, COL_OUTLINE);
  char line[32] = "POPPED ";
  formatInt(line + strlen(line), game.kills);
  strcat(line, "   LEVEL ");
  formatInt(line + strlen(line), game.level);
  textCentred(W / 2, 112, line, 1, COL_UI_DARK, 0);
  if (game.newBest) textCentred(W / 2, 132, "NEW BEST!", 1, blink ? COL_LEMON : COL_PINK, COL_OUTLINE);
  textCentred(W / 2, 148, "PIP IS SAFE. FOR NOW.", 1, COL_GRAPE, 0);
  if (game.stateTimer > WIN_FINISHED) {
    panel(50, 180, 220, 36, COL_PINK_PALE);
    textCentred(W / 2, 194, "TAP TO WAKE UP", 1, blink ? COL_PINK : COL_UI_DARK, 0);
  }
}

static void drawPause(void) {
  drawPlay();
  panel(50, 116, 220, 54, COL_WHITE);
  textCentred(W / 2, 126, "PAUSED", 2, COL_GRAPE, COL_OUTLINE);
  textCentred(W / 2, 150, "START TO RESUME", 1, COL_UI_SOFT, 0);
}

// --- frame ------------------------------------------------------------------------

void hudInit(void) {
  // the nightmare's colours: bone on ash, blood for pink, rot for cyan
  static const uint8_t pairs[][2] = {
    { COL_UI_LIGHT, COL_DARK_FLOOR_ALT }, { COL_UI_PALE, COL_ASH },         { COL_PINK_PALE, COL_DARK_FLOOR },
    { COL_WHITE, COL_DARK_FLOOR_LIGHT },  { COL_UI_DARK, COL_BONE },        { COL_UI_SOFT, COL_ASH_LIGHT },
    { COL_PINK, COL_BLOOD },              { COL_PINK_LIGHT, COL_BLOOD_FRESH }, { COL_CYAN, COL_ROT_LIGHT },
    { COL_CYAN_LIGHT, COL_ROT },          { COL_LEMON, COL_BONE_DIRTY },   { COL_LEMON_LIGHT, COL_BONE },
    { COL_GRAPE, COL_BLOOD_FRESH },       { COL_OUTLINE, COL_VOID },
  };
  for (size_t i = 0; i < sizeof(pairs) / sizeof(pairs[0]); i++) darkColours[pairs[i][0]] = pairs[i][1];
  // stripes behind every page: candy, or the nightmare's
  for (int y = 0; y < H; y++)
    for (int x = 0; x < W; x++) {
      bool stripe = ((x + y) >> 3) & 1;
      backdrop[y * W + x] = game_palette_rgba[stripe ? COL_PINK_PALE : COL_UI_LIGHT];
      darkBackdrop[y * W + x] = game_palette_rgba[stripe ? COL_DARK_FLOOR : COL_DARK_FLOOR_SHADOW];
    }
  lastKey = 0xffffffff;
}

void hudDraw(void) {
  bool blink = (game.frames + game.stateTimer) & 32;
  // the nightmare's colours, except on its own candydex page in the light, and once it's over
  dark = (game.phase == 2 && game.state != STATE_WIN && game.state != STATE_DEX) || (game.state == STATE_DEX && game.dexPage);
  uint32_t key = game.state | (blink << 4) | (game.choice << 5) | ((game.stateTimer > 60) << 8) | ((game.stateTimer > 20) << 9) |
                 ((uint32_t)game.dexChoice << 10) | ((uint32_t)game.dexPage << 15) | ((uint32_t)dark << 16) |
                 ((game.stateTimer > WIN_FINISHED) << 17) | ((game.stateTimer >= WIN_CHEER) << 18);
  bool changed = key != lastKey || game.hudDirty;
  // stats can change every frame while playing; a few redraws a second is plenty
  if (!changed || (game.state == STATE_PLAY && key == lastKey && game.frames - lastDraw < 4)) return;
  lastKey = key;
  lastDraw = game.frames;
  game.hudDirty = false;

  const uint32_t *back = dark ? darkBackdrop : backdrop;
  for (int y = 0; y < H; y++) memcpy(&frame[y * SCREENS_STRIDE], &back[y * W], W * sizeof(uint32_t));
  switch (game.state) {
    case STATE_TITLE: drawTitle(blink); break;
    case STATE_PLAY: drawPlay(); break;
    case STATE_PAUSE: drawPause(); break;
    case STATE_LEVELUP: drawLevelUp(); break;
    case STATE_GAMEOVER: drawGameOver(blink); break;
    case STATE_DEX: drawDex(); break;
    case STATE_WIN: drawWin(blink); break;
  }
}

void hudInvalidate(void) {
  lastKey = 0xffffffff;
}
