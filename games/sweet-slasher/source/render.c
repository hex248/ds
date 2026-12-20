// the top screen: the arena, drawn in software into ss_screens. the candy
// floor scrolls under everything, the sprites are painted back to front, and
// big title text goes over the lot.
#include "render.h"

#include "assets.h"
#include "candy_ui.h"
#include "core.h"
#include "fixed.h"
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
  GFX_FIZZ_0,
  GFX_FIZZ_1,
  GFX_FIZZ_FLASH,
  GFX_MACARON_0,
  GFX_MACARON_1,
  GFX_MACARON_FLASH,
  GFX_FLOSS_0,
  GFX_FLOSS_1,
  GFX_FLOSS_FLASH,
  GFX_BLOWER_0,
  GFX_BLOWER_1,
  GFX_BLOWER_FLASH,
  GFX_SPRINKLE_0,
  GFX_SPRINKLE_1,
  GFX_SPRINKLE_FLASH,
  GFX_LICORICE_0,
  GFX_LICORICE_1,
  GFX_LICORICE_FLASH,
  GFX_LICORICE_BODY,
  /** a jawbreaker by shells left: three, two, one, then its core */
  GFX_JAWBREAKER_0,
  GFX_JAWBREAKER_FLASH = GFX_JAWBREAKER_0 + 4,
  GFX_BUBBLE,
  GFX_STICKY,
  GFX_ARROW,
  // the nightmare
  GFX_HERO_CRY_0,
  GFX_HERO_CRY_1,
  GFX_HUSK_0,
  GFX_HUSK_1,
  GFX_HUSK_FLASH,
  GFX_CRAWLER_0,
  GFX_CRAWLER_1,
  GFX_CRAWLER_FLASH,
  GFX_LURCHER_0,
  GFX_LURCHER_1,
  GFX_LURCHER_FLASH,
  GFX_WEEPER_0,
  GFX_WEEPER_1,
  GFX_WEEPER_FLASH,
  GFX_BROOD_0,
  GFX_BROOD_1,
  GFX_BROOD_FLASH,
  GFX_MITE_0,
  GFX_MITE_1,
  GFX_MITE_FLASH,
  GFX_STALKER_0,
  GFX_STALKER_1,
  GFX_STALKER_FLASH,
  GFX_BUTCHER_0,
  GFX_BUTCHER_1,
  GFX_BUTCHER_FLASH,
  /** the sweet tooth: two calm frames, then its burst eye, then its flash */
  GFX_TOOTH_0,
  GFX_TOOTH_1,
  GFX_TOOTH_WILD,
  GFX_TOOTH_FLASH,
  GFX_BLOOD_DROP,
  GFX_TOOTH_SHOT,
  GFX_SPLAT_0,
  GFX_HANDS_0 = GFX_SPLAT_0 + 3,
  GFX_MARK = GFX_HANDS_0 + 3,
  GFX_BLOODPOP_0,
  GFX_BLOODPOP_LAST = GFX_BLOODPOP_0 + 3,
  GFX_CAKE_0,
  GFX_CAKE_1,
  GFX_CAKE_FLASH,
  GFX_KING_0,
  GFX_KING_1,
  GFX_KING_FLASH,
  /** one per PickupKind, in order */
  GFX_PICKUP_0,
  GFX_SHOT = GFX_PICKUP_0 + PICKUP_KINDS,
  GFX_LOLLY,
  GFX_GEM_0,
  GFX_SLASH_0 = GFX_GEM_0 + 3,
  GFX_POP_0 = GFX_SLASH_0 + 3,
  // pip's nightmare weapons
  GFX_SCYTHE = GFX_POP_0 + 4,
  GFX_SCYTHE_GHOST,
  GFX_GHOST_TOOTH,
  GFX_POOL_0,
  GFX_EYE = GFX_POOL_0 + 2,
  GFX_COUNT,
} Gfx;

/** each enemy kind's first walk frame; the second follows it, then the hit flash */
static const Gfx enemyGfx[ENEMY_KINDS] = {
  [ENEMY_GUMMY] = GFX_GUMMY_0, [ENEMY_JELLY] = GFX_JELLY_0,     [ENEMY_BONBON] = GFX_BONBON_0,
  [ENEMY_CORN] = GFX_CORN_0,   [ENEMY_GUMBALL] = GFX_GUMBALL_0, [ENEMY_CAKE] = GFX_CAKE_0,
  [ENEMY_KING] = GFX_KING_0,       [ENEMY_FIZZ] = GFX_FIZZ_0,       [ENEMY_MACARON] = GFX_MACARON_0,
  [ENEMY_FLOSS] = GFX_FLOSS_0,     [ENEMY_BLOWER] = GFX_BLOWER_0,   [ENEMY_SPRINKLE] = GFX_SPRINKLE_0,
  [ENEMY_LICORICE] = GFX_LICORICE_0,  [ENEMY_HUSK] = GFX_HUSK_0,       [ENEMY_CRAWLER] = GFX_CRAWLER_0,
  [ENEMY_LURCHER] = GFX_LURCHER_0,    [ENEMY_WEEPER] = GFX_WEEPER_0,   [ENEMY_BROOD] = GFX_BROOD_0,
  [ENEMY_MITE] = GFX_MITE_0,          [ENEMY_STALKER] = GFX_STALKER_0, [ENEMY_BUTCHER] = GFX_BUTCHER_0,
};

