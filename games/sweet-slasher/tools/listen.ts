// renders the songs with the game's own synth (built natively with cc) into
// gen/listen/*.wav and measures them, so they can be checked without hearing
// them. run from the game's directory, after tools/music.ts:
//
//   bun tools/listen.ts               every song
//   bun tools/listen.ts candy king    just these
//   bun tools/listen.ts --stems       and each channel on its own

import { join } from "node:path";
import { listen } from "../../shared/tools/music/listen.ts";
import { SONGS } from "./music/songs/index.ts";

/** the win's chord curdles this far in (WIN_CHEER frames at 60 fps) */
const CURDLE_AT = 210 / 60;

listen(SONGS, join(import.meta.dir, ".."), process.argv.slice(2), (name) => (name === "win" ? CURDLE_AT : -1));
