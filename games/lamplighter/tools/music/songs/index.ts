import type { Song } from "../../../../shared/tools/music/format.ts";
import boss from "./boss.ts";
import dawn from "./dawn.ts";
import gameover from "./gameover.ts";
import night from "./night.ts";
import title from "./title.ts";

/** every song, in the order of the MusicTrack enum generated from it */
export const SONGS: Song[] = [title, night, boss, dawn, gameover];
