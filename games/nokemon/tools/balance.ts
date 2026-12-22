// plays the whole story over and over, to see how hard each battle is: the game's battle rules and trainer
// ai (source/battle.cpp), and players who catch, level up, evolve, buy salves, lose and try again. it's
// how the numbers in data/ were tuned. usage: bun tools/balance.ts [runs] [starter]
import { ENCOUNTERS } from "../data/encounters.ts";
import { MONSTERS } from "../data/monsters.ts";
import { type Effect, MOVES, type Move } from "../data/moves.ts";
import { TRAINER_CLASSES, TRAINERS } from "../data/trainers.ts";
import { CHART, type Type } from "../data/types.ts";

const RULE = { whole: true, times: 1.75, rest: 0.5, ...JSON.parse(process.env.RULE ?? "{}") };
const pick = (n: number) => Math.floor(Math.random() * n);
const cube = (id: string, level: number) =>
  level <= 1 ? 0 : Math.floor((MONSTERS[id].growth === "slow" ? 1.25 : 0.8) * level ** 3);

interface Mon {
  id: string;
  level: number;
  exp: number;
  hp: number;
  moves: string[];
  status: "none" | "burn" | "poison" | "paralysis" | "sleep";
  sleep: number;
}
interface Fighter {
  stages: Record<string, number>;
  confusion: number;
}

const base = (m: Mon) => MONSTERS[m.id].base;
const maxHp = (m: Mon) => Math.floor((2 * base(m)[0] * m.level) / 100) + m.level + 10;
const stat = (m: Mon, i: number) => Math.floor((2 * base(m)[i] * m.level) / 100) + 5;
const STAT = { attack: 1, defense: 2, sp_attack: 3, sp_defense: 4, speed: 5 };
const staged = (v: number, s: number) => (s >= 0 ? Math.floor((v * (2 + s)) / 2) : Math.floor((v * 2) / (2 - s)));
const against = (type: Type, target: string) =>
  MONSTERS[target].types.reduce((m, d) => {
    const row = CHART[type];
    return m * (row.double?.includes(d) ? 2 : row.half?.includes(d) ? 0.5 : row.none?.includes(d) ? 0 : 1);
  }, 1);
const fresh = (): Fighter => ({ stages: {}, confusion: 0 });

function make(id: string, level: number): Mon {
  const moves: string[] = [];
  for (const [at, move] of MONSTERS[id].learns) {
    if (at > level || moves.includes(move)) continue;
    moves.push(move);
    if (moves.length > 4) moves.shift();
  }
  const m: Mon = { id, level, exp: cube(id, level), hp: 0, moves, status: "none", sleep: 0 };
  m.hp = maxHp(m);
  return m;
}

/** what a move is worth to a player choosing what to keep */
const worth = (m: Mon, id: string) => {
  const v = MOVES[id];
  if (!v.power) return v.effect?.kind === "heal" ? 45 : 18;
  const stab = MONSTERS[m.id].types.includes(v.type) ? 1.5 : 1;
  const side = v.category === "physical" ? base(m)[1] : base(m)[3];
  return v.power * stab * (side / 80) * ((v.accuracy || 100) / 100);
};

function gain(m: Mon, amount: number) {
  m.exp += amount;
  while (m.level < 100 && m.exp >= cube(m.id, m.level + 1)) {
    const before = maxHp(m);
    m.level++;
    m.hp += m.hp ? maxHp(m) - before : 0;
    learnAt(m);
  }
}
function learnAt(m: Mon) {
  for (const [at, move] of MONSTERS[m.id].learns) {
    if (at !== m.level || m.moves.includes(move)) continue;
    if (m.moves.length < 4) m.moves.push(move);
    else {
      const weakest = m.moves.reduce((a, b) => (worth(m, b) < worth(m, a) ? b : a));
      if (worth(m, move) > worth(m, weakest)) m.moves[m.moves.indexOf(weakest)] = move;
    }
  }
}
function evolve(m: Mon) {
  const next = MONSTERS[m.id].evolves;
  if (!next || m.level < next.level || !m.hp) return;
  const before = maxHp(m);
  m.id = next.into;
  m.hp += maxHp(m) - before;
  m.exp = Math.max(m.exp, cube(m.id, m.level));
  learnAt(m);
}