/** the pickup each boost came from, for its timer's icon */
static const PickupKind boostPickup[BOOSTS] = {
  [BOOST_SODA] = PICKUP_SODA,
  [BOOST_FIREBALL] = PICKUP_FIREBALL,
  [BOOST_FREEZE] = PICKUP_FREEZE,
  [BOOST_STAR] = PICKUP_STAR,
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
  &img_fizz_0, &img_fizz_1, &img_fizz_flash,
  &img_macaron_0, &img_macaron_1, &img_macaron_flash,
  &img_floss_0, &img_floss_1, &img_floss_flash,
  &img_blower_0, &img_blower_1, &img_blower_flash,
  &img_sprinkle_0, &img_sprinkle_1, &img_sprinkle_flash,
  &img_licorice_0, &img_licorice_1, &img_licorice_flash,
  &img_licorice_body,
  &img_jawbreaker_0, &img_jawbreaker_1, &img_jawbreaker_2, &img_jawbreaker_3, &img_jawbreaker_flash,
  &img_bubble, &img_sticky, &img_arrow,
  &img_hero_cry_0, &img_hero_cry_1,
  &img_husk_0, &img_husk_1, &img_husk_flash,
  &img_crawler_0, &img_crawler_1, &img_crawler_flash,
  &img_lurcher_0, &img_lurcher_1, &img_lurcher_flash,
  &img_weeper_0, &img_weeper_1, &img_weeper_flash,
  &img_brood_0, &img_brood_1, &img_brood_flash,
  &img_mite_0, &img_mite_1, &img_mite_flash,
  &img_stalker_0, &img_stalker_1, &img_stalker_flash,
  &img_butcher_0, &img_butcher_1, &img_butcher_flash,
  &img_sweettooth_0, &img_sweettooth_1, &img_sweettooth_2, &img_sweettooth_flash,
  &img_blood_drop, &img_tooth,
  &img_splat_0, &img_splat_1, &img_splat_2,
  &img_hands_0, &img_hands_1, &img_hands_2,
  &img_mark,
  &img_bloodpop_0, &img_bloodpop_1, &img_bloodpop_2, &img_bloodpop_3,
  &img_cake_0, &img_cake_1, &img_cake_flash,
  &img_king_0, &img_king_1, &img_king_flash,
  &img_pickup_heart, &img_pickup_soda, &img_pickup_fireball, &img_pickup_magnet,
  &img_pickup_freeze, &img_pickup_firework, &img_pickup_star,
  &img_shot, &img_lollipop,
  &img_gem_0, &img_gem_1, &img_gem_2,
  &img_slash_0, &img_slash_1, &img_slash_2,
  &img_pop_0, &img_pop_1, &img_pop_2, &img_pop_3,
  &img_scythe_0, &img_scythe_1,
  &img_ghost_tooth,
  &img_pool_0, &img_pool_1,
  &img_eye,
};

/** where the hero stands: the middle of the screen */
#define HERO_X (TOP_W / 2)
#define HERO_Y (TOP_H / 2)

static uint32_t *const top = ss_screens;

static void floorLayer(const uint16_t *map, int32_t camX, int32_t camY) {
  for (int y = 0; y < TOP_H; y++) {
    int wy = (camY + y) & 255;
    const uint16_t *mapRow = &map[(wy >> 3) * 32];
    const uint8_t *tileRow = &bg_tiles[(wy & 7) * 8];
    uint32_t *out = &top[y * SCREENS_STRIDE];
    for (int x = 0; x < TOP_W; x++) {
      int wx = (camX + x) & 255;
      out[x] = game_palette_rgba[tileRow[mapRow[wx >> 3] * 64 + (wx & 7)]];
    }
  }
}

/** how a sprite is coloured: as drawn, or every colour but its outline swapped for one */
typedef enum { TINT_NONE, TINT_ICE, TINT_GOLD, TINT_DRIED, TINT_SHADOW } Tint;

