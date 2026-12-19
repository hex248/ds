#pragma once

void hudInit(void);
/** redraws the touch screen when something on it changed */
void hudDraw(void);
/** which upgrade card is under a touch point, or -1 */
int hudCardAt(int x, int y);