interface Player {
  party: Mon[];
  money: number;
  salves: number;
  thick: number;
  /** how often it picks its best move, and whether it keeps the party level */
  skill: number;
  shares: boolean;
}

function expected(user: Mon, uf: Fighter, target: Mon, tf: Fighter, move: Move) {
  if (!move.power) return 0;
  const physical = move.category === "physical";
  let attack = staged(stat(user, physical ? 1 : 3), uf.stages[physical ? "attack" : "sp_attack"] ?? 0);
  const defense = Math.max(
    1,
    staged(stat(target, physical ? 2 : 4), tf.stages[physical ? "defense" : "sp_defense"] ?? 0),
  );
  if (physical && user.status === "burn") attack = Math.floor(attack / 2);
  let damage = Math.floor((Math.floor((2 * user.level) / 5 + 2) * move.power * attack) / defense / 50) + 2;
  if (MONSTERS[user.id].types.includes(move.type)) damage = Math.floor(damage * 1.5);
  return Math.floor(damage * against(move.type, target.id));
}

/** one battle. foes come out in order. returns whether the player won */
function battle(p: Player, foes: Mon[], ai: "wild" | "route" | "gym" | "leader"): boolean {
  const lead = () => {
    const able = p.party.filter((m) => m.hp > 0);
    if (!able.length) return null;
    if (!p.shares) return able[0];
    // brings on whoever's behind, if they're not hopeless here
    const low = able.reduce((a, b) => (b.level < a.level ? b : a));
    return low.level >= foes[0].level - 2 ? low : able.reduce((a, b) => (b.level > a.level ? b : a));
  };
  let me = lead();
  if (!me) return false;
  let mine = fresh();
  let foeIndex = 0;
  let foe = foes[0];
  let theirs = fresh();
  let took = new Set([me]);
  let salved = false;
  for (let turn = 0; turn < 300; turn++) {
    const best = (user: Mon, uf: Fighter, target: Mon, tf: Fighter) =>
      user.moves.reduce((a, b) =>
        expected(user, uf, target, tf, MOVES[b]) * (MOVES[b].accuracy || 100) >
        expected(user, uf, target, tf, MOVES[a]) * (MOVES[a].accuracy || 100)
          ? b
          : a,
      );
    // --- the player: heals when it's worth it, swaps out of a hopeless match, or attacks
    let mineMove: string | null =
      Math.random() < p.skill ? best(me, mine, foe, theirs) : me.moves[pick(me.moves.length)];
    const threat = Math.max(...foe.moves.map((m) => expected(foe, theirs, me as Mon, mine, MOVES[m])));
    if (
      ai !== "wild" &&
      me.hp < maxHp(me) * 0.4 &&
      threat >= me.hp * 0.8 &&
      (p.thick || p.salves) &&
      threat < (p.thick ? 60 : 20) * 1.1
    ) {
      const strong = p.thick > 0;
      if (strong) p.thick--;
      else p.salves--;
      me.hp = Math.min(maxHp(me), me.hp + (strong ? 60 : 20));
      mineMove = null;
    } else if (
      ai !== "wild" &&
      p.skill > 0.8 &&
      expected(me, mine, foe, theirs, MOVES[best(me, mine, foe, theirs)]) * 5 < foe.hp
    ) {
      const other = p.party
        .filter((m) => m !== me && m.hp > maxHp(m) * 0.5)
        .map((m) => ({ m, d: expected(m, fresh(), foe, theirs, MOVES[best(m, fresh(), foe, theirs)]) }))
        .sort((a, b) => b.d - a.d)[0];
      if (other && other.d * 3 > foe.hp) {
        me = other.m;
        mine = fresh();
        took.add(me);
        mineMove = null;
      }
    }
    // --- the foe
    let foeMove: string | null = foe.moves[pick(foe.moves.length)];
    if (ai !== "wild") {
      const status = foe.moves.find((m) => MOVES[m].effect?.kind === "status" && !MOVES[m].power);
      if (ai !== "route" && me.status === "none" && status && pick(3) === 0) foeMove = status;
      else if (pick(4))
        foeMove = foe.moves.reduce((a, b) => (score(foe, b, me as Mon) > score(foe, a, me as Mon) ? b : a));
      if (ai === "leader" && !salved && foe.hp * 3 < maxHp(foe)) {
        salved = true;
        foe.hp = Math.min(maxHp(foe), foe.hp + 20);
        foeMove = null;
      }
    }
    const speed = (m: Mon, f: Fighter) => staged(stat(m, 5), f.stages.speed ?? 0) / (m.status === "paralysis" ? 4 : 1);
    const mePriority = mineMove ? (MOVES[mineMove].priority ?? 0) : 9;
    const foePriority = foeMove ? (MOVES[foeMove].priority ?? 0) : 9;
    const first = mePriority !== foePriority ? mePriority > foePriority : speed(me, mine) >= speed(foe, theirs);
    for (const side of first ? [0, 1] : [1, 0]) {
      if (!me.hp || !foe.hp) break;
      if (side === 0 && mineMove) act(me, mine, foe, theirs, MOVES[mineMove]);
      if (side === 1 && foeMove) act(foe, theirs, me, mine, MOVES[foeMove]);
    }
    for (const m of [me, foe])
      if (m.hp && (m.status === "burn" || m.status === "poison"))
        m.hp = Math.max(0, m.hp - Math.max(1, Math.floor(maxHp(m) / 8)));
    if (!foe.hp) {
      const able = [...took].filter((m) => m.hp);
      const total = Math.floor((MONSTERS[foe.id].yield * foe.level) / 7) * (ai === "wild" ? 1 : 1.5);
      if (RULE.whole) {
        // whoever fought gets it all, and the rest of the party a share
        for (const m of p.party)
          if (m.hp) gain(m, Math.max(1, Math.floor(total * RULE.times * (took.has(m) ? 1 : RULE.rest))));
      } else for (const m of able) gain(m, Math.max(1, Math.floor(total / able.length)));
      if (++foeIndex >= foes.length) {
        for (const m of p.party) evolve(m);
        return true;
      }
      foe = foes[foeIndex];
      theirs = fresh();
      took = new Set(me.hp ? [me] : []);
    }
    if (!me.hp) {
      const able = p.party.filter((m) => m.hp);
      if (!able.length) return false;
      me = able.reduce((a, b) => (value(b, foe) > value(a, foe) ? b : a));
      mine = fresh();
      took.add(me);
    }
  }
  return false;
}
const score = (user: Mon, id: string, target: Mon) => {
  const m = MOVES[id];
  return m.power ? m.power * against(m.type, target.id) * (MONSTERS[user.id].types.includes(m.type) ? 1.5 : 1) : 0;
};
/** how good a match someone is: what they do to it against what it does to them */
const value = (m: Mon, foe: Mon) => {
  const out = Math.max(...m.moves.map((v) => expected(m, fresh(), foe, fresh(), MOVES[v]))) / foe.hp;
  const back = Math.max(1, ...foe.moves.map((v) => expected(foe, fresh(), m, fresh(), MOVES[v]))) / m.hp;
  return Math.min(1, out) / back;
};

