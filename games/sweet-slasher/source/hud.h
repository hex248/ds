#pragma once

void hudInit(void);
/** redraws the touch screen into ss_screens if anything on it changed */
void hudDraw(void);
/** forces the next hudDraw to redraw, after the game state was replaced */
void hudInvalidate(void);
/** the upgrade card at a touch screen point, or -1 */
int hudCardAt(int x, int y);
/** true if a touch on the title page is on its candydex button */
int hudTitleDexAt(int x, int y);
/** the title's way straight into the nightmare, at a bottom screen point (only once it's been reached) */
int hudTitleNightmareAt(int x, int y);
/** the candydex entry at a touch point, HUD_DEX_BACK for the back button, or -1 */
#define HUD_DEX_BACK -2
/** the tab to the nightmare's page, once it's been reached */
#define HUD_DEX_PAGE -3
int hudDexAt(int x, int y);
