# lamplighter

A small arcade game for the site's 3DS XL. An old lamplighter walks a bamboo grove on shrine grounds at night, lighting paper lanterns. Each lantern wakes a hitodama, a little soul-flame, that trails behind him. He guides the line of wisps to a small shrine to put them to rest. A longer line scores far more, but it is also more of the line to trip over. After thirty wisps, the shrine stops taking them.

Like sweet slasher, it's written in portable C and built twice from the same source: a `.3dsx` homebrew rom and standalone WebAssembly for the site.

## Pillars

- **Arcade first.** One-minute runs, a sub-second restart, one number to beat.
- **Movement is the whole game.** It uses the d-pad only, plus start to pause, and plays the same on a 3DS, a keyboard or a controller. Touch is never needed.
- **Greed is visible.** The line behind you is both your score and the thing that kills you.
- **Eerie, not horror.** Moonlit, quiet and folkloric, until the thirty-first wisp.

## Screens

- **Top (400x240):** the playfield, 25x15 tiles of 16px. There is no camera during normal play: the whole maze is the screen.
- **Bottom (320x240):** the HUD:
  - score
  - line length
  - wisps guided (`n/30`)
  - oil gauge
  - lives
  - a map of the explored maze

## Core rules

### Movement

- Grid-locked, 16px tiles.
- The lamplighter keeps walking in his current direction and stops only at a wall.
- Turns are buffered: pressing a direction early takes the next opening that way.
- Reversing is blocked while carrying wisps, so you have to loop round. With an empty line you can reverse freely.

### Lamps and wisps

- Lamps are paper lanterns set into the bamboo walls beside corridors. There are about 10 to 12 per maze.
- Walking past an unlit lamp lights it, and its wisp joins the end of your line.
- Each wisp is tied to its lamp. A lit lamp burns down, and when it goes out, its wisp fades from the line and the wisps behind it close the gap.
- A burnt-out lamp can be relit straight away by walking past it again.
- Wisps give off a faint light, so a long line lights up more of the maze behind you.

### The shrine

- Walking into the shrine cashes in the line for `10 x length²` points.
- The shrine then reappears somewhere far away from you.

### Oil and light

- You can see only within your light radius, around lit lamps, around your wisps and around the shrine.
- Your radius is your oil. It drains steadily, and cashing in refills it, more for a longer line.
- When the oil runs out, the dark takes you.

### Lives

- You have 3 lives, and there are no extra lives.
- You lose a life by:
  - walking into your own line
  - running out of oil
  - being hit during the boss fight
- Losing a life scatters your wisps and refills your oil. You respawn at the shrine (in the boss fight, at the bottom of the arena, briefly safe). Lit lamps keep burning.
- The maze stays the same for the whole run.

### Difficulty

- As the number of wisps guided rises, three things speed up:
  - lamps burn faster
  - oil drains faster
  - the lamplighter walks faster
- Nothing else changes and there are no breaks.

### Maze generation

- A new maze is generated each run. It is braided and asymmetric.
- Braided means few or no dead ends, many loops and every tile reachable. Dead ends are death traps once the line is long.
- Each run is seeded.

### The map

- The bottom-screen map starts empty.
- A corridor appears while it's lit or walked, and fades from the map about 15 seconds after the light leaves it.
- Lamps and the shrine always show.
- He only appears on the map (with his line) while he stands in a lit lantern's light. Elsewhere you have to look at the top screen: the map is for planning, not for steering by.

## The boss

### Trigger and reveal

- The trigger is the 30th wisp guided home. It nods to *hyakumonogatari kaidankai*, the Edo-period telling of ghost stories by candlelight, where something appears when the last candle goes out.
- On that cash-in, the shrine doesn't take the wisps and the music cuts out.
- The camera pans up past the top of the bamboo. Every wisp you ever sent home has fused into one huge, many-eyed flame.
- The lamplighter trembles and turns to his scared sprite, and the boss track starts.

### Arena

- The camera settles with the boss filling the top third of the top screen.
- The bamboo burns back to a smaller arena below it, about 25x10, newly generated and still braided.

### Defeat: deliveries and dawn