function act(user: Mon, uf: Fighter, target: Mon, tf: Fighter, move: Move) {
  if (user.status === "sleep") {
    if (--user.sleep > 0) return;
    user.status = "none";
  }
  if (user.status === "paralysis" && pick(4) === 0) return;
  if (uf.confusion && --uf.confusion && pick(2)) {
    user.hp = Math.max(
      0,
      user.hp - (Math.floor((Math.floor((2 * user.level) / 5 + 2) * 40 * stat(user, 1)) / stat(user, 2) / 50) + 2),
    );
    return;
  }
  if (move.accuracy) {
    const s = Math.max(-6, Math.min(6, (uf.stages.accuracy ?? 0) - (tf.stages.evasion ?? 0)));
    if (Math.random() * 100 >= (s >= 0 ? (move.accuracy * (3 + s)) / 3 : (move.accuracy * 3) / (3 - s))) return;
  }
  let damage = 0;
  if (move.power) {
    if (!against(move.type, target.id)) return;
    damage = expected(user, uf, target, tf, move) * (pick(move.keen ? 8 : 16) === 0 ? 2 : 1);
    damage = Math.min(target.hp, Math.max(1, Math.floor((damage * (85 + pick(16))) / 100)));
    target.hp -= damage;
  }
  const e: Effect | undefined = move.effect;
  if (!e || ("chance" in e && e.chance !== undefined && Math.random() * 100 >= e.chance)) return;
  if (e.kind === "status" && target.hp) {
    if (e.status === "confusion") tf.confusion ||= 2 + pick(4);
    else if (target.status === "none") {
      target.status = e.status;
      target.sleep = 2 + pick(4);
    }
  } else if (e.kind === "stat") {
    const f = e.target === "self" ? uf : tf;
    f.stages[e.stat] = Math.max(-6, Math.min(6, (f.stages[e.stat] ?? 0) + e.stages));
  } else if (e.kind === "heal") user.hp = Math.min(maxHp(user), user.hp + Math.floor((maxHp(user) * e.share) / 100));
  else if (e.kind === "drain")
    user.hp = Math.min(maxHp(user), user.hp + Math.max(1, Math.floor((damage * e.share) / 100)));
  else if (e.kind === "recoil") user.hp = Math.max(0, user.hp - Math.max(1, Math.floor((damage * e.share) / 100)));
}