/** a palette index as a tint shows it (see game_tints in tools/assets.ts) */
static uint8_t tinted(uint8_t p, Tint tint) {
  switch (tint) {
    case TINT_ICE: return game_tints[0][p];
    case TINT_GOLD: return game_tints[1][p];
    case TINT_SHADOW: return game_tints[2][p];
    case TINT_DRIED: return COL_BLOOD_DARK;
    default: return p;
  }
}

/** paints an image with its top-left corner at (x, y), tinted; index 0 is see-through */
static void spriteTinted(int x, int y, Gfx g, bool hflip, Tint tint) {
  const Image8 *img = gfxImages[g];
  int w = img->width;
  int h = img->height;
  if (x <= -w || x >= TOP_W || y <= -h || y >= TOP_H) return;
  for (int iy = 0; iy < h; iy++) {
    int sy = y + iy;
    if (sy < 0 || sy >= TOP_H) continue;
    const uint8_t *row = img->pixels + iy * w;
    uint32_t *out = &top[sy * SCREENS_STRIDE];
    for (int ix = 0; ix < w; ix++) {
      int sx = x + ix;
      if (sx < 0 || sx >= TOP_W) continue;
      uint8_t p = row[hflip ? w - 1 - ix : ix];
      if (!p) continue;
      out[sx] = game_palette_rgba[tinted(p, tint)];
    }
  }
}

static void sprite(int x, int y, Gfx g, bool hflip) {
  spriteTinted(x, y, g, hflip, TINT_NONE);
}

/** an image centred on (cx, cy), whatever its size */
static void centredTinted(int cx, int cy, Gfx g, bool hflip, Tint tint) {
  const Image8 *img = gfxImages[g];
  spriteTinted(cx - img->width / 2, cy - img->height / 2, g, hflip, tint);
}

static void centred(int cx, int cy, Gfx g, bool hflip) {
  centredTinted(cx, cy, g, hflip, TINT_NONE);
}

/** the warning arrow, turned to point right (0), left (1), down (2) or up (3) */
static void arrow(int x, int y, int facing) {
  const Image8 *img = gfxImages[GFX_ARROW];
  int n = img->width;
  for (int iy = 0; iy < n; iy++)
    for (int ix = 0; ix < n; ix++) {
      // sample the right-pointing arrow, turned
      int u = facing == 0 ? ix : facing == 1 ? n - 1 - ix : facing == 2 ? iy : n - 1 - iy;
      int v = facing < 2 ? iy : ix;
      uint8_t p = img->pixels[v * n + u];
      int sx = x + ix;
      int sy = y + iy;
      if (p && sx >= 0 && sx < TOP_W && sy >= 0 && sy < TOP_H) top[sy * SCREENS_STRIDE + sx] = game_palette_rgba[p];
    }
}

/** a dotted circle outline, for warnings: where a blast or a landing will hit */
static void ring(int cx, int cy, int r, int index) {
  uint32_t c = game_palette_rgba[index];
  int steps = r * 6;
  for (int i = 0; i < steps; i++) {
    // dashes that crawl round, so the ring reads as alive among the sprites
    if (((i + (int)(game.frames >> 1)) & 3) == 3) continue;
    int16_t a = (int16_t)(i * 32768 / steps);
    int x = cx + (fixCos(a) * r >> 12);
    int y = cy + (fixSin(a) * r >> 12);
    for (int t = 0; t < 2; t++) {
      int sx = x + (t ? (fixCos(a) > 0 ? -1 : 1) : 0);
      if (sx >= 0 && sx < TOP_W && y >= 0 && y < TOP_H) top[y * SCREENS_STRIDE + sx] = c;
    }
  }
}

/** a small candy bar, filled to value / max; (x, y, w, h) is its inside, the outline goes round it */
static void bar(int x, int y, int w, int h, int32_t value, int32_t max, int fillIndex, int lightIndex) {
  static const UiScreen screen = { ss_screens, SCREENS_STRIDE, TOP_W, TOP_H };
  UiBarColours c = { game_palette_rgba[fillIndex], game_palette_rgba[lightIndex], game_palette_rgba[COL_UI_PALE],
                     game_palette_rgba[COL_OUTLINE], game_palette_rgba[COL_WHITE] };
  uiBar(&screen, x - 1, y - 1, w + 2, h + 2, value, max, &c);
}

