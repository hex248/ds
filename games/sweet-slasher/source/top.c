// the top screen: the arena. bg0 is the candy floor, bg1 holds big title text,
// everything that moves is a sprite.
#include "top.h"

#include <nds.h>
#include <string.h>

#include "assets.h"
#include "game.h"

typedef enum {
  GFX_HERO_0,
  GFX_HERO_1,
  GFX_GUMMY_0, // 4 flavours x 2 frames
  GFX_GUMMY_FLASH = GFX_GUMMY_0 + 8,
  GFX_JELLY_0,
  GFX_JELLY_1,
  GFX_JELLY_FLASH,
  GFX_BONBON_0,
  GFX_BONBON_1,
  GFX_BONBON_FLASH,
  GFX_CORN_0,
  GFX_CORN_1,
  GFX_CORN_FLASH,
  GFX_GUMBALL_0,
  GFX_GUMBALL_1,
  GFX_GUMBALL_FLASH,
  GFX_CAKE_0,
  GFX_CAKE_1,
  GFX_CAKE_FLASH,
  GFX_SHOT,
  GFX_LOLLY,
  GFX_GEM_0,
  GFX_SLASH_0 = GFX_GEM_0 + 3,
  GFX_POP_0 = GFX_SLASH_0 + 3,
  GFX_COUNT = GFX_POP_0 + 4,
} Gfx;

/** each enemy kind's first walk frame; the second follows it, then the hit flash */
static const Gfx enemyGfx[ENEMY_KINDS] = {
  [ENEMY_GUMMY] = GFX_GUMMY_0,     [ENEMY_JELLY] = GFX_JELLY_0,     [ENEMY_BONBON] = GFX_BONBON_0,
  [ENEMY_CORN] = GFX_CORN_0,       [ENEMY_GUMBALL] = GFX_GUMBALL_0, [ENEMY_CAKE] = GFX_CAKE_0,
};

static const Image8 *const gfxImages[GFX_COUNT] = {
  &img_hero_0, &img_hero_1,
  &img_gummy_cherry_0, &img_gummy_cherry_1, &img_gummy_lime_0, &img_gummy_lime_1,
  &img_gummy_lemon_0, &img_gummy_lemon_1, &img_gummy_grape_0, &img_gummy_grape_1,
  &img_gummy_flash,
  &img_jelly_0, &img_jelly_1, &img_jelly_flash,
  &img_bonbon_0, &img_bonbon_1, &img_bonbon_flash,
  &img_corn_0, &img_corn_1, &img_corn_flash,
  &img_gumball_0, &img_gumball_1, &img_gumball_flash,
  &img_cake_0, &img_cake_1, &img_cake_flash,
  &img_shot, &img_lollipop,
  &img_gem_0, &img_gem_1, &img_gem_2,
  &img_slash_0, &img_slash_1, &img_slash_2,
  &img_pop_0, &img_pop_1, &img_pop_2, &img_pop_3,
};

static u16 *gfx[GFX_COUNT];
static int bgFloor;
static int bgText;
static const TileImage *shownText;
static int nextSprite;

static SpriteSize sizeFor(const Image8 *img) {
  if (img->width == 8) return SpriteSize_8x8;
  if (img->width == 16) return SpriteSize_16x16;
  return SpriteSize_32x32;
}

/** copies a linear 8bpp image into sprite vram as 8x8 tiles in 1d order */
static u16 *loadSprite(const Image8 *img) {
  u16 *dest = oamAllocateGfx(&oamMain, sizeFor(img), SpriteColorFormat_256Color);
  int tilesWide = img->width / 8;
  int tilesHigh = img->height / 8;
  u16 *out = dest;
  for (int ty = 0; ty < tilesHigh; ty++) {
    for (int tx = 0; tx < tilesWide; tx++) {
      for (int y = 0; y < 8; y++) {
        const uint8_t *row = img->pixels + (ty * 8 + y) * img->width + tx * 8;
        // vram takes 16-bit writes only
        for (int x = 0; x < 8; x += 2) *out++ = row[x] | (row[x + 1] << 8);
      }
    }
  }
  return dest;
}

