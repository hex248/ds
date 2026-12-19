// sweet slasher: a tiny survive-the-swarm game for the nintendo ds.
// the top screen is the arena, the touch screen holds stats and upgrade cards.
#include <nds.h>

#include "audio.h"
#include "game.h"
#include "hud.h"
#include "save.h"
#include "top.h"

static void startRun(void) {
  gameReset(STATE_PLAY);
  musicStart();
  musicVolume(60);
  sfxPlay(SFX_START);
}

/** Frames pip can't be hurt after levelling up (2 seconds). */
#define LEVEL_UP_GRACE 120

static void pickUpgrade(int card) {
  gameApplyUpgrade(game.choices[card]);
  sfxPlay(SFX_SELECT);
  game.pendingLevels--;
  if (game.pendingLevels > 0) {
    gameRollChoices();
  } else {
    game.state = STATE_PLAY;
    // a moment to get clear of the crowd before it can bite again
    if (game.hero.invincible < LEVEL_UP_GRACE) game.hero.invincible = LEVEL_UP_GRACE;
    musicVolume(60);
  }
  game.hudDirty = true;
}

static void handleInput(uint32_t down) {
  bool tapped = down & KEY_TOUCH;
  touchPosition touch = { 0 };
  if (tapped) touchRead(&touch);

  switch (game.state) {
    case STATE_TITLE:
      if (tapped || (down & (KEY_START | KEY_A))) startRun();
      break;
    case STATE_PLAY:
      if (down & KEY_START) {
        game.state = STATE_PAUSE;
        musicVolume(20);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_PAUSE:
      if (down & KEY_START) {
        game.state = STATE_PLAY;
        musicVolume(60);
        sfxPlay(SFX_SELECT);
      }
      break;
    case STATE_LEVELUP:
      if (down & KEY_LEFT && game.choice > 0) {
        game.choice--;
        sfxPlay(SFX_SELECT);
      }
      if (down & KEY_RIGHT && game.choice < 2) {
        game.choice++;
        sfxPlay(SFX_SELECT);
      }
      if (down & KEY_A) pickUpgrade(game.choice);
      else if (tapped) {
        int card = hudCardAt(touch.px, touch.py);
        if (card >= 0) pickUpgrade(card);
      }
      break;
    case STATE_GAMEOVER:
      if (game.stateTimer > 60 && (tapped || (down & (KEY_START | KEY_A)))) startRun();
      break;
  }
}

int main(void) {
  topInit();
  hudInit();
  audioInit();

  uint32_t best = saveLoadBest();
  gameReset(STATE_TITLE);
  game.best = best;

  while (1) {
    swiWaitForVBlank();
    oamUpdate(&oamMain);
    bgUpdate();
    audioFrame();

    scanKeys();
    uint32_t down = keysDown();
    uint32_t held = keysHeld();
    handleInput(down);
    gameUpdate(held, down);

    topDraw();
    hudDraw();
  }
}
