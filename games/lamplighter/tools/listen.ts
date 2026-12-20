// renders the songs with the shared synth into gen/listen/*.wav and measures them, so they can be
// checked without hearing them. run from the game's directory, after tools/music.ts:
//
//   bun tools/listen.ts               every song
//   bun tools/listen.ts night boss    just these
//   bun tools/listen.ts --stems       and each channel on its own

import { join } from "node:path";
import { listen } from "../../shared/tools/music/listen.ts";
import { SONGS } from "./music/songs/index.ts";

listen(SONGS, join(import.meta.dir, ".."), process.argv.slice(2), () => -1);
