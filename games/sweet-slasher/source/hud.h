#pragma once

void hudInit(void);
/** redraws the touch screen into ss_screens if anything on it changed */
void hudDraw(void);
/** forces the next hudDraw to redraw, after the game state was replaced */
void hudInvalidate(void);
/** the upgrade card at a touch screen point, or -1 */
int hudCardAt(int x, int y);
