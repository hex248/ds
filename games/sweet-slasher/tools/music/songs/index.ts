import type { Song } from "../../../../shared/tools/music/format.ts";
import candy from "./candy.ts";
import gameover from "./gameover.ts";
import king from "./king.ts";
import nightmare from "./nightmare.ts";
import sweettooth from "./sweettooth.ts";
import title from "./title.ts";
import win from "./win.ts";

/** every song, in the order of the MusicTrack enum generated from it */
export const SONGS: Song[] = [title, candy, king, nightmare, sweettooth, win, gameover];
