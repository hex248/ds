// sweet slasher: the simulation. no drawing happens here.
#include "game.h"

#include <nds.h>
#include <string.h>

#include "audio.h"
#include "save.h"

Game game;

// --- small helpers ----------------------------------------------------------------

static uint32_t rngState = 0x2f6b1c3d;

static uint32_t rng(void) {
  rngState ^= rngState << 13;
  rngState ^= rngState >> 17;
  rngState ^= rngState << 5;
  return rngState;
}

static int rngRange(int n) {
  return (int)(rng() % (uint32_t)n);
}

static int32_t absi(int32_t v) {
  return v < 0 ? -v : v;
}

/** distance in whole pixels between two fixed-point offsets */
static int32_t lengthPx(int32_t dx, int32_t dy) {
  int32_t x = FROM_FIX(dx);
  int32_t y = FROM_FIX(dy);
  return (int32_t)sqrt32((uint32_t)(x * x + y * y));
}

uint32_t seconds(void) {
  return game.frames / 60;
}

// --- upgrades ---------------------------------------------------------------------

static const uint8_t maxLevels[UP_COUNT] = {
  [UP_DAMAGE] = 8, [UP_SPEED] = 6, [UP_SIZE] = 4, [UP_TWIN] = 2, [UP_FEET] = 5, [UP_HEART] = 255, [UP_MAGNET] = 4,
};

uint8_t upgradeMax(Upgrade up) {
  return maxLevels[up];
}

int swirlCount(void) {
  return game.upgrades[UP_TWIN] == 0 ? 1 : game.upgrades[UP_TWIN] == 1 ? 2 : 4;
}

int32_t swirlScale(void) {
  // 1.3x to start, up to 2.1x; past that the arc would leave its 64x64 sprite box
  return 333 + game.upgrades[UP_SIZE] * 51;
}

int16_t swirlDamage(void) {
  // +40% per level, compounding
  int32_t damage = TO_FIX(10);
  for (int i = 0; i < game.upgrades[UP_DAMAGE]; i++) damage = damage * 358 >> 8;
  return (int16_t)FROM_FIX(damage);
}

static uint16_t swirlCooldown(void) {
  int32_t frames = TO_FIX(64);
  for (int i = 0; i < game.upgrades[UP_SPEED]; i++) frames = frames * 218 >> 8;
  frames = FROM_FIX(frames);
  return frames < 20 ? 20 : (uint16_t)frames;
}

static int32_t heroSpeed(void) {
  return 294 + game.upgrades[UP_FEET] * 35;
}

static int32_t magnetRadius(void) {
  return 28 + game.upgrades[UP_MAGNET] * 12;
}

void gameApplyUpgrade(Upgrade up) {
  game.upgrades[up]++;
  if (up == UP_HEART) {
    game.hero.maxHp += 20;
    game.hero.hp = game.hero.maxHp;
  }
  game.hudDirty = true;
}

void gameRollChoices(void) {
  Upgrade pool[UP_COUNT];
  int count = 0;
  for (int i = 0; i < UP_COUNT; i++)
    if (game.upgrades[i] < maxLevels[i]) pool[count++] = (Upgrade)i;
  // shuffle, then take three (the heart is never maxed, so there are always enough)
  for (int i = count - 1; i > 0; i--) {
    int j = rngRange(i + 1);
    Upgrade t = pool[i];
    pool[i] = pool[j];
    pool[j] = t;
  }
  for (int i = 0; i < 3; i++) game.choices[i] = pool[i % count];
  game.choice = 1;
}

// --- spawning ---------------------------------------------------------------------

static void spawnEnemy(EnemyKind kind, int16_t angle, int32_t radius) {
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (e->alive) continue;
    int minutes = (int)seconds() / 60;
    e->alive = true;
    e->kind = kind;
    e->flavour = rngRange(4);
    e->flash = 0;
    e->hitBy = 0;
    e->x = game.hero.x + cosLerp(angle) * radius / 16;
    e->y = game.hero.y + sinLerp(angle) * radius / 16;
    e->hp = kind == ENEMY_GUMMY ? 8 + minutes * 5 : 26 + minutes * 12;
    return;
  }
}