void topInit(void) {
  vramSetBankA(VRAM_A_MAIN_BG);
  vramSetBankB(VRAM_B_MAIN_SPRITE);
  videoSetMode(MODE_0_2D);

  bgFloor = bgInit(0, BgType_Text8bpp, BgSize_T_256x256, 0, 1);
  bgText = bgInit(1, BgType_Text8bpp, BgSize_T_256x256, 1, 1);
  bgSetPriority(bgFloor, 3);
  bgSetPriority(bgText, 0);
  dmaCopy(game_palette, BG_PALETTE, 512);
  dmaCopy(bg_tiles, bgGetGfxPtr(bgFloor), BG_TILE_COUNT * 64);
  dmaCopy(floor_map, bgGetMapPtr(bgFloor), sizeof(floor_map));
  dmaFillHalfWords(0, bgGetMapPtr(bgText), 2048);

  oamInit(&oamMain, SpriteMapping_1D_128, false);
  dmaCopy(game_palette, SPRITE_PALETTE, 512);
  for (int i = 0; i < GFX_COUNT; i++) gfx[i] = loadSprite(gfxImages[i]);
}

static void showText(const TileImage *img, int tx, int ty) {
  u16 *map = bgGetMapPtr(bgText);
  for (int y = 0; y < img->height; y++)
    for (int x = 0; x < img->width; x++) map[(ty + y) * 32 + tx + x] = img->map[y * img->width + x];
}

/** shows one block of title text, centred at a tile row, or none */
static void setText(const TileImage *img, int ty) {
  if (img == shownText) return;
  dmaFillHalfWords(0, bgGetMapPtr(bgText), 2048);
  if (img) showText(img, (32 - img->width) / 2, ty);
  shownText = img;
}

static void sprite(int x, int y, Gfx g, bool hflip) {
  if (nextSprite >= 128) return;
  const Image8 *img = gfxImages[g];
  if (x <= -img->width || x >= 256 || y <= -img->height || y >= 192) return;
  oamSet(&oamMain, nextSprite++, x, y, 1, 0, sizeFor(img), SpriteColorFormat_256Color, gfx[g], -1, false, false,
         hflip, false, false);
}

/** a rotated, scaled 32x32 sprite drawn in a 64x64 box centred on (cx, cy) */
static void affineSprite(int cx, int cy, Gfx g, int matrix, int16_t angle, int32_t scale) {
  if (nextSprite >= 128) return;
  int32_t c = cosLerp(angle);
  int32_t s = sinLerp(angle);
  // inverse transform from screen to texture, 8.8 fixed: rotation by -angle, scale by 1/scale
  oamMain.oamRotationMemory[matrix].hdx = (int16_t)((c * 256 / scale) >> 4);
  oamMain.oamRotationMemory[matrix].vdx = (int16_t)((s * 256 / scale) >> 4);
  oamMain.oamRotationMemory[matrix].hdy = (int16_t)((-s * 256 / scale) >> 4);
  oamMain.oamRotationMemory[matrix].vdy = (int16_t)((c * 256 / scale) >> 4);
  oamSet(&oamMain, nextSprite++, cx - 32, cy - 32, 1, 0, SpriteSize_32x32, SpriteColorFormat_256Color, gfx[g], matrix,
         true, false, false, false, false);
}