/** an image turned by `angle` and scaled by `scale` (8.8 fixed), centred on (cx, cy) */
static void affineSpriteTinted(int cx, int cy, Gfx g, int16_t angle, int32_t scale, Tint tint) {
  const Image8 *img = gfxImages[g];
  int half = (img->width * scale >> 8) / 2 + 2;
  int32_t c = fixCos(angle);
  int32_t s = fixSin(angle);
  for (int dy = -half; dy < half; dy++) {
    int sy = cy + dy;
    if (sy < 0 || sy >= TOP_H) continue;
    uint32_t *out = &top[sy * SCREENS_STRIDE];
    for (int dx = -half; dx < half; dx++) {
      int sx = cx + dx;
      if (sx < 0 || sx >= TOP_W) continue;
      // screen to texture: turn back by the angle, then shrink by the scale (sampling pixel centres)
      int32_t px = dx * 2 + 1;
      int32_t py = dy * 2 + 1;
      int32_t u = ((px * c + py * s) >> 4) * 128 / scale + img->width * 128;
      int32_t v = ((-px * s + py * c) >> 4) * 128 / scale + img->height * 128;
      if (u < 0 || v < 0) continue;
      u >>= 8;
      v >>= 8;
      if (u >= img->width || v >= img->height) continue;
      uint8_t p = img->pixels[v * img->width + u];
      if (p) out[sx] = game_palette_rgba[tinted(p, tint)];
    }
  }
}

static void affineSprite(int cx, int cy, Gfx g, int16_t angle, int32_t scale) {
  affineSpriteTinted(cx, cy, g, angle, scale, TINT_NONE);
}

/** title text from the background tiles, centred across the screen at a tile row */
static void text(const TileImage *img, int ty) {
  int ox = (TOP_W - img->width * 8) / 2;
  int oy = ty * 8;
  for (int y = 0; y < img->height * 8; y++) {
    int sy = oy + y;
    if (sy < 0 || sy >= TOP_H) continue;
    uint32_t *out = &top[sy * SCREENS_STRIDE];
    for (int x = 0; x < img->width * 8; x++) {
      int sx = ox + x;
      if (sx < 0 || sx >= TOP_W) continue;
      uint16_t tile = img->map[(y >> 3) * img->width + (x >> 3)];
      uint8_t p = bg_tiles[tile * 64 + (y & 7) * 8 + (x & 7)];
      if (p) out[sx] = game_palette_rgba[p];
    }
  }
}

/** an image scaled up by a whole number, centred on (cx, cy); one colour throughout if `shape` isn't 0 */
static void bigImage(const Image8 *img, int cx, int cy, int scale, int shape) {
  int x0 = cx - img->width * scale / 2;
  int y0 = cy - img->height * scale / 2;
  for (int iy = 0; iy < img->height * scale; iy++) {
    int sy = y0 + iy;
    if (sy < 0 || sy >= TOP_H) continue;
    for (int ix = 0; ix < img->width * scale; ix++) {
      int sx = x0 + ix;
      if (sx < 0 || sx >= TOP_W) continue;
      uint8_t p = img->pixels[(iy / scale) * img->width + ix / scale];
      if (p) top[sy * SCREENS_STRIDE + sx] = game_palette_rgba[shape ? shape : p];
    }
  }
}

/** the candydex's top screen: the entry picked, big, bobbing over the floor */
static void renderDex(void) {
  static uint32_t ticks;
  ticks++;
  floorLayer(game.dexPage ? floor_dark_map : floor_map, (int32_t)(ticks / 2), (int32_t)(ticks / 3));
  static const Image8 *const images[ENEMY_KINDS] = {
    [ENEMY_GUMMY] = &img_gummy_cherry_0, [ENEMY_JELLY] = &img_jelly_0,       [ENEMY_BONBON] = &img_bonbon_0,
    [ENEMY_FIZZ] = &img_fizz_0,          [ENEMY_GUMBALL] = &img_gumball_0,   [ENEMY_CORN] = &img_corn_0,
    [ENEMY_SPRINKLE] = &img_sprinkle_0,  [ENEMY_MACARON] = &img_macaron_0,   [ENEMY_CAKE] = &img_cake_0,
    [ENEMY_KING] = &img_king_0,          [ENEMY_FLOSS] = &img_floss_0,       [ENEMY_JAWBREAKER] = &img_jawbreaker_0,
    [ENEMY_LICORICE] = &img_licorice_0,  [ENEMY_BLOWER] = &img_blower_0,       [ENEMY_HUSK] = &img_husk_0,
    [ENEMY_CRAWLER] = &img_crawler_0,    [ENEMY_LURCHER] = &img_lurcher_0,     [ENEMY_WEEPER] = &img_weeper_0,
    [ENEMY_BROOD] = &img_brood_0,        [ENEMY_MITE] = &img_mite_0,           [ENEMY_STALKER] = &img_stalker_0,
    [ENEMY_BUTCHER] = &img_butcher_0,    [ENEMY_SWEETTOOTH] = &img_sweettooth_0,
  };
  EnemyKind kind = (game.dexPage ? DEX_NIGHTMARE_ORDER : DEX_ORDER)[game.dexChoice];
  const Image8 *img = images[kind];
  // about 96 px across, whatever its size
  int scale = 96 / img->width;
  int bob = (int)((fixSin((int16_t)(ticks * 300)) * 4) >> 12);
  // a soft shadow under it
  for (int y = -5; y <= 5; y++)
    for (int x = -44; x <= 44; x++)
      if (x * x * 25 + y * y * 1936 <= 44 * 44 * 25) {
        int sx = TOP_W / 2 + x;
        int sy = TOP_H / 2 + 54 + y;
        top[sy * SCREENS_STRIDE + sx] = game_palette_rgba[game.dexPage ? COL_DARK_FLOOR_SHADOW : COL_FLOOR_SHADOW];
      }
  bool known = (registry.seen >> kind) & 1;
  bigImage(img, TOP_W / 2, TOP_H / 2 + bob, scale, known ? 0 : COL_UI_SOFT);
}

