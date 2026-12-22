// compiles the event scripts (scripts/*.nks) into bytecode for the game's script vm (source/script.cpp).
//
//   script edith            a script, named for the maps' objects to run
//     face                  the npc running it turns to the player
//     unless met_edith new  jump to a label unless a flag is set (if: when it's set)
//     say "Back again?"     a text box; wrapped into 2-line pages by the font's widths ({name} is the
//                           player's name)
//     end
//   new:
//     say "Oh! You gave me a start."
//     whisper "it wakes beneath the tide"   said with each word's letters reversed (the cloaks)
//     set met_edith
//     end
//
// other commands: clear flag, goto label, wait frames, look who up|down|left|right, walk who dir...
// (and waits for every walk to finish), move who dir... (walks without waiting, alongside the next
// walk), warp map warp-or-spot, hide [who], setvar/addvar var n, ifvar var ==|<|>= n label. flags and
// vars are named; their numbers are generated. who is self (the npc running it), player, or an npc's
// name on the current map.
//
// run script carries on in another script (and doesn't come back). walkto who x y walks to a cell,
// up or down first, then across, and waits.
//
// show who brings on an npc that was hidden, or one placed with hidden: "true". fadeout frames fades to
// black and stays there until fadein frames; both wait for the fade.
//
// pan x y frames moves the view that many pixels off the player (pan 0 0 to come back). shake frames
// rumbles. startle ! who... (or ?) puts the mark over them all at once, with a jump. back who dirs...
// steps slowly backwards, like move. rise "text" plays deepcaller's rising over a black screen, ending
// on the text in the cloaks' speech; sleeper x y leaves its back in the sea there. boss is the battle
// with it: the script carries on win or lose (won label), the party healed after a loss.
// dress who sprite puts someone in another sprite. credits plays the ending over a black screen, and
// doesn't come back: the player wakes up at home. sleeper 0 0 takes its back out of the sea.
//
// music song (or none) plays that instead of the map's own until the script ends, or music map. sting
// name plays one of the short sounds (tools/music/stings.ts) over it.
//
// showmon monster shows a monster's picture, name and types over the field until hidemon.
//
// the party and the bag: heal (the whole party), box (opens the storage box), givemon monster level,
// giveitem item count, and ask "question?" label, which jumps to the label if the answer is no.
//
// trainers (data/trainers.ts): battle trainer starts a battle, and the script carries on after it once
// it's won (or, for a story battle, lost too); beaten trainer label jumps if they've been beaten.
// shop name opens a shop (data/shops.ts).

import { createRequire } from "node:module";
import { ITEMS } from "../data/items.ts";
import { MONSTERS } from "../data/monsters.ts";
import { SHOPS } from "../data/shops.ts";
import { TRAINERS } from "../data/trainers.ts";
import { SONGS } from "./music/songs/index.ts";
import { STINGS } from "./music/stings.ts";

const require = createRequire(import.meta.url);
const ui = require("./bible/ui.cjs");

/** the opcodes, in the order the game's vm numbers them */
export const OPS = [
  "end",
  "say",
  "face",
  "look",
  "walk",
  "set",
  "clear",
  "if",
  "unless",
  "goto",
  "wait",
  "warp",
  "hide",
  "setvar",
  "addvar",
  "ifvar",
  "heal",
  "box",
  "givemon",
  "giveitem",
  "ask",
  "battle",
  "beaten",
  "shop",
  "move",
  "showmon",
  "hidemon",
  "walkto",
  "wildbattle",
  "caught",
  "won",
  "wakehere",
  "ifcandles",
  "iflowtide",
  "show",
  "fadeout",
  "fadein",
  "pan",
  "shake",
  "rise",
  "startle",
  "back",
  "sleeper",
  "boss",
  "dress",
  "credits",
  "ifnight",
  "music",
  "sting",
] as const;
type Op = (typeof OPS)[number];
const op = (name: Op) => OPS.indexOf(name);

export const DIRECTIONS = ["down", "up", "left", "right"] as const;
const COMPARISONS = ["==", "<", ">="];

// flag indices are saved; keep released flags in place and append new ones
const FLAG_ORDER = [
  "badge_filament",
  "chose_starter",
  "deadair_caught",
  "deadair_off",
  "edith_explained",
  "found_route2_heath",
  "found_route2_islet",
  "got_jars",
  "gym_lit_1",
  "gym_lit_2",
  "gym_lit_3",
  "met_father",
  "radio_fixed",
  "seen_fog",
  "shore_done",
  "station_key",
  "transmitter_quiet",
  "badge_vigil",
  "rollcall_caught",
  "rollcall_resting",
  "school_board_known",
  "gil_gave_salves",
  "brine_lower_drained",
  "badge_tide",
  "lighthouse_key",
  "psalmon_caught",
  "psalmon_resting",
  "hagstone_caught",
  "hagstone_resting",
  "lensgeist_caught",
  "lensgeist_resting",
  "keeper_log_read",
  "world_empty",
  "beach_seen",
  "sleeper_beaten",
  "game_finished",
  "morning_after",
  "deepcaller_caught",
  "deepcaller_resting",
];

