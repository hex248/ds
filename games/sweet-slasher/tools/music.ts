// compiles the songs in tools/music/songs into gen/music.{h,c} for the shared synth,
// printing each song's checks. run from the game's directory: bun tools/music.ts

import { join } from "node:path";
import { writeMusic } from "../../shared/tools/music/build.ts";
import { SONGS } from "./music/songs/index.ts";

writeMusic(SONGS, join(import.meta.dir, "..", "gen"));