// --- the story ------------------------------------------------------------------------------------------

type Step =
  /** wild battles in a map's grass, by day or night, and how many jars get thrown there */
  | { wild: string; battles: number; catches: number }
  | { trainer: string; heal?: boolean }
  | { boss: string; level: number }
  | { shop: "salve" | "thick" }
  | { gift: "salve" | "thick"; count: number };
const STORY: Step[] = [
  { trainer: "edith_shore" },
  { gift: "salve", count: 2 },
  { wild: "greywash_dunes", battles: 1, catches: 0 },
  { wild: "route1", battles: 3, catches: 1 },
  { trainer: "wren" },
  { wild: "route1", battles: 2, catches: 0 },
  { trainer: "hal", heal: true },
  { trainer: "alma" },
  { wild: "route1", battles: 2, catches: 0 },
  { shop: "salve" },
  { trainer: "pell", heal: true },
  { trainer: "rhys" },
  { trainer: "nell" },
  { trainer: "lizzy", heal: true },
  { boss: "deadair", level: 17 },
  { shop: "salve" },
  { wild: "route2", battles: 3, catches: 1 },
  { trainer: "maud", heal: true },
  { trainer: "bryony" },
  { wild: "route2_bog", battles: 3, catches: 0 },
  { trainer: "amos" },
  { gift: "thick", count: 1 },
  { trainer: "jed" },
  { trainer: "fen" },
  { shop: "thick" },
  { wild: "gravenhurst", battles: 3, catches: 1 },
  { wild: "gravenhurst_school", battles: 3, catches: 0 },
  { boss: "rollcall", level: 22 },
  { trainer: "iris", heal: true },
  { trainer: "rowena" },
  { trainer: "willow", heal: true },
  { shop: "thick" },
  { wild: "route3", battles: 3, catches: 1 },
  { trainer: "ruth", heal: true },
  { trainer: "silas" },
  { gift: "thick", count: 3 },
  { wild: "route3_fossils", battles: 2, catches: 0 },
  { trainer: "ewan" },
  { shop: "thick" },
  { wild: "brinemouth_shallows", battles: 4, catches: 1 },
  { trainer: "nellie", heal: true },
  { trainer: "kit" },
  { trainer: "old_gil", heal: true },
  { shop: "thick" },
  { wild: "route4_dunes", battles: 4, catches: 0 },
  { trainer: "ossie", heal: true },
  { trainer: "netta" },
  { wild: "route4_salt_pools", battles: 2, catches: 1 },
  { boss: "lensgeist", level: 34 },
];

const heal = (p: Player) => {
  for (const m of p.party) {
    m.hp = maxHp(m);
    m.status = "none";
  }
};
function wildFrom(table: string): Mon {
  const slots = ENCOUNTERS[table][Math.random() < 0.6 ? "day" : "night"];
  let at = Math.random() * slots.reduce((n, s) => n + s.weight, 0);
  const slot = slots.find((s) => (at -= s.weight) < 0) ?? slots[0];
  return make(slot.monster, slot.min + pick(slot.max - slot.min + 1));
}
const foesOf = (step: Step) =>
  "trainer" in step
    ? TRAINERS[step.trainer].party.map(([m, l]) => make(m, l))
    : "boss" in step
      ? [make(step.boss, step.level)]
      : [];

interface Seen {
  tries: number;
  runs: number;
  firstTry: number;
  top: number;
  average: number;
  money: number;
  least: number;
}
const STYLES = {
  careful: { skill: 0.97, shares: true },
  typical: { skill: 0.82, shares: true },
  starter: { skill: 0.82, shares: false },
};