/** the text box's line width in pixels and its lines per page */
export const TEXT_WIDTH = 212;
export const TEXT_LINES = 2;

/** what the game's font draws (tools/assets.ts): printable ascii and the extra characters */
const FONT_CHARACTERS = /^[\x20-\x7e\né]$/;

export const glyphWidth = (ch: string) => ui.glyph(ch)[0].length + 1;
/** a name as wide as most get: what "{name}" (the player's) is measured as */
const NAME_WIDTH_OF = "Wwwwwwwww";
export const textWidth = (s: string) =>
  [...s.replaceAll("{name}", NAME_WIDTH_OF)].reduce((w, ch) => w + glyphWidth(ch), 0);

/** reverses the letters of each word, leaving punctuation where it was: the cloaks' speech */
export function cipher(sentence: string) {
  return sentence.replace(/[A-Za-z']+/g, (word) => {
    const letters = [...word.replace(/'/g, "")].reverse();
    // keep the capital where it was
    const out = [...word].map((ch) => (ch === "'" ? ch : (letters.shift() as string)));
    if (/[A-Z]/.test(word[0])) out[0] = out[0].toUpperCase();
    for (let i = 1; i < out.length; i++) if (!/[A-Z]/.test(word[i] ?? "")) out[i] = out[i].toLowerCase();
    return out.join("");
  });
}

/** wraps text into pages of lines: "\n" between lines, "\f" between pages */
export function wrap(text: string, where: string) {
  const pages: string[] = [];
  for (const paragraph of text.split("\\p")) {
    const lines: string[] = [];
    for (const forced of paragraph.split("\\n")) {
      let line = "";
      for (const word of forced.trim().split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (textWidth(next) <= TEXT_WIDTH) line = next;
        else {
          if (!line) throw new Error(`${where}: "${word}" is too wide for the text box`);
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    for (let i = 0; i < lines.length; i += TEXT_LINES) pages.push(lines.slice(i, i + TEXT_LINES).join("\n"));
  }
  for (const ch of pages.join("")) if (!FONT_CHARACTERS.test(ch)) throw new Error(`${where}: the font has no "${ch}"`);
  return pages.join("\f");
}

export interface MapRef {
  name: string;
  /** its warps and spots, in the order the game numbers them */
  warps: string[];
  /** its npcs' names */
  actors: string[];
}

export interface Compiled {
  code: number[];
  /** each script's start in the code, by id */
  starts: number[];
  ids: Map<string, number>;
  strings: string[];
  flags: string[];
  vars: string[];
  /** the npc names scripts can refer to, numbered from 2 (0 is the player, 1 self) */
  actors: string[];
}

/** drops a # comment, unless the # is inside quotes */
function uncomment(line: string) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") i++;
    else if (line[i] === '"') quoted = !quoted;
    else if (line[i] === "#" && !quoted) return line.slice(0, i);
  }
  return line;
}

function tokens(line: string) {
  const out: string[] = [];
  for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"|(\S+)/g)) out.push(m[1] !== undefined ? `"${m[1]}` : m[2]);
  return out;
}

export function compile(sources: { file: string; text: string }[], maps: MapRef[], sprites: string[]): Compiled {
  const code: number[] = [];
  const starts: number[] = [];
  const ids = new Map<string, number>();
  const strings: string[] = [];
  const flags = new Set<string>();
  const vars = new Set<string>();
  // first pass: names, so flags and vars get stable numbers (sorted)
  for (const { text } of sources)
    for (const raw of text.split("\n")) {
      const t = tokens(uncomment(raw));
      if (["set", "clear", "if", "unless"].includes(t[0])) flags.add(t[1]);
      if (["setvar", "addvar", "ifvar"].includes(t[0])) vars.add(t[1]);
    }
  const flagList = [...FLAG_ORDER, ...[...flags].filter((flag) => !FLAG_ORDER.includes(flag)).sort()];
  const actorList = [...new Set(maps.flatMap((m) => m.actors))].sort();
  const varList = [...vars].sort();

  const string = (s: string) => {
    const i = strings.indexOf(s);
    return i >= 0 ? i : strings.push(s) - 1;
  };
  const u16 = (v: number) => code.push(v & 0xff, (v >> 8) & 0xff);
  // runs of other scripts, filled in once every script has started
  const runs: { at: number; name: string; where: string }[] = [];

  for (const { file, text } of sources) {
    let labels = new Map<string, number>();
    let fixups: { at: number; label: string; where: string }[] = [];
    const finish = () => {
      for (const f of fixups) {
        const target = labels.get(f.label);
        if (target === undefined) throw new Error(`${f.where}: no label "${f.label}"`);
        code[f.at] = target & 0xff;
        code[f.at + 1] = (target >> 8) & 0xff;
      }
      labels = new Map();
      fixups = [];
    };
    const jump = (label: string, where: string) => {
      fixups.push({ at: code.length, label, where });
      u16(0);
    };
    text.split("\n").forEach((raw, n) => {
      const where = `${file}:${n + 1}`;
      const t = tokens(uncomment(raw));
      if (!t.length) return;
      const [cmd, ...args] = t;
      const dir = (s: string) => {
        const i = DIRECTIONS.indexOf(s as (typeof DIRECTIONS)[number]);
        if (i < 0) throw new Error(`${where}: "${s}" isn't a direction`);
        return i;
      };
      const who = (s: string) => {
        if (s === "player") return 0;
        if (s === "self") return 1;
        const named = actorList.indexOf(s);
        if (named < 0) throw new Error(`${where}: "${s}" isn't self, player or any map's npc`);
        return 2 + named;
      };
      const str = (s: string | undefined) => {
        if (!s?.startsWith('"')) throw new Error(`${where}: expected "text"`);
        return s.slice(1).replace(/\\"/g, '"');
      };
      if (cmd.endsWith(":")) {
        labels.set(cmd.slice(0, -1), code.length);
        return;
      }
      switch (cmd) {
        case "script":
          finish();
          if (ids.has(args[0])) throw new Error(`${where}: script "${args[0]}" is defined twice`);
          ids.set(args[0], starts.length);
          starts.push(code.length);
          return;
        case "say":
        case "whisper": {
          const s = str(args[0]);
          code.push(op("say"));
          u16(string(wrap(cmd === "whisper" ? cipher(s) : s, where)));
          return;
        }
        case "end":
        case "face":
        case "heal":
        case "box":
        case "hidemon":
          code.push(op(cmd));
          return;
        case "hide":
          code.push(op("hide"), who(args[0] ?? "self"));
          return;
        case "show":
          code.push(op("show"), who(args[0]));
          return;
        case "fadeout":
        case "fadein": {
          const frames = Number(args[0]);
          if (!Number.isInteger(frames) || frames < 1 || frames > 255)
            throw new Error(`${where}: bad frames "${args[0]}"`);
          code.push(op(cmd), frames);
          return;
        }
        case "showmon": {
          const monster = Object.keys(MONSTERS).indexOf(args[0]);
          if (monster < 0) throw new Error(`${where}: no monster "${args[0]}"`);
          code.push(op("showmon"), monster);
          return;
        }
        case "look":
          code.push(op("look"), who(args[0]), dir(args[1]));
          return;
        case "walk":
        case "move":
          if (args.length < 2 || args.length > 49) throw new Error(`${where}: ${cmd} takes 1 to 48 steps`);
          code.push(op(cmd), who(args[0]), args.length - 1, ...args.slice(1).map(dir));
          return;
        case "set":
        case "clear":
          code.push(op(cmd));
          u16(flagList.indexOf(args[0]));
          return;
        case "if":
        case "unless":
          code.push(op(cmd));
          u16(flagList.indexOf(args[0]));
          jump(args[1], where);
          return;
        case "goto":
          code.push(op("goto"));
          jump(args[0], where);
          return;
        case "run":
          code.push(op("goto"));
          runs.push({ at: code.length, name: args[0], where });
          u16(0);
          return;
        case "walkto": {
          const [x, y] = [Number(args[1]), Number(args[2])];
          if (!Number.isInteger(x) || !Number.isInteger(y)) throw new Error(`${where}: walkto who x y`);
          code.push(op("walkto"), who(args[0]), x, y);
          return;
        }
        case "wait":
          code.push(op("wait"));
          u16(Number(args[0]));
          return;
        case "warp": {
          const map = maps.findIndex((m) => m.name === args[0]);
          if (map < 0) throw new Error(`${where}: no map "${args[0]}"`);
          const warp = maps[map].warps.indexOf(args[1]);
          if (warp < 0) throw new Error(`${where}: no warp "${args[1]}" in ${args[0]}`);
          code.push(op("warp"), map, warp);
          return;
        }
        case "setvar":
        case "addvar":
          code.push(op(cmd), varList.indexOf(args[0]));
          u16(Number(args[1]) & 0xffff);
          return;
        case "ifvar": {
          const cmp = COMPARISONS.indexOf(args[1]);
          if (cmp < 0) throw new Error(`${where}: "${args[1]}" isn't ==, < or >=`);
          code.push(op("ifvar"), varList.indexOf(args[0]), cmp);
          u16(Number(args[2]) & 0xffff);
          jump(args[3], where);
          return;
        }
        case "givemon": {
          const monster = Object.keys(MONSTERS).indexOf(args[0]);
          if (monster < 0) throw new Error(`${where}: no monster "${args[0]}"`);
          const level = Number(args[1]);
          if (!Number.isInteger(level) || level < 1 || level > 100) throw new Error(`${where}: bad level "${args[1]}"`);
          code.push(op("givemon"), monster, level);
          return;
        }
        case "giveitem": {
          const item = Object.keys(ITEMS).indexOf(args[0]);
          if (item < 0) throw new Error(`${where}: no item "${args[0]}"`);
          code.push(op("giveitem"), item, Number(args[1] ?? 1));
          return;
        }
        case "battle":
        case "beaten": {
          const trainer = Object.keys(TRAINERS).indexOf(args[0]);
          if (trainer < 0) throw new Error(`${where}: no trainer "${args[0]}"`);
          code.push(op(cmd), trainer);
          if (cmd === "beaten") jump(args[1], where);
          return;
        }
        case "wildbattle": {
          const monster = Object.keys(MONSTERS).indexOf(args[0]);
          if (monster < 0) throw new Error(`${where}: no monster "${args[0]}"`);
          const level = Number(args[1]);
          if (!Number.isInteger(level) || level < 1 || level > 100) throw new Error(`${where}: bad level "${args[1]}"`);
          code.push(op("wildbattle"), monster, level);
          return;
        }
        case "pan": {
          const [x, y, frames] = args.map(Number);
          if (![x, y].every((v) => Number.isInteger(v) && Math.abs(v) < 128) || !(frames >= 1 && frames <= 255))
            throw new Error(`${where}: pan x y frames`);
          code.push(op("pan"), x & 0xff, y & 0xff, frames);
          return;
        }
        case "shake": {
          const frames = Number(args[0]);
          if (!Number.isInteger(frames) || frames < 1 || frames > 255)
            throw new Error(`${where}: bad frames "${args[0]}"`);
          code.push(op("shake"), frames);
          return;
        }
        case "rise":
          code.push(op("rise"));
          u16(string(wrap(cipher(str(args[0])), where)));
          return;
        case "startle": {
          const kind = ["!", "?"].indexOf(args[0]);
          if (kind < 0 || args.length < 2) throw new Error(`${where}: startle ! or ?, then who`);
          code.push(op("startle"), kind, args.length - 1, ...args.slice(1).map(who));
          return;
        }
        case "back":
          code.push(op("back"), who(args[0]), args.length - 1, ...args.slice(1).map(dir));
          return;
        case "sleeper":
          code.push(op("sleeper"), Number(args[0]), Number(args[1]));
          return;
        case "boss":
          code.push(op("boss"));
          return;
        case "wakehere":
          code.push(op("wakehere"));
          return;
        case "music": {
          // map is 0, none 1, then the songs
          const song = ["map", "none", ...SONGS.map((s) => s.name)].indexOf(args[0]);
          if (song < 0) throw new Error(`${where}: no song "${args[0]}"`);
          code.push(op("music"), song);
          return;
        }
        case "sting": {
          const sting = Object.keys(STINGS).indexOf(args[0]);
          if (sting < 0) throw new Error(`${where}: no sting "${args[0]}"`);
          code.push(op("sting"), sting);
          return;
        }
        case "credits":
          code.push(op("credits"));
          return;
        case "dress": {
          const sprite = sprites.indexOf(args[1]);
          if (sprite < 0) throw new Error(`${where}: no sprite "${args[1]}"`);
          code.push(op("dress"), who(args[0]), sprite);
          return;
        }
        case "ifcandles":
        case "ifnight":
        case "iflowtide":
        case "caught":
        case "won":
          code.push(op(cmd));
          jump(args[0], where);
          return;
        case "shop": {
          const shop = Object.keys(SHOPS).indexOf(args[0]);
          if (shop < 0) throw new Error(`${where}: no shop "${args[0]}"`);
          code.push(op("shop"), shop);
          return;
        }
        case "ask":
          code.push(op("ask"));
          u16(string(wrap(str(args[0]), where)));
          jump(args[1], where);
          return;
        default:
          throw new Error(`${where}: unknown command "${cmd}"`);
      }
    });
    finish();
  }
  for (const r of runs) {
    const id = ids.get(r.name);
    if (id === undefined) throw new Error(`${r.where}: no script "${r.name}"`);
    code[r.at] = starts[id] & 0xff;
    code[r.at + 1] = (starts[id] >> 8) & 0xff;
  }
  return { code, starts, ids, strings, flags: flagList, vars: varList, actors: actorList };
}