/** darkens the top screen towards its edges (and all over by `light`, out of 256), and zooms in on pip */
static void postEffects(int light, int zoom, bool vignette) {
  static uint8_t shade[TOP_W * TOP_H];
  static bool shadeReady;
  if (!shadeReady) {
    // a soft vignette: full in the middle, a third at the corners
    for (int y = 0; y < TOP_H; y++)
      for (int x = 0; x < TOP_W; x++) {
        float dx = (x - TOP_W / 2.0f) / (TOP_W / 2.0f);
        float dy = (y - TOP_H / 2.0f) / (TOP_H / 2.0f);
        float d = dx * dx * 0.8f + dy * dy;
        float v = d < 0.35f ? 1.0f : 1.0f - (d - 0.35f) * 0.6f;
        shade[y * TOP_W + x] = (uint8_t)((v < 0.3f ? 0.3f : v) * 255);
      }
    shadeReady = true;
  }
  if (zoom != 256) {
    static uint32_t copy[TOP_W * TOP_H];
    for (int y = 0; y < TOP_H; y++)
      for (int x = 0; x < TOP_W; x++) copy[y * TOP_W + x] = top[y * SCREENS_STRIDE + x];
    for (int y = 0; y < TOP_H; y++) {
      int sy = HERO_Y + (y - HERO_Y) * 256 / zoom;
      for (int x = 0; x < TOP_W; x++) {
        int sx = HERO_X + (x - HERO_X) * 256 / zoom;
        top[y * SCREENS_STRIDE + x] = copy[sy * TOP_W + sx];
      }
    }
  }
  if (light >= 256 && !vignette) return;
  for (int y = 0; y < TOP_H; y++) {
    uint32_t *row = &top[y * SCREENS_STRIDE];
    for (int x = 0; x < TOP_W; x++) {
      uint32_t f = (uint32_t)light * (vignette ? shade[y * TOP_W + x] : 255) >> 8;
      uint32_t p = row[x];
      uint32_t r = (p & 0xff) * f >> 8;
      uint32_t g = (p >> 8 & 0xff) * f >> 8;
      uint32_t b = (p >> 16 & 0xff) * f >> 8;
      row[x] = 0xff000000 | b << 16 | g << 8 | r;
    }
  }
}

