/**
 * Renders sweet slasher's sound effects (the sound files in sfx/) into gen/sounds.c, levelled
 * (see games/shared/tools/sounds.ts).
 *
 * Run from the game's directory: bun tools/sounds.ts
 */
import { join } from "node:path";
import type { SoundDefinition } from "murmur-audio";
import { writeSounds } from "../../shared/tools/sounds.ts";
import blink from "./sfx/blink.ts";
import boom from "./sfx/boom.ts";
import bubble from "./sfx/bubble.ts";
import burst from "./sfx/burst.ts";
import cleave from "./sfx/cleave.ts";
import crash from "./sfx/crash.ts";
import dash from "./sfx/dash.ts";
import fuse from "./sfx/fuse.ts";
import gem from "./sfx/gem.ts";
import hands from "./sfx/hands.ts";
import hit from "./sfx/hit.ts";
import hop from "./sfx/hop.ts";
import hurt from "./sfx/hurt.ts";
import levelup from "./sfx/levelup.ts";
import lunge from "./sfx/lunge.ts";
import pop from "./sfx/pop.ts";
import powerup from "./sfx/powerup.ts";
import roar from "./sfx/roar.ts";
import select from "./sfx/select.ts";
import shoot from "./sfx/shoot.ts";
import slash from "./sfx/slash.ts";
import sob from "./sfx/sob.ts";
import splat from "./sfx/splat.ts";
import stampede from "./sfx/stampede.ts";
import start from "./sfx/start.ts";
import warn from "./sfx/warn.ts";
import weep from "./sfx/weep.ts";

// target loudness in LUFS: the effects heard constantly sit lower so a crowd doesn't wear on the ear
const sounds: [SoundDefinition, number][] = [
  [slash, -21],
  [hit, -23],
  [pop, -21],
  [gem, -22],
  [levelup, -17],
  [hurt, -17],
  [crash, -16],
  [select, -20],
  [start, -17],
  [dash, -23],
  [shoot, -22],
  [burst, -19],
  [powerup, -17],
  [fuse, -21],
  [boom, -17],
  [hop, -21],
  [bubble, -22],
  [stampede, -18],
  [splat, -16],
  [sob, -18],
  [lunge, -20],
  [weep, -21],
  [blink, -20],
  [hands, -19],
  [roar, -16],
  [cleave, -18],
  [warn, -17],
];

writeSounds(sounds, join(import.meta.dir, "..", "gen"));
