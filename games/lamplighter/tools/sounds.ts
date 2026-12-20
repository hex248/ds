/**
 * Renders lamplighter's sound effects (the sound files in sfx/) into gen/sounds.c, levelled
 * (see games/shared/tools/sounds.ts).
 *
 * Run from the game's directory: bun tools/sounds.ts
 */
import { join } from "node:path";
import type { SoundDefinition } from "murmur-audio";
import { writeSounds } from "../../shared/tools/sounds.ts";
import bump from "./sfx/bump.ts";
import cash from "./sfx/cash.ts";
import dark from "./sfx/dark.ts";
import dawn from "./sfx/dawn.ts";
import ember from "./sfx/ember.ts";
import fade from "./sfx/fade.ts";
import gaze from "./sfx/gaze.ts";
import gust from "./sfx/gust.ts";
import hurt from "./sfx/hurt.ts";
import inhale from "./sfx/inhale.ts";
import light from "./sfx/light.ts";
import low from "./sfx/low.ts";
import pluck from "./sfx/pluck.ts";
import roar from "./sfx/roar.ts";
import rumble from "./sfx/rumble.ts";
import select from "./sfx/select.ts";
import shed from "./sfx/shed.ts";
import start from "./sfx/start.ts";
import strike from "./sfx/strike.ts";
import sweep from "./sfx/sweep.ts";
import warn from "./sfx/warn.ts";

// target loudness in LUFS: the quiet night wants quiet effects, the boss's are louder
const sounds: [SoundDefinition, number][] = [
  [light, -22],
  [pluck, -21],
  [cash, -18],
  [fade, -22],
  [dark, -18],
  [bump, -18],
  [start, -19],
  [select, -21],
  [rumble, -16],
  [roar, -15],
  [warn, -18],
  [sweep, -17],
  [ember, -19],
  [gust, -18],
  [gaze, -20],
  [inhale, -19],
  [strike, -17],
  [shed, -22],
  [hurt, -16],
  [dawn, -16],
  [low, -21],
];

writeSounds(sounds, join(import.meta.dir, "..", "gen"));