void renderTop(void) {
  if (game.state == STATE_DEX) {
    renderDex();
    return;
  }
  const Hero *h = &game.hero;
  int32_t camX = FROM_FIX(h->x) - HERO_X;
  int32_t camY = FROM_FIX(h->y) - HERO_Y;
  // the world shudders as the tape stalls
  if (game.transition && game.transition < 90) {
    camX += (int32_t)(game.frames + game.transition) % 3 - 1;
    camY += (int32_t)(game.transition * 7) % 3 - 1;
  }
  bool nightmare = game.phase == 2 && game.state != STATE_WIN;
  floorLayer(nightmare ? floor_dark_map : floor_map, camX, camY);
  // blood on the floor: fresh as the world implodes, dried once the nightmare's settled in
  if (nightmare || game.transition) {
    Tint age = game.transition ? TINT_NONE : TINT_DRIED;
    for (int i = 0; i < MAX_DECALS; i++) {
      const Decal *d = &game.decals[i];
      if (d->alive) centredTinted(FROM_FIX(d->x) - camX, FROM_FIX(d->y) - camY, GFX_SPLAT_0 + d->variant, false, age);
    }
  }

  // back to front: floss and gems on the floor, then enemies, weapons, pops, pellets and pip on top
  for (int i = 0; i < MAX_HAZARDS; i++) {
    const Hazard *z = &game.hazards[i];
    if (!z->alive) continue;
    int zx = FROM_FIX(z->x) - camX;
    int zy = FROM_FIX(z->y) - camY;
    if (z->kind == HAZARD_HANDS) {
      // a shadow while they're coming, then the hands, up and back down
      if (z->life > 30) {
        if (z->life & 4) centred(zx, zy, GFX_MARK, false);
      } else {
        int f = z->life > 24 ? 0 : z->life > 18 ? 1 : z->life > 10 ? 2 : 0;
        centred(zx, zy - 6, GFX_HANDS_0 + f, false);
      }
      continue;
    }
    // they fade out by blinking in their last second
    if (z->life < 60 && (z->life & 4)) continue;
    centred(zx, zy, z->kind == HAZARD_BLOOD ? GFX_SPLAT_0 + i % 3 : GFX_STICKY, false);
  }

  // pip's burning blood, shimmering, and blinking as it dries
  for (int i = 0; i < MAX_PUDDLES; i++) {
    const Puddle *pd = &game.puddles[i];
    if (!pd->alive || (pd->life < 30 && (pd->life & 4))) continue;
    centred(FROM_FIX(pd->x) - camX, FROM_FIX(pd->y) - camY, GFX_POOL_0 + (((game.frames >> 3) + i) & 1), false);
  }

  for (int i = 0; i < MAX_GEMS; i++) {
    const Gem *g = &game.gems[i];
    if (!g->alive) continue;
    // gems bob gently
    int bob = ((game.frames + i * 7) >> 3) & 1;
    centred(FROM_FIX(g->x) - camX, FROM_FIX(g->y) - camY - bob, GFX_GEM_0 + g->size, false);
  }

  for (int i = 0; i < MAX_PICKUPS; i++) {
    const Pickup *p = &game.pickups[i];
    if (!p->alive) continue;
    // they bob, and blink in their last few seconds
    if (p->life < 300 && (p->life & 8)) continue;
    int bob = (game.frames >> 4) & 1;
    centred(FROM_FIX(p->x) - camX, FROM_FIX(p->y) - camY - bob, GFX_PICKUP_0 + p->kind, false);
  }

  bool frozen = game.boosts[BOOST_FREEZE] > 0;
  for (int i = MAX_ENEMIES - 1; i >= 0; i--) {
    const Enemy *e = &game.enemies[i];
    if (!e->alive) continue;
    // where it's drawn from, its middle; warnings nudge it
    int x = FROM_FIX(e->x) - camX;
    int y = FROM_FIX(e->y) - camY;
    // a stalker that's vanished shows only the shadow of where it'll be
    if (e->kind == ENEMY_STALKER && e->mode == LUNGE_GONE) {
      if (e->timer & 4) centred(FROM_FIX(e->tx) - camX, FROM_FIX(e->ty) - camY + 6, GFX_MARK, false);
      continue;
    }
    int frame = ((game.frames >> 4) + i) & 1;
    bool flash = e->flash;
    // warnings: a bonbon shakes and blinks before it charges, corn blinks before it fires
    if (e->kind == ENEMY_BONBON && e->mode == BONBON_WINDUP) {
      x += (e->timer >> 1) & 1 ? 1 : -1;
      flash = flash || (e->timer & 4);
    }
    if (e->kind == ENEMY_CORN && e->timer < 14) flash = flash || (e->timer & 2);
    if ((e->kind == ENEMY_BLOWER || e->kind == ENEMY_WEEPER) && e->timer < 14) flash = flash || (e->timer & 2);
    // the nightmare's warnings: lunging things twitch and flash before they go
    if ((e->kind == ENEMY_LURCHER || e->kind == ENEMY_STALKER || e->kind == ENEMY_BUTCHER || e->kind == ENEMY_SWEETTOOTH) &&
        e->mode == LUNGE_WINDUP) {
      x += (e->timer >> 1) & 1 ? 1 : -1;
      flash = flash || (e->timer & 4);
      // the butcher's cleave: the reach of its blade
      if (e->kind == ENEMY_BUTCHER && !e->aux) ring(x, y, 50, e->timer & 4 ? COL_BLOOD_FRESH : COL_BONE);
    }
    // the sweet tooth rearing up to stomp: it trembles, and the ring is where the shockwave reaches
    if (e->kind == ENEMY_SWEETTOOTH && e->mode == LUNGE_STOMP) {
      x += (e->timer >> 1) & 1 ? 2 : -2;
      y -= 3;
      flash = flash || (e->timer & 4);
      ring(x, y + 3, e->flavour ? STOMP_RADIUS_WILD : STOMP_RADIUS, e->timer & 4 ? COL_BLOOD_FRESH : COL_GLOW);
    }
    if (e->kind == ENEMY_FIZZ && e->mode == FIZZ_ARMED) {
      // the fuse burns faster as it runs down
      flash = flash || (e->timer & (e->timer < 30 ? 2 : 8));
      ring(x, y, 34, e->timer & 4 ? COL_CHERRY : COL_LEMON);
    }
    if (e->kind == ENEMY_MACARON && e->mode == MACARON_AIR) {
      // the landing spot, and the macaron up in the air on its way there
      ring(FROM_FIX(e->tx) - camX, FROM_FIX(e->ty) - camY, 24, COL_GRAPE);
      int t = 40 - e->timer;
      y -= t * (40 - t) / 16;
    }
    Gfx g;
    if (e->kind == ENEMY_GUMMY) g = flash ? GFX_GUMMY_FLASH : GFX_GUMMY_0 + e->flavour * 2 + frame;
    else if (e->kind == ENEMY_JAWBREAKER) g = flash ? GFX_JAWBREAKER_FLASH : GFX_JAWBREAKER_0 + 3 - e->aux;
    else if (e->kind == ENEMY_LICORICE_BODY) g = GFX_LICORICE_BODY;
    else if (e->kind == ENEMY_SWEETTOOTH) g = flash ? GFX_TOOTH_FLASH : e->flavour ? GFX_TOOTH_WILD : GFX_TOOTH_0 + frame;
    else g = enemyGfx[e->kind] + (flash ? 2 : frame);
    centredTinted(x, y, g, FROM_FIX(e->x) > FROM_FIX(h->x), frozen && !flash ? TINT_ICE : TINT_NONE);
  }

  if (game.state != STATE_GAMEOVER) {
    for (int l = 0; l < lollyCount(); l++) {
      int32_t lx, ly;
      lollyPosition(l, &lx, &ly);
      // a flip now and then reads as a twirl
      centred(FROM_FIX(lx) - camX, FROM_FIX(ly) - camY, GFX_LOLLY, (game.frames >> 3) & 1);
    }
  }

  if (game.swirlTime > 0 && game.state != STATE_GAMEOVER) {
    int elapsed = SLASH_FRAMES - game.swirlTime;
    Gfx frame = GFX_SLASH_0 + (elapsed < 3 ? 0 : elapsed < 10 ? 1 : 2);
    int count = swirlCount();
    for (int s = 0; s < count; s++) {
      // the arc sweeps a little as it plays
      int16_t angle = (int16_t)(h->facing + s * 32768 / count - 1200 + elapsed * 170);
      affineSprite(HERO_X, HERO_Y, frame, angle, swirlScale());
    }
  }

  // the shadow pips' echoes of the swirl
  bool shadows = shadowCount() > 0 && game.state != STATE_GAMEOVER && game.state != STATE_WIN;
  if (shadows && shadowSwirl() > 0) {
    int elapsed = SLASH_FRAMES - shadowSwirl();
    Gfx frame = GFX_SLASH_0 + (elapsed < 3 ? 0 : elapsed < 10 ? 1 : 2);
    int count = swirlCount();
    for (int i = 0; i < shadowCount(); i++) {
      int32_t shx, shy;
      shadowPosition(i, &shx, &shy);
      for (int s = 0; s < count; s++) {
        int16_t angle = (int16_t)(h->facing + s * 32768 / count - 1200 + elapsed * 170);
        affineSpriteTinted(FROM_FIX(shx) - camX, FROM_FIX(shy) - camY, frame, angle, swirlScale(), TINT_SHADOW);
      }
    }
  }

  if (game.state == STATE_PLAY) {
    // cold dread's chill round pip, and the banshee wail ringing out
    if (dreadRadius() && (game.frames & 2)) ring(HERO_X, HERO_Y + 3, dreadRadius(), COL_VIOLET);
    if (wailRadius()) ring(HERO_X, HERO_Y, wailRadius(), COL_GLOW);
    // the watching eyes
    for (int i = 0; i < eyeCount(); i++) {
      int32_t ex, ey;
      eyePosition(i, &ex, &ey);
      centred(FROM_FIX(ex) - camX, FROM_FIX(ey) - camY, GFX_EYE, FROM_FIX(ex) < FROM_FIX(h->x));
    }
  }

  // the bone scythe, sweeping round, with a fading afterimage behind it
  int reach = scytheReach();
  if (reach && game.state == STATE_PLAY) {
    // the blade's outer edge sits 23.5 px from the image's centre
    int32_t scale = reach * 256 * 2 / 47;
    for (int k = 2; k >= 1; k--) affineSprite(HERO_X, HERO_Y, GFX_SCYTHE_GHOST, (int16_t)(scytheAngle() - k * 1800), scale);
    affineSprite(HERO_X, HERO_Y, GFX_SCYTHE, scytheAngle(), scale);
  }

  // the haunted teeth, out hunting
  for (int i = 0; i < MAX_BOLTS; i++) {
    const Bolt *t = &game.bolts[i];
    if (t->alive) centred(FROM_FIX(t->x) - camX, FROM_FIX(t->y) - camY, GFX_GHOST_TOOTH, t->vx < 0);
  }

  for (int i = 0; i < MAX_POPS; i++) {
    const Pop *p = &game.pops[i];
    if (!p->alive) continue;
    centred(FROM_FIX(p->x) - camX, FROM_FIX(p->y) - camY, (p->blood ? GFX_BLOODPOP_0 : GFX_POP_0) + p->frame / 4, false);
  }

  for (int i = 0; i < MAX_SHOTS; i++) {
    const Shot *s = &game.shots[i];
    if (!s->alive) continue;
    Gfx g = s->kind == SHOT_BUBBLE ? GFX_BUBBLE : s->kind == SHOT_BLOOD ? GFX_BLOOD_DROP : s->kind == SHOT_TOOTH ? GFX_TOOTH_SHOT : GFX_SHOT;
    centred(FROM_FIX(s->x) - camX, FROM_FIX(s->y) - camY, g, false);
  }

  if (shadows)
    for (int i = 0; i < shadowCount(); i++) {
      int32_t shx, shy;
      shadowPosition(i, &shx, &shy);
      centredTinted(FROM_FIX(shx) - camX, FROM_FIX(shy) - camY, h->moving && (h->walk & 8) ? GFX_HERO_1 : GFX_HERO_0, h->facingLeft, TINT_SHADOW);
    }

  // pip, blinking while invincible and shimmering gold with a star; gone once crashed
  bool blink = h->invincible && (h->invincible & 4);
  if (game.state != STATE_GAMEOVER && !blink) {
    Gfx frame = h->moving && (h->walk & 8) ? GFX_HERO_1 : GFX_HERO_0;
    // in the nightmare pip cries; the tears run as the frames swap
    if (heroCrying() && game.state != STATE_WIN)
      frame = (h->moving ? (h->walk & 8) : ((game.frames + game.transition) & 16)) ? GFX_HERO_CRY_1 : GFX_HERO_CRY_0;
    bool shimmer = game.boosts[BOOST_STAR] && (game.frames & 4);
    centredTinted(HERO_X, HERO_Y, frame, h->facingLeft, shimmer ? TINT_GOLD : TINT_NONE);
  }

  // the boss's health across the top, and each running boost's time down the left
  const Enemy *boss = gameBoss();
  if (boss && game.state != STATE_GAMEOVER) {
    bar(TOP_W / 2 - 100, 8, 200, 6, boss->hp, gameBossMaxHp(), COL_GRAPE, COL_GRAPE_LIGHT);
  }
  int row = 0;
  for (int b = 0; b < BOOSTS; b++) {
    uint16_t left = game.boosts[b];
    if (!left || game.state == STATE_GAMEOVER) continue;
    int y = 4 + row * 26;
    row++;
    // blink as it runs out
    if (left < 120 && (left & 8)) continue;
    sprite(4, y, GFX_PICKUP_0 + boostPickup[b], false);
    bar(30, y + 10, 32, 4, left, game.boostLength[b], COL_LEMON, COL_LEMON_LIGHT);
  }
  if (game.bossWarning && (game.bossWarning & 16) && game.state == STATE_PLAY) text(&text_boss, 10);
  // a stampede's warning: arrows along the edge it'll charge in from
  if (game.stampedeWarning && (game.stampedeWarning & 8) && game.state == STATE_PLAY) {
    int side = game.stampedeSide;
    // arrows point the way the stampede runs: in from its side
    static const int facing[4] = { 0, 1, 2, 3 };
    for (int i = 0; i < 5; i++) {
      if (side < 2) arrow(side == 0 ? 4 : TOP_W - 28, 20 + i * 44, facing[side]);
      else arrow(36 + i * 76, side == 2 ? 4 : TOP_H - 28, facing[side]);
    }
  }

  switch (game.state) {
    case STATE_TITLE: text(&text_logo, 3); break;
    case STATE_PAUSE: text(&text_paused, 4); break;
    case STATE_LEVELUP: text(&text_levelup, 4); break;
    case STATE_GAMEOVER:
      if (game.stateTimer > 20) text(&text_crash, 5);
      break;
    case STATE_WIN:
      // "you win!!" bouncing over the confetti, then sweet dreams
      if (game.stateTimer < WIN_CHEER) text(&text_youwin, 4 + ((game.stateTimer >> 3) & 1));
      else text(&text_dreams, 4);
      break;
    default: break;
  }
  postEffects(transitionLight(), transitionZoom(), nightmare && !game.transition);
}