- **Dawn meter:** a single meter, 0 to 100%, is shown as the sky warming on the bottom screen. It rises slowly on its own, so surviving alone gets you there in about four minutes. Deliveries push it further.
- **Shed wisps:** the boss sheds wisps onto the arena as it attacks. Walk into them to add them to your line. They aren't tied to lamps, so they don't fade once collected. Uncollected ones fade after a few seconds.
- **Deliveries:** walking a line into a **lit lamp** fires the lamp's light at the boss. That adds `length² x 0.4%` to the dawn meter, `20 x length²` to the score, and refills oil as a cash-in does (there's no shrine in the fight).
- **Lamps:** lamps in the arena don't wake wisps. They're delivery points, and walking past relights them.
- **Win:** when the meter is full, dawn breaks.
- **Teaching:** until the first delivery lands, a prompt along the bottom of the top screen says what to do ("GATHER THE FALLEN WISPS", then "LEAD THEM INTO A LIT LANTERN", then "THE LIGHT BRINGS DAWN SOONER"). The bottom screen keeps a short reminder.
- **Grace:** no attacks for the first 6 seconds, and the first ember volley never lands on or beside him.

### Attacks

Attacks unlock in phases by the dawn meter, so each one is learned on its own first.

| Phase | Adds | What it does |
| --- | --- | --- |
| 0 to 33% | **Sweeping arm** | A row or column glows as a warning, then an arm of wisps sweeps along it. Being hit costs a life. |
| | **Ember rain** | Shadows mark tiles, then flames land on them. One landing on you costs a life; burning, they block the way like walls. |
| 33 to 66% | **Snuff** | It blows, and every lamp in one region goes out, so there are fewer delivery points. |
| | **Cold gaze** | A slow searchlight cone sweeps the arena. Standing in it drains oil fast. |
| 66 to 100% | **Inhale** | The wind pulls towards the boss: walking up is quicker, walking down slower, and shed wisps are drawn back up sooner. Your controls are never taken. |

### Endings

- **Losing every life** in the fight is a normal game over, and your score stands.
- **Dawn** is the win:
  - The wisps scatter, finally at rest, and the sun comes up.
  - The final score includes a victory bonus.
  - The cart sends a `dawn` event to the site. A few wisps fly out of the handheld's screen, the lid slowly closes, and the cartridge ejects back to the shelf (see Site integration).

## Save

- A tag
- The best score
- Whether dawn has ever been seen
- The fastest dawn time, in seconds

Once you've seen dawn, the title screen changes subtly: a wisp rests by the moon and the horizon is a little warmer. The bottom screen shows the fastest dawn.

## Art

The direction is **paper lantern folklore**: storybook woodblock colours, red paper lanterns, ink outlines and cute rather than scary spirits. The mood of the night comes from darkness and light pools.

### Palette

The palette is Japanese Woodblock by Polyducks (Lospec), 12 colours:

| | | | | | |
| --- | --- | --- | --- | --- | --- |
| `#2b2821` ink | `#624c3c` bark | `#d9ac8b` blush | `#e3cfb4` paper | `#243d5c` night | `#5d7275` mist |
| `#5c8b93` teal | `#b1a58d` stone | `#b03a48` lantern red | `#d4804d` glow | `#e0c872` flame | `#3e6958` bamboo |

### Rules

- **Ink outlines:** use `#2b2821` (or `#243d5c` in the darkest scenes), never pure black.
- **Characters:** flat fills with one shade step per material, and no dithering.
- **Dithering:** only for the light falloff, mist and large surfaces.
- **Ground:** goes from ink to bark to stone to paper as the light rises.
- **Bamboo walls:** stay cool, going from ink to night to bamboo to teal, so walls and floor stay distinct inside a light pool.
- **Light:** pools are soft and round, tinted flame or glow. The darkness is ink and night.
- **Motifs:** keep them generic and respectful: lanterns, a hokora shrine, stepping stones, bamboo. Don't copy specific yokai designs from the references.

### Sprites

All sprites are drawn in codixel.

| Sprite | Size | Notes |
| --- | --- | --- |
| Lamplighter | 16x16 | An old man, stooped, with a long pole and a flame at its tip. Walk cycles for 4 directions, plus a scared variant (trembling) for the boss. |
| Hitodama wisp | about 10x12 | A soul-flame with a tail and a faint face. 2 to 3 flicker frames. |
| Paper lantern | 16x16 | Set into the wall. Variants: unlit, lit (burn level shown by the brightness of its glow) and burnt out. |
| Hokora shrine | 16x16 | Idle glow. |
| Bamboo wall tiles | 16x16 | Top and front face variants, joined automatically from the maze. |
| The boss | 400x about 60 visible | A mass of cold flame and eyes, drawn procedurally in C (render.c): a wavy bright lower edge, tongues of flame rising into the sky, eleven eyes that follow the lamplighter. |
| Cart label | | |