void topDraw(void) {
  nextSprite = 0;
  int32_t camX = FROM_FIX(game.hero.x) - 128;
  int32_t camY = FROM_FIX(game.hero.y) - 96;
  bgSetScroll(bgFloor, camX & 255, camY & 255);

  switch (game.state) {
    case STATE_TITLE: setText(&text_logo, 2); break;
    case STATE_PAUSE: setText(&text_paused, 3); break;
    case STATE_LEVELUP: setText(&text_levelup, 3); break;
    case STATE_GAMEOVER: setText(game.stateTimer > 20 ? &text_crash : NULL, 4); break;
    default: setText(NULL, 0); break;
  }

  // pip, blinking while invincible; gone once crashed
  const Hero *h = &game.hero;
  bool blink = h->invincible && (h->invincible & 4);
  if (game.state != STATE_GAMEOVER && !blink) {
    Gfx frame = h->moving && (h->walk & 8) ? GFX_HERO_1 : GFX_HERO_0;
    sprite(120, 88, frame, h->facingLeft);
  }

  // pellets first, so they always get a sprite however crowded it is
  for (int i = 0; i < MAX_SHOTS; i++) {
    const Shot *s = &game.shots[i];
    if (s->alive) sprite(FROM_FIX(s->x) - camX - 4, FROM_FIX(s->y) - camY - 4, GFX_SHOT, false);
  }

  for (int i = 0; i < MAX_POPS; i++) {
    const Pop *p = &game.pops[i];
    if (!p->alive) continue;
    sprite(FROM_FIX(p->x) - camX - 8, FROM_FIX(p->y) - camY - 8, GFX_POP_0 + p->frame / 4, false);
  }

  if (game.swirlTime > 0 && game.state != STATE_GAMEOVER) {
    int elapsed = SLASH_FRAMES - game.swirlTime;
    Gfx frame = GFX_SLASH_0 + (elapsed < 3 ? 0 : elapsed < 10 ? 1 : 2);
    int count = swirlCount();
    for (int s = 0; s < count; s++) {
      // the arc sweeps a little as it plays
      int16_t angle = (int16_t)(h->facing + s * 32768 / count - 1200 + elapsed * 170);
      affineSprite(128, 96, frame, s, angle, swirlScale());
    }
  }

  if (game.state != STATE_GAMEOVER) {
    for (int l = 0; l < lollyCount(); l++) {
      int32_t lx, ly;
      lollyPosition(l, &lx, &ly);
      // a flip now and then reads as a twirl
      sprite(FROM_FIX(lx) - camX - 8, FROM_FIX(ly) - camY - 8, GFX_LOLLY, (game.frames >> 3) & 1);
    }
  }

  for (int i = 0; i < MAX_ENEMIES; i++) {
    const Enemy *e = &game.enemies[i];
    if (!e->alive) continue;
    int half = e->kind == ENEMY_CAKE ? 16 : 8;
    int x = FROM_FIX(e->x) - camX - half;
    int y = FROM_FIX(e->y) - camY - half;
    int frame = ((game.frames >> 4) + i) & 1;
    bool flash = e->flash;
    // warnings: a bonbon shakes and blinks before it charges, corn blinks before it fires
    if (e->kind == ENEMY_BONBON && e->mode == BONBON_WINDUP) {
      x += (e->timer >> 1) & 1 ? 1 : -1;
      flash = flash || (e->timer & 4);
    }
    if (e->kind == ENEMY_CORN && e->timer < 14) flash = flash || (e->timer & 2);
    Gfx g;
    if (e->kind == ENEMY_GUMMY) g = flash ? GFX_GUMMY_FLASH : GFX_GUMMY_0 + e->flavour * 2 + frame;
    else g = enemyGfx[e->kind] + (flash ? 2 : frame);
    sprite(x, y, g, FROM_FIX(e->x) > FROM_FIX(h->x));
  }

  for (int i = 0; i < MAX_GEMS; i++) {
    const Gem *g = &game.gems[i];
    if (!g->alive) continue;
    // gems bob gently
    int bob = ((game.frames + i * 7) >> 3) & 1;
    sprite(FROM_FIX(g->x) - camX - 4, FROM_FIX(g->y) - camY - 4 - bob, GFX_GEM_0 + g->size, false);
  }

  if (nextSprite < 128) oamClear(&oamMain, nextSprite, 128 - nextSprite);
}