static int aliveEnemies(void) {
  int n = 0;
  for (int i = 0; i < MAX_ENEMIES; i++) n += game.enemies[i].alive;
  return n;
}

static void spawnTick(void) {
  uint32_t s = seconds();
  if (game.spawnTimer > 0) {
    game.spawnTimer--;
    return;
  }
  int interval = 48 - (int)s / 5;
  game.spawnTimer = interval < 10 ? 10 : interval;
  int count = 1 + (int)s / 50;
  int jellyChance = s < 40 ? 0 : 20 + (int)(s - 40) / 10;
  if (jellyChance > 45) jellyChance = 45;
  for (int i = 0; i < count && aliveEnemies() < MAX_ENEMIES; i++) {
    EnemyKind kind = rngRange(100) < jellyChance ? ENEMY_JELLY : ENEMY_GUMMY;
    spawnEnemy(kind, rngRange(32768), 150 + rngRange(24));
  }
  // every minute a ring of gummies closes in
  if (game.state == STATE_PLAY && s > 0 && game.frames % 3600 == 0) {
    for (int i = 0; i < 14; i++) spawnEnemy(ENEMY_GUMMY, i * 32768 / 14, 140);
  }
}

static void dropGem(int32_t x, int32_t y, int16_t value) {
  for (int i = 0; i < MAX_GEMS; i++) {
    Gem *g = &game.gems[i];
    if (g->alive) continue;
    g->alive = true;
    g->x = x;
    g->y = y;
    g->value = value;
    g->size = value >= 10 ? 2 : value >= 4 ? 1 : 0;
    g->pulled = false;
    return;
  }
  // pool full: fold the value into the nearest gem, which grows
  int best = -1;
  int32_t bestDistance = 0x7fffffff;
  for (int i = 0; i < MAX_GEMS; i++) {
    int32_t d = absi(game.gems[i].x - x) + absi(game.gems[i].y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  Gem *g = &game.gems[best];
  g->value += value;
  g->size = g->value >= 10 ? 2 : g->value >= 4 ? 1 : 0;
}

static void addPop(int32_t x, int32_t y) {
  for (int i = 0; i < MAX_POPS; i++) {
    Pop *p = &game.pops[i];
    if (p->alive) continue;
    p->alive = true;
    p->frame = 0;
    p->x = x;
    p->y = y;
    return;
  }
}

// --- state ------------------------------------------------------------------------

void gameReset(GameState state) {
  uint32_t best = game.best;
  memset(&game, 0, sizeof(game));
  game.best = best;
  game.state = state;
  game.level = 1;
  game.xpNext = 7;
  game.hero.hp = game.hero.maxHp = 100;
  game.hero.facing = 0;
  game.swirlCooldown = 30;
  game.spawnTimer = 30;
  game.hudDirty = true;
}

static void levelCheck(void) {
  while (game.xp >= game.xpNext) {
    game.xp -= game.xpNext;
    game.level++;
    game.xpNext = 4 + game.level * 3;
    game.pendingLevels++;
  }
}

static void die(void) {
  addPop(game.hero.x, game.hero.y);
  game.state = STATE_GAMEOVER;
  game.stateTimer = 0;
  game.newBest = seconds() > game.best;
  if (game.newBest) {
    game.best = seconds();
    saveStoreBest(game.best);
  }
  musicStop();
  sfxPlay(SFX_CRASH);
  game.hudDirty = true;
}

// --- update -----------------------------------------------------------------------

static void moveHero(uint32_t held) {
  Hero *h = &game.hero;
  int dx = 0;
  int dy = 0;
  if (game.state == STATE_TITLE) {
    // attract mode: pip wanders a slow loop
    int16_t a = (int16_t)(game.frames * 40);
    dx = cosLerp(a) > 1500 ? 1 : cosLerp(a) < -1500 ? -1 : 0;
    dy = sinLerp(a) > 1500 ? 1 : sinLerp(a) < -1500 ? -1 : 0;
  } else {
    if (held & KEY_LEFT) dx--;
    if (held & KEY_RIGHT) dx++;
    if (held & KEY_UP) dy--;
    if (held & KEY_DOWN) dy++;
  }
  h->moving = dx || dy;
  if (!h->moving) return;
  int32_t speed = heroSpeed();
  if (game.state == STATE_TITLE) speed /= 2;
  if (dx && dy) speed = speed * 181 >> 8;
  h->x += dx * speed;
  h->y += dy * speed;
  h->walk++;
  // libnds angle units with y down: right 0, down 8192, left 16384, up 24576
  static const int16_t facings[3][3] = {
    { 20480, 24576, 28672 },
    { 16384, 0, 0 },
    { 12288, 8192, 4096 },
  };
  h->facing = facings[dy + 1][dx + 1];
  if (dx) h->facingLeft = dx < 0;
}

static void updateSwirl(void) {
  if (game.swirlTime > 0) {
    game.swirlTime--;
    // the arc connects for most of its sweep
    int elapsed = SLASH_FRAMES - game.swirlTime;
    if (elapsed < 2 || elapsed > 10) return;
    int32_t reach = (18 * swirlScale() >> 8) + 7;
    int16_t damage = swirlDamage();
    int count = swirlCount();
    for (int i = 0; i < MAX_ENEMIES; i++) {
      Enemy *e = &game.enemies[i];
      if (!e->alive || e->hitBy == game.swirlSerial) continue;
      int32_t dx = e->x - game.hero.x;
      int32_t dy = e->y - game.hero.y;
      if (absi(dx) > TO_FIX(reach) || absi(dy) > TO_FIX(reach)) continue;
      int32_t d = lengthPx(dx, dy);
      if (d > reach) continue;
      bool hit = d < 6;
      for (int s = 0; s < count && !hit; s++) {
        int16_t a = (int16_t)(game.hero.facing + s * 32768 / count);
        // inside +-85 degrees of this swirl's direction
        int32_t dot = FROM_FIX(dx) * cosLerp(a) + FROM_FIX(dy) * sinLerp(a);
        hit = dot > d * 357;
      }
      if (!hit) continue;
      e->hitBy = game.swirlSerial;
      e->hp -= damage;
      e->flash = 6;
      // knock back, away from pip
      if (d > 0) {
        e->x += dx * 6 / d;
        e->y += dy * 6 / d;
      }
      sfxPlay(SFX_HIT);
      if (e->hp <= 0) {
        e->alive = false;
        game.kills++;
        game.hudDirty = true;
        addPop(e->x, e->y);
        dropGem(e->x, e->y, e->kind == ENEMY_JELLY ? 4 : 1);
        sfxPlay(SFX_POP);
      }
    }
    return;
  }
  if (game.swirlCooldown > 0) {
    game.swirlCooldown--;
    return;
  }
  game.swirlTime = SLASH_FRAMES;
  game.swirlSerial++;
  game.swirlCooldown = swirlCooldown();
  if (game.state == STATE_PLAY) sfxPlay(SFX_SLASH);
}

static void updateEnemies(void) {
  int minutes = (int)seconds() / 60;
  for (int i = 0; i < MAX_ENEMIES; i++) {
    Enemy *e = &game.enemies[i];
    if (!e->alive) continue;
    if (e->flash) e->flash--;
    int32_t dx = game.hero.x - e->x;
    int32_t dy = game.hero.y - e->y;
    // stragglers far behind are moved ahead of pip
    if (absi(dx) > TO_FIX(200) || absi(dy) > TO_FIX(160)) {
      e->x += dx * 2 - dx / 8;
      e->y += dy * 2 - dy / 8;
      continue;
    }
    int32_t d = lengthPx(dx, dy);
    if (d == 0) d = 1;
    int32_t speed = e->kind == ENEMY_GUMMY ? 108 + e->flavour * 6 : 158;
    speed += speed * minutes * 3 / 100;
    if (e->flash) speed /= 3;
    e->x += FROM_FIX(dx) * speed / d;
    e->y += FROM_FIX(dy) * speed / d;
    // touching pip
    if (d < 11 && game.hero.invincible == 0 && game.state == STATE_PLAY) {
      game.hero.hp -= e->kind == ENEMY_GUMMY ? 6 : 10;
      game.hero.invincible = 40;
      game.hudDirty = true;
      sfxPlay(SFX_HURT);
      if (game.hero.hp <= 0) {
        game.hero.hp = 0;
        die();
        return;
      }
    }
  }
  // keep them from stacking: pairs push apart, half the list each frame
  for (int i = game.frames & 1; i < MAX_ENEMIES; i += 2) {
    Enemy *a = &game.enemies[i];
    if (!a->alive) continue;
    for (int j = 0; j < MAX_ENEMIES; j++) {
      Enemy *b = &game.enemies[j];
      if (j == i || !b->alive) continue;
      int32_t dx = a->x - b->x;
      int32_t dy = a->y - b->y;
      if (absi(dx) >= TO_FIX(11) || absi(dy) >= TO_FIX(11)) continue;
      a->x += dx > 0 ? 96 : -96;
      a->y += dy > 0 ? 96 : -96;
    }
  }
}

static void updateGems(void) {
  int32_t radius = magnetRadius();
  for (int i = 0; i < MAX_GEMS; i++) {
    Gem *g = &game.gems[i];
    if (!g->alive) continue;
    int32_t dx = game.hero.x - g->x;
    int32_t dy = game.hero.y - g->y;
    if (absi(dx) > TO_FIX(radius) || absi(dy) > TO_FIX(radius)) {
      if (!g->pulled) continue;
    }
    int32_t d = lengthPx(dx, dy);
    if (d <= radius) g->pulled = true;
    if (!g->pulled) continue;
    if (d < 8) {
      g->alive = false;
      game.xp += g->value;
      game.hudDirty = true;
      sfxPlay(SFX_GEM);
      levelCheck();
      continue;
    }
    int32_t speed = 600;
    g->x += FROM_FIX(dx) * speed / d;
    g->y += FROM_FIX(dy) * speed / d;
  }
}

static void updatePops(void) {
  for (int i = 0; i < MAX_POPS; i++) {
    Pop *p = &game.pops[i];
    if (!p->alive) continue;
    if (++p->frame >= 16) p->alive = false;
  }
}

void gameUpdate(uint32_t held, uint32_t down) {
  (void)down;
  switch (game.state) {
    case STATE_TITLE:
      game.frames++;
      moveHero(held);
      spawnTick();
      updateSwirl();
      updateEnemies();
      updateGems();
      updatePops();
      // the attract mode never levels up
      game.xp = 0;
      game.pendingLevels = 0;
      break;
    case STATE_PLAY:
      game.frames++;
      if (game.frames % 60 == 0) game.hudDirty = true;
      if (game.hero.invincible) game.hero.invincible--;
      moveHero(held);
      spawnTick();
      updateSwirl();
      updateEnemies();
      if (game.state != STATE_PLAY) break;
      updateGems();
      updatePops();
      if (game.pendingLevels > 0) {
        game.state = STATE_LEVELUP;
        gameRollChoices();
        sfxPlay(SFX_LEVELUP);
        game.hudDirty = true;
      }
      break;
    case STATE_GAMEOVER:
      game.stateTimer++;
      updatePops();
      break;
    case STATE_PAUSE:
    case STATE_LEVELUP:
      break;
  }
}