function play(starter: string, style: keyof typeof STYLES, seen: Map<string, Seen>) {
  const p: Player = { party: [make(starter, 5)], money: 300, salves: 0, thick: 0, ...STYLES[style] };
  let losses = 0;
  for (const step of STORY) {
    if ("gift" in step) p[step.gift === "salve" ? "salves" : "thick"] += step.count;
    else if ("shop" in step) {
      // a couple of jars first, then half of what's left on salves
      p.money -= Math.min(p.money, 400);
      const price = step.shop === "salve" ? 300 : 700;
      const count = Math.min(5, Math.floor((p.money * 0.6) / price));
      p.money -= count * price;
      p[step.shop === "salve" ? "salves" : "thick"] += count;
    } else if ("wild" in step) {
      heal(p);
      let left = step.catches;
      for (let i = 0; i < step.battles; i++) {
        const found = wildFrom(step.wild);
        const weakest = p.party.reduce((a, b) => (b.level < a.level ? b : a));
        const wanted = p.party.length < 4 ? !p.party.some((m) => m.id === found.id) : found.level > weakest.level + 1;
        if (left && (wanted || i === step.battles - 1) && (p.party.length < 4 || wanted)) {
          left--;
          if (p.party.length < 4) p.party.push(found);
          else if (weakest !== p.party[0]) p.party[p.party.indexOf(weakest)] = found;
          continue;
        }
        if (!battle(p, [found], "wild")) heal(p);
        if (p.party.some((m) => m.hp < maxHp(m) * 0.4)) heal(p);
      }
    } else {
      const name = "trainer" in step ? step.trainer : step.boss;
      if ("boss" in step || step.heal) heal(p);
      const s = seen.get(name) ?? { tries: 0, runs: 0, firstTry: 0, top: 0, average: 0, money: 0, least: 0 };
      seen.set(name, s);
      s.runs++;
      s.top += Math.max(...p.party.map((m) => m.level));
      s.least += Math.min(...p.party.map((m) => m.level));
      s.average += p.party.reduce((n, m) => n + m.level, 0) / p.party.length;
      s.money += p.money;
      const story = "trainer" in step && TRAINERS[step.trainer].story;
      const ai = "boss" in step ? "wild" : TRAINER_CLASSES[TRAINERS[step.trainer].class].ai;
      for (let t = 0; t < 12; t++) {
        s.tries++;
        const won = battle(p, foesOf(step), ai);
        if (won && !t) s.firstTry++;
        if (won || story || "boss" in step) {
          if (won && "trainer" in step)
            p.money += TRAINER_CLASSES[TRAINERS[step.trainer].class].prize * TRAINERS[step.trainer].party.at(-1)![1];
          break;
        }
        losses++;
        heal(p);
      }
      if (story) heal(p);
    }
  }
  return { losses, party: p.party };
}

const runs = Number(process.argv[2] ?? 300);
const STARTERS = process.argv[3] ? [process.argv[3]] : ["mossling", "ashling", "fogling"];
for (const style of Object.keys(STYLES) as (keyof typeof STYLES)[]) {
  const seen = new Map<string, Seen>();
  let losses = 0;
  let end = 0;
  for (const starter of STARTERS)
    for (let i = 0; i < runs; i++) {
      const r = play(starter, style, seen);
      losses += r.losses;
      end += r.party.reduce((n, m) => n + m.level, 0) / r.party.length;
    }
  console.log(
    `\n${style}: ${(losses / runs / STARTERS.length).toFixed(1)} losses a game, party ends at level ${(end / runs / STARTERS.length).toFixed(1)}`,
  );
  console.log("  battle        foes            first try  tries  party least/avg/top  coins");
  for (const [name, s] of seen) {
    const party = TRAINERS[name]?.party.map(([, l]) => l).join(" ") ?? "";
    const n = s.runs;
    console.log(
      `  ${name.padEnd(13)} ${party.padEnd(15)} ${`${Math.round((100 * s.firstTry) / n)}%`.padStart(6)} ${(s.tries / n).toFixed(2).padStart(8)}   ${(s.least / n).toFixed(0).padStart(4)} ${(s.average / n).toFixed(1).padStart(6)} ${(s.top / n).toFixed(0).padStart(4)} ${Math.round(
        s.money / n,
      )
        .toString()
        .padStart(8)}`,
    );
  }
}