The style mockups and references from planning were scratch work and are not kept in the repo. The reference screenshots are all rights reserved and aren't for shipping.

## Audio

- **Night track:** low-key and slightly eerie, with soft pentatonic plucks (koto- and shamisen-like), a low drone and crickets.
- **Wisps:** each wisp joining the line adds a note, rising with the line's length, so a long line becomes a chord. Cashing in resolves it.
- **Boss track:** the same palette, intensified. It's faster, with taiko-like drums and a dissonant layer, so it feels like the night has turned on you.
- **Stings:** a reveal sting (music cut, then a swell), a dawn sting and a game-over sting.
- **Tooling:** built with the shared runtime synth and the music compiler (see below).

## Site integration

### Neutral native ABI

Every native cart implements the same `game_*` contract (`games/shared/source/cart.h`), and `src/emu/native-worker.ts` calls it by name, so any later cart just works.

### Events per cart

Each cart maps its own event codes in its `CartSpec.events`, so lamplighter's `dawn` (code 1) can't trigger sweet slasher's ending. Each cart's `skipWord` typed while it runs jumps to its win (`game_skip_to_win`): `daybreak` for lamplighter.

### Dawn sequence

`src/scene/dawn.ts`, on the `dawn` event:

1. Seven wisps rise out of the top screen into the room and fade.
2. The lid slowly closes, and the screens go dark.
3. The cartridge ejects back to the shelf.

### Shared code

The generic pieces live in `games/shared/`, and both games build from there:

- `source/`: the cart contract (`cart.h`) and the synth
- `platform/3ds/`: the 3DS platform (`main.c`) and its make rules (`cart.mk`)
- `cart.sh`: the build both games' `build.sh` end with
- `tools/`: the PNG encoder, the vendored codixel, the 5x7 font, the murmur sound writer, and the music compiler, format, helpers, builder and listener

`fixed.h` stays with sweet slasher; lamplighter doesn't use fixed point.

### Shelf entry

- Lamplighter has an entry in `BUILT_IN` in `src/main.ts`.
- Its build outputs are `public/carts/lamplighter.{3dsx,wasm,png}`.

## Layout

```
games/lamplighter/
  build.sh
  platform/3ds/Makefile    includes ../shared/platform/3ds/cart.mk
  source/                  core, game, maze, boss, light, draw, render, hud, audio
  tools/                   palette, sprites, tiles, assets, sounds (sfx/), music (music/songs/), listen
```

## Tuning

As built; tune by playing.

| Value | Start | Ramp |
| --- | --- | --- |
| Walk speed | 4 tiles/s | Up to 6.5 tiles/s by the 30th wisp |
| Lamp burn time | 22 s | Down to 11 s |
| Oil, full to empty | 30 s | Down to 18 s |
| Oil refill on cash-in | 40% + 6% per wisp | |
| Light radius | 28 to 72 px | Scales with oil |
| Wisp glow radius | 22 px | |
| Score | `10 x n²` | |
| Boss trigger | 30 wisps guided | |
| Dawn from time alone | about 4 min | |
| Dawn per delivery | `n²` x 0.4% | |

## Scope

The estimate is about 2 to 3k lines of C, plus tools. The boss is the biggest single piece.

## Milestones

1. Neutral ABI, per-cart events and `games/shared` extraction, with sweet slasher still building and playing.
2. Lamplighter scaffold: build script, a blank cart on the shelf, input and both screens.
3. Maze generator, movement with buffered turns, the line, lamps and the shrine.
4. Light and darkness, oil, lives, scoring, the ramp and the explored map.
5. Art pass in the chosen style.
6. Audio: the night track, the wisp chord and the stings.
7. The boss: reveal, arena, dawn meter, five attacks and the dawn ending.
8. The site's dawn sequence: wisps leave the screen, the lid closes, the cart ejects.
9. Save, title, pause and game over, and the cart label.
