# nokémon

A small monster-collecting RPG for the site's GBA SP: no pokémon, not pokémon. A kid from a misty marsh village gets their first monster from a retired researcher, beats three gyms and collects a dex of 64 original monsters. All the while, figures in purple cloaks stand where they shouldn't, mumbling backwards. After the third badge, the gym leader puts on a cloak, the world empties, and everyone is waiting at the beach.

Unlike the other carts it's a real `.gba` ROM, written in C++ on Butano. It runs in the site's mGBA core, on real hardware and on flashcarts.

## Pillars

- **The genre, done small and well.** One region, four party slots, 64 monsters, 3 to 5 hours, no padding.
- **Eerie, not horror.** Fog, abandoned places, backwards whispers and wrong-feeling NPCs, ending in relief and silliness, not gore.
- **The mystery is in the world, not the text.** The cloaks are never explained until the beach. Players who pay attention can decode them.
- **Real GBA, pushed hard.** 240x160, hardware palettes and layers, but denser art than the gen 3 games: 96x96 battle sprites, painted backdrops, hardware light and fog.

## Story

### Setup

- The player names themselves at the start (up to 10 letters). They're a boy (the protagonist sprite is fixed, the name isn't). Monsters can't be nicknamed.
- **Hollowmere**, the hometown, is a misty marsh village. The player lives there with his father. A retired researcher lives at the marsh edge.
- **Edith**, the researcher, meets the player on the boardwalk outside her house and offers a choice of three starters in the fog, then walks them down to **Greywash Shore** for their first battle against her old Palowl. The beach is learned early so the finale returns somewhere familiar.
- During that battle Edith mentions the tide has been "strange lately", and a cloaked figure stands far down the beach. It's the first one the player sees.

### The cloaks

- NPCs in purple cloaks with their faces in the shadow of their hoods appear throughout the game.
- **Escalation:** one or two before the first gym, more after each badge, and more at night. Some stand where no one should: on a roof, behind a fence, facing a wall.
- **Speech:** real sentences with the letters of each word reversed, e.g. "it wakes beneath the tide" becomes "ti sekaw htaeneb eht edit". Every cloaked line has a real source sentence in the script, so the whole thing is decodable. Abandoned places hold half-decoded notes.
- **The why (never stated outright):** the sea monster calls to people in their sleep. The cloaks are its doing, which is why no one remembers anything at the end.
- **Placements:** Greywash is the first sighting; the Hollowmere figure appears on the way home. After the Filament Badge, a figure listens at Wirefield's station. After the Vigil Badge, figures appear by Gravenhurst's graves and Brinemouth's quay, with more in the dark on the substation roof, behind the Route 2 hedge and at the school eaves. After the Tide Badge, night clusters gather by the churchyard, quay and Greywash dunes. Shopkeepers and townsfolk stay where they are until the finale.
- **Notes:** the radio station office pairs one reversed phrase with its plain reading. An exercise book in the old school links the voices to sleep, a salt-stained note in the drowned chapel links them to the tide, and the lighthouse keeper's last entry says someone ashore began to answer. None is needed to proceed.

### The finale

1. After losing, the third gym leader (Brinemouth, Water) gives the Tide Badge and asks the player to read the last page of the keeper's log. When they return, he admits he has been answering the voice, puts on a cloak and laughs maniacally: "Meet me at the beach..."
2. The player passes out. Fade to black, fade back in.
3. Every NPC in the game is gone. The magic lanterns and the shops are self-service, so the player can still heal and buy before going to the beach. At home, his father's chair is empty, with a cold cup of tea on the table. Each town has one thing left where its owner stood: a spade, a pair of boots, a spilled basket and his father's slippers.
4. At Greywash Shore, everyone is gathered, some cloaked, some not, his father among the uncloaked. Closest to the water stands the gym leader, hood down, still laughing.
5. After a few seconds the screen shakes and rumbles. The giant red sea monster (#64, Water/Dark) rises from the water and roars.
6. Every uncloaked NPC jumps with a `!`, then backs away slowly so as not to alarm it, until they're all gone. Only his father stays: he backs off too, but stops at the edge of the beach.
7. The leader calls the player forward. The player walks to the monster on their own. On the way, his father shouts "No! [name], don't do it!" The leader shouts "LET THE BATTLE COMMENCE!!!"
8. **The boss battle** (see below).
9. On defeat it screams and sinks back into the water. The cloaked NPCs get `?` marks and look around. "WHY AM I WEARING THIS???" They take their cloaks off, revealing their normal clothes, and everyone walks home happy.
10. The ending music starts: the player dances with their party (up to four), then the credits roll.

- **Losing the boss battle:** a fade, then the player wakes on the beach with a healed party, and the skippable cutscene leads straight back into the battle.
- **Post-game:** the monster is calm and can be found and caught at the beach.

## World

### Map

- A loop in the south and north, with the hometown and the beach together in the south.

```
            [Wirefield]---Route 2---[Gravenhurst]
                |                        |
             Route 1                  Route 3
                |                        |
           [Hollowmere]              [Brinemouth]
                |                        |
        [Greywash Shore]===Route 4 (coast)===
```

- Route 4, the coastal route from Brinemouth back to the beach, is cut off by a "high tide" that never seems to go out, until the story needs it to. With no field moves, all gating is by story, NPCs and badge checks.

### Places

| Place | What it is | Gym | Abandoned place |
| --- | --- | --- | --- |
| Hollowmere | Hometown. Marsh, fog, boardwalks, the researcher's house | | |
| Greywash Shore | Grey sand, a shipwreck, rock pools | | Abandoned lighthouse |
| Wirefield | A town round an old radio tower | Electric | Radio station that broadcasts the cloaks' whispers |
| Gravenhurst | A chapel and graveyard town on a hill | Ghost | Boarded-up school |
| Brinemouth | Cliffside fishing village | Water (the leader turns) | Drowned chapel, only reachable at low tide |

Rare monsters that never evolve live only in the abandoned places.

### Scale

From measured gen 3 maps (research notes):

- Metatiles are 16x16, and the screen shows 15x10.
- Towns are about 24x20 to 40x32, routes 20 to 24 wide and 40 to 80 long, interiors about 13x10 to 13x16.
- The total is about 40 to 50 maps, most of them interiors.
- Outdoor maps join at their edges and scroll seamlessly. Buildings and caves use warps.

### Day and night

- The in-game clock runs at 1 real minute = 1 game hour, so a day is 24 minutes. It starts at 08:00 and is saved.
- Dusk and dawn shift the palettes gradually. Night uses darker pre-made palettes, with hardware windows giving light pools around lamps and lanterns.
- Some monsters appear only at night, and more cloaks are out at night.

## Monsters

### Roster

- 64 original monsters, numbered for the dex.
- 12 three-stage lines (36), including the three starters, each a slightly eerie marsh creature:
  - a lantern-tailed newt (Fire)
  - a fog-frog (Water)
  - a moss-backed mole (Grass)
- 11 two-stage lines (22).
- 6 that never evolve: the sea monster (#64) and the abandoned places' rarities.
- Evolution is linear and by level only, and can't be stopped. It happens after the battle where the monster reaches its level: the field dims, fog rolls in over the monster until only its silhouette shows, the outline twitches and grows, its eye glint goes out and a new one appears somewhere else, then the fog thins away from the new form. One line: "The fog lifts. [old] is [new] now."
- The draft roster (names, types, lines, where they live, concepts and dex entries) is in the gallery, section 9.
- Names are original pokémon-style portmanteaus.
- Every monster gets a short, eerie dex entry.

### Types

There are 12: Normal, Fire, Water, Grass, Electric, Ground, Rock, Flying, Bug, Poison, Ghost and Dark. The chart follows the familiar logic, trimmed to these 12, with effectiveness at 2x, 0.5x and 0x.

### Stats and moves

- **Stats:** HP, Attack, Defense, Sp. Attack, Sp. Defense and Speed, from base stats plus level. There are no IVs, EVs, natures, abilities or held items.
- **Physical or special:** set per move.
- **Moves:** up to 4 each, learned by level. A move has a type, power, accuracy, PP, priority and effect, and a line or two on what it does (`about` in `data/moves.ts`). A monster that already knows four opens the learning screen (`learn_screen` in `source/screens.h`), after Gen 3's: all five moves, starting on the new one, with the type, kind, power, accuracy, PP and description of whichever is pointed at.
- **Status:** burn, poison, paralysis, sleep and confusion. There's no freeze, as there's no Ice type.
- **Catching:** with monster jars, using the gen 3 style formula (catch rate, HP left, status).
- **Experience:** two growth curves (fast and slow), with 1.75 times gen 3's yield. Everyone who fought gets all of it, and the rest of the standing party half, so nobody needs to grind or train one at a time.

## Systems

- **Party of 4,** with a storage box reached from any magic lantern.
- **Magic lanterns** heal the party (the healing machine). They're fixtures found in every town, Hollowmere included, never items the player obtains. **Monster jars** catch monsters.
- **Shops** sell salves, jars, status cures and the repellent: a counter clerk and a buy and sell list in the dark UI style.
- **Money:** a trainer's prize is their class's base times their last monster's level. Losing a battle costs nothing: you're sent back to the last magic lantern you used with the party healed. A new game starts with 300.
- **Trainers** spot you within 4 tiles along their facing line: a `!` pops, they walk up, speak and battle. Beaten, they say one line and never battle again; there are no rematches, and you can't run from them. In battle their front sprite (about 64x64) slides in, then out as they send out their monster.
- **Trainer AI** is tiered: route trainers pick the best-damage move with some randomness; gym trainers also use a status move when the target has none; leaders also switch out a monster facing a 2x weakness and use one salve.
- **Wild encounters** happen in tall grass, the shore's dune grass and its rock pools (open sand is safe), from per-route tables with day and night slots. Each area has one or two monsters that only come out at night.
- **The dex** records seen and caught monsters, with their entries.
- **Difficulty:** slightly harder than gen 3. The game is short, so it needs little grinding, but trainers and leaders switch out and use status moves.
- **Level curve:** the leaders' aces are 12, 26 and 37, Route 4 goes up to 36, and Deepcaller is 40. A typical party averages about 11, 23 and 31 at the gyms and reaches Deepcaller at about 38. From Route 2 on, trainers bring evolved monsters and often three, as raising levels alone barely matters when parties keep pace.
- **Difficulty targets:** checked with `bun tools/balance.ts [runs] [starter]`, which plays the whole story as three kinds of player. A typical one should win most route battles first time, though not all, beat a leader first time in about half of games (less with the starter that's weak to them) and lose about 8 battles a game.

## Gyms

| Town | Type | Leader | Gym idea |
| --- | --- | --- | --- |
| Wirefield | Electric | **Lizzy** | A dark substation. Switches power up sections of the room, revealing trainers who wait in the dark (hardware windows). |
| Gravenhurst | Ghost | **Willow** (he/him) | A candlelit chapel. Light candles to see the path. Some trainers only appear in candlelight. |
| Brinemouth | Water | **Old Gil** | Tide pools that flood and drain with switches, and sliding on wet planks. |

Old Gil is the Brinemouth harbourmaster and everyone's grandad, which is what makes his turn hurt.

## The boss battle

- The giant red sea monster is Water/Dark, #64.
- **Design (approved):** the Sleeper, a face the size of a whale, half out of the water with its eyes shut, a finned frill at each side and a lure shaped like a magic lantern (`tools/bible/deepcaller.cjs`). It talks in its sleep, and people dream along with it. The lamp flares to warn of Red Tide and goes out for Submerge; its eyes open at 33%, when it starts using The Call.
- **Layout:** the whole party (up to 4) stands in a row of back sprites along the bottom. The monster fills the top of the screen as a background-layer painting, so it can be far bigger than any sprite. It sways and breathes using the scroll registers and per-scanline effects.
- **Turns:** each party member is told what to do (B goes back to the one before), they act in order, then the monster makes one big move. The message box and menus slide over the party's lower half only while they're in use; whoever is choosing hops up.
- **Actions:** Fight, Bag, Brace (halves what it takes this round) and Run (refused). An item uses its monster's turn; jars don't work until the post-game.
- **Moves:**

| Move | What it does |
| --- | --- |
| Riptide | A wave across the whole party, its main attack. |
| Deep Roar | Lowers every party member's Attack and Sp. Attack. The screen shakes. |
| Submerge | It sinks out of sight and can't be hit for a turn, then surfaces with a strong hit on one target. |
| Red Tide | It glows red for a turn as a warning. The next turn is a huge hit unless it's interrupted by enough damage. |
| Undertow | Drags one party member under. They miss their next turn and take damage over time until it's broken. |
| The Call | Its last-phase move: one party member is "called" (confused, and may hit an ally), as a nod to the cloaks. |

- **Phases:** Red Tide is added at 66% HP and The Call at 33%.
- **Numbers** (`source/boss.cpp`): level 40, 1250 HP against a party of four and less against fewer. Red Tide breaks at 9% of its HP in one round, Undertow's grip at 5% (or after two rounds). It can be burned or poisoned (2% a round) but not paralysed or confused, it's already asleep, and its stats fall two stages at most. Simulated with random fully evolved parties of four played sensibly: about 40% of tries win at level 34 with six salves, 60% at 37 (about where a typical party arrives) and hardly any if careless.
- **No experience** is given for it, as the ending follows straight on.

## Characters

| Character | Notes |
| --- | --- |
| Player | Brown hair with a cowlick, tan skin, green t-shirt with a leather strap across it, blue jeans, red trainers, a red wristband. |
| Father | Lives with the player in Hollowmere. The only uncloaked NPC who stays at the beach in the finale. |
| Edith | The retired researcher. An old woman, sharp and kind, living at the marsh edge in Hollowmere. |
| Gym leaders | See Gyms. Willow is a young verger: late twenties, tall and thin, pale, dark hair tied back, a long black cassock-like coat with a high collar, a ring of old iron keys at his belt, a lit taper in one hand; gentle and soft-spoken, a little too calm. Old Gil is a grandad fisherman: seventies, broad and weathered, a white beard, a navy fisherman's jumper with elbow patches, yellow oilskin trousers and boots, a knitted cap, a pipe he never lights; a big laugh and big hands. |
| Cloaked figures | Purple cloak, hood up, face in shadow. One generic sprite, plus one for the hood-down third leader. |
| Townsfolk | Dressed on the player's body (`tools/bible/people.cjs`). Milestone 5's: the villager, the clerk, the guard and four townsfolk. Milestone 6 adds a vicar (Gravenhurst), the kid who guards the school, a fishwife and the lighthouse keeper's widow (Brinemouth). |

## Art

### Direction

Darker and eerier than the gen 3 games, with denser detail on the same 240x160 screen.

- **Palette:** a custom master palette. Ramps are hue-shifted: cold bases, shadows shifted to purple or navy, warm accents only for light sources.
- **Reserved colours:** cloak purple and sea monster red appear nowhere else, so they always read as the mystery.
- **Areas:** one cold colour family per area, with a single warm accent.
- **Outlines:** dark navy-purple, never pure black. Characters are outlined; backgrounds mostly aren't.
- **Dithering:** only at band edges and for fog or light falloff.
- **Darkest shades:** at least 2 steps apart (out of 31) to avoid banding.

### Sizes

| Asset | Size | Notes |
| --- | --- | --- |
| Overworld people | 16x32 | 4 directions, a 3-frame walk |
| Battle monsters | 96x96, 16 colours | Front, plus a smaller back sprite. 2 idle frames. |
| Sea monster | A full-width background layer | Animated with scroll and per-scanline effects |
| Player battle back | about 64x64 | Throw animation |
| Player portrait | about 64x80 | Name entry and intro |
| Ending dance | 64x96, traced; the party's 96x96 fronts | Four poses to a beat, with the party |
| Battle backdrops | 240x~100, unique tiles | Painted per area, day and night |
| Maps | Painted whole, every tree and patch of ground unique, cut into 8x8 tiles | 14 banks of 15 colours shared by a family of maps |

### Pipeline

- **Gen 3 pokémon is the benchmark.** Wherever a matching gen 3 asset exists (trainer back animations, battle sprites, overworld sprites, tilesets, UI), study it first. Match its proportions, poses, composition, timing and pixel craft; never copy its designs. These references, like all study images, stay out of the repo.
- All art is made with codixel in TypeScript tools (`tools/`). The tools write indexed BMPs plus Butano's JSON files into `gen/`.
- **Maps are painted, not tiled.** There's no artist's time to save by repeating tiles, so every map is painted as one picture from its shapes: each tree, house, fence post, reed and floorboard is drawn from its own seed. The only limits are the hardware's: what's on screen is streamed into video memory, and each 8x8 tile uses one of the family's 14 colour banks.
- Monsters start from web references used only for inspiration (real animals, folklore, objects). Each one is drawn, pixelated and approved one by one.
- Reference images and mockups are scratch work and are not kept in the repo.
- Hard human poses (the battle back sprite, portraits, the trainers' battle portraits) are traced from our own posed 3D figure: Blender's CC0 base mesh, rigged, dressed and posed through baku, rendered with a flat region pass, a lit pass and per-pixel depth, then reduced to the sprite grid and finished by hand.

### Monster design rules

These come from studying gen 3 sprites, Digimon and a few darker monster games. The study images are kept outside the repo and are never traced.

- **Size by stage** in the 96x96 frame. Gen 3's 37, 48 and 62 px in 64 become:
  - **Stage 1:** about 56px. Round and compact, a head about as big as the body, a grounded pose, at most one protrusion.
  - **Stage 2:** about 72px. It stands up or lengthens, the head shrinks and joints show. The awkward, gangly middle.
  - **Stage 3:** about 90px and breaking the frame. Angular, with spikes, blades or wings to the edges and a dynamic 3/4 pose.
  - **Two-stage lines** jump from about 56 to 88px.
  - **Middle stages** can shrink or lose limbs (a cocoon or shell) to sell the transformation.
- **Colour:** 15 colours plus transparency per sprite:
  - a main ramp of 3 to 4 hue-shifted steps
  - a secondary ramp of 2 to 3 steps
  - a 2-step accent
  - the outline
  - an eye highlight
  - one hot accent

  Stage 1 uses about 12 colours, the final stage the full 15.
- **Light and outline:** the light comes from the top left, with very little dither. The outline is selective: the darkest local ramp colour on the lit side, the dark navy-purple outline on the shadow side and where it meets the ground. Interior lines use the darkest ramp colour.
- **Eyes:** big, low and glinting at stage 1; smaller and narrower with brows at stage 2; small, high and angled at stage 3. One glint pixel changes the mood.
- **Identity across a line:** at least two of these carry through every stage:
  - the main hue and the accent's place on the body
  - one motif that grows (one fin becomes a crest)
  - the body plan
- **Type** shows through shape and colour:
  - **Fire:** flames at the tips, upward triangles.
  - **Water:** smooth and rounded, fins, pale belly.
  - **Grass:** leaves attached to the body.
  - **Rock:** blocky, with seams.
  - **Ghost and Dark:** low-luminance purples and greys, ragged lower edges.
  - **Bug:** banded segments, wide and short.
- **The eerie recipe**, used on most of the roster to some degree:
  - one **subtraction**: a missing eye, a hollow, a limb that doesn't connect
  - one **wrong detail**: a too-wide mouth, a stitched seam, a drooping hem
  - about 15% darker overall
  - one tiny saturated accent of 2 to 20 pixels
- **Simplicity:** pokémon-level simplicity, never Digimon's density. At most 1 or 2 "gear" details per monster (a strap, a bolt, a bandage).
- **Front sprites face the player head-on.** Paired features (eyes, limbs) stay the same size. Faking a turn by scaling one side looks wrong at this size.
- **Back sprites:** must show the defining feature from behind.
- **Checks per monster:**
  - The silhouette reads at 1x as a flat blob, distinct from its neighbours in the dex.
  - It's checked side by side against the study set, so it doesn't resemble an existing monster.
- **Line arcs:** some lines turn more sinister as they evolve, from cute to wrong to elegant, like Cassette Beasts' ghost sheep line or Digimon's Keramon line.

### Title screen

Fog rolls over Greywash Shore at night, with a faint red glow under the water that you only notice on second look. (`source/title.cpp`, painted by `tools/bible/title.cjs`.) The lighthouse's beam comes round every ten seconds. It's a second painting, of what the light shows (haze, the name in full light, cloaked figures on the sand), blended in through a window shaped like the beam. The cartridge label is the same scene.

### UI

Dark minimal: near-black panels, thin bone-coloured frames, one accent colour and a custom variable-width pixel font. The text box takes 2 lines.

## Audio

- **The style is eerie**, chosen over a melodic classic one after hearing both: a worn music box, drones, static and long gaps, everywhere in the game. It ships as GBA modules.
- **One tune runs through it:** Hollowmere's (a c d c a, g f d). Deepcaller's theme is that tune backwards, as the cloaks' speech is.
- **How they're made:** songs are text (`tools/music/songs`) in the format the other games here share (`games/shared/tools/music`), whose compiler checks key, range, chord tones and loop seams. `tools/music/voices.ts` synthesises the instruments as small samples and `tools/music/xm.ts` writes the modules, which Butano plays through Maxmod: 16 channels at most, echoes included. `tools/music/record.sh` builds a jukebox cart and records it through the emulator, to hear and measure what the console plays.
- **Songs:** `title` (the opening menu and Edith's introduction), `hollowmere`, `road` and `night` (every route, by the clock), `wirefield`, `gravenhurst`, `brinemouth`, `greywash`, `abandoned` (the station, the school, the drowned chapel, the lighthouse), `battle`, `trainer`, `leader`, `empty` (everywhere, once the world has emptied), `sleeper` and `awake` (Deepcaller, before and after its eyes open) and `dance` (the ending).
- **Stings:** `caught`, `level_up`, `evolved`, `reveal` (Gil in the cloak), `roar` and `rumble`, from `tools/music/stings.ts`, over the music. Kept round and soft: nothing distorted.
- **In the game** (`source/music.cpp`): a map's `music` property says what plays there (the `MUSIC` table in `tools/shapes.ts`); rooms carry on their town's. A change fades the old song out first; battles cut straight in. Scripts can take over with `music` and `sting`.
- **Cost:** the music mixes in under a third of the console's time in ordinary play, and adds about 1.6 MB to the cart, with the effects and cries.
- **Sound effects:** `tools/music/effects.ts`, from the same instruments, played by `source/sfx.cpp`. Every menu and screen calls `sfx::menu_keys` as it updates.
- **Cries:** `tools/music/cries.ts` works out all 64. The first type picks the instrument, base stats set how low and long it is, and a line shares its notes. The one-offs have their own, and Deepcaller's is its roar. All are filtered soft and levelled alike. They play as a monster comes out, at the end of an evolution, in the dex, and slowed down for a faint.

## Tech

- **Engine:** Butano (pinned version, vendored like the mGBA core), C++, on the existing `devkitpro/devkitarm` docker image plus Python 3 for Butano's asset tools.
- **Map authoring:** the Tiled editor, with shapes rather than tiles. A map is `maps/*.tmx` on the 16 px grid with two object layers, `shapes` (what's painted) and `objects` (what the game runs), and a locked image layer showing the painting (`gen/previews/<map>.png`, written by `bun tools/assets.ts`; `<map>-walk.png` tints how each cell behaves, for checking).
  - **Shapes** (`tools/paint/scene.ts`): `forest` (rectangle or polygon, packed with trees, solid), `water` and `land` (polygons; land cuts islands out of water), `path` (a polyline with a `width` in px, corners rounded off, or a polygon), `tall_grass` (`kind` heather: dusky clumps, brown-olive with a little muted mauve, some gone over, a little bracken, for the heath), `reeds`, `boardwalk` (`kind` bog: a plank-wide walkway of weathered boards on piles, its shadow on the water), the moor's `heath` (brown-olive ground with clumps of heather and bracken, thinning out into the grass round it in ragged clumps), `bog` (peat-dark water, tea-brown at its edges, grey sky in its ripples, sodden ground round it; `pool` true: a pool in cut-over peat or cotton grass), `peat` (cut-over ground, cut out of the bog), `cotton_grass` (wet moss with white tufts, cut out of the bog: the map's `pool_encounters`), `sunken` (a polyline through cell centres: broken planks a hand under the bog, walkable and hard to see), `bridge` (a rectangle of timber over water, grey old planks and pale new ones, railed on both sides, walkable), `hedge` (a polyline through cell centres, straight runs, joining wherever hedges meet: a laid hedge, solid), `wall` (the same, a dry-stone wall: coursed gritstone, its coping seen from above), `gate` (a point in a gap in a hedge: its two posts; in a hedge running down the map, `leaf` "dx,dy" swings the gate back open into that diagonal neighbour, solid; in one running across, `hedge` across and `shut` true close it across the gap, solid), `steps` (a rectangle of stone steps set into a bank or up through a gap in a cliff), `bank` (a rectangle: a grassy bank, its lip lit, its face going dark to the foot and broken by gritstone outcrops, its ends falling away into the grass, solid), the coast's `sand` (grey, wet at the tide line, with a strandline of weed and shell), `sea` (water with surf: a foam line and lace in the `surf` ramp's three colours, which the field cycles so the foam laps), `dune_grass` (marram in clumps: wild monsters, like tall grass), `rock_pool` (a shelf of worn slabs and pools: the map's `pool_encounters`), `gravel`, `pines` (a forest of coastal pines), `cliff` (a rock face of upright slabs, `lip` grass or sand), `wreck`, `lighthouse` (`door`, `height`), the town's `radio_tower` (a steel lattice, `height`) and `wire` (a polyline through cell centres: a pole at each point, two sagging wires between), `ledge` (along a row; `kind` peat: a cut peat bank, heather on its lip and its face in dark layers), `fence` (a polyline through cell centres, straight runs), `house` (a rectangle with `style` home (weatherboard, shutters, slate), lab (stone blocks, tiles, a drainpipe), shut (bare planks, boarded up, mossy), shop (painted boards, a hanging sign with a jar on it), substation (concrete, a hazard stripe, a steel door with a bolt on it, insulators on the roof) or station (dark slate blocks, unlit, an aerial); `door` and `windows` columns, kept inside its walls), points for `tree`, `dead_tree`, `pine`, `lantern`, `signpost`, `rock`, `stump`, `gorse`, `yew` (a churchyard yew, nearly black, in drooping tiers), `standing_stone` (about two and a half cells tall on a slight rise, lichened, a ring of white pebbles round it), `turf` (a stack of drying peat), `gravestone` (worn and leaning, some crosses), `oak` (a hedgerow oak), and indoors `room` and `furniture` (below). `solid` and `walk` rectangles override how cells behave.
  - **Interiors** (`tools/paint/rooms.ts`, `furniture.ts`): a `room` is a back wall two tiles high, a floor and a front edge, with `doors` (columns on its front edge), `openings` (doorways through the back wall to a room authored before it, whose front row its wall covers) and `windows` (columns, fog outside, light falling on the floor). Each room has its own `wall` (plaster, wallpaper with a `paper` pattern of stripe, sprig, damask or trellis, timber panelling, stone, brick, breeze-block concrete or glazed tile) in a `wall_tint`, a `dado` below a rail (panelling, tile or paint, `dado_tint`), a `floor` (boards in a wood: oak, pine, grey or dark; flagstones, tiles, checkered or sheet linoleum, carpet with a small figure, or concrete) in a `floor_tint`, the `trim` wood of its skirting and cornice, and `damp` (stains, rising damp, peeling). The light comes from the top left: the floor is shadowed under the back wall and into the corners, and the side and front walls' tops frame it. `furniture` is a footprint in whole cells with an `item`, drawn in the 3/4 view (a lit top, a shaded front, outlined, a shadow cast down and to the right) and upward from its footprint, over the back wall when it stands against it; what's above its footprint goes over the actors. On the floor (solid): bed, table, chair, armchair, sofa, broken_chair, shelf, bookcase, shop_shelf, record_shelves, specimens, hearth, range, stove, sink, cupboard, wardrobe, dresser, desk, filing_cabinet, lamp, plant (fern, rubber, palm, ivy, spike, dead, herb), counter, crate (or a box), barrel, workbench, radio, radio_desk, microphone, mixing_desk, transmitter, microscope, bench, piano, transformer, switchgear, railing and switch (a fuse box); tables, counters, desks, workbenches and the consoles are counters. Walked over: rug (rag, oriental, runner), mat, papers, cables, hazard (painted floor stripes), stairs_up and stairs_down (a warp on the cell). On the back wall, leaving the wall's cells as they are: window (a `view` of fog, or the glow of a room beyond, `curtains`), picture (marsh, sea or portrait, `crooked`), clock, notice_board, map, pegboard, cable_tray, marks (the tide pencilled up the wall) and cobweb. A `partition` is an inner wall down a column, its top seen from above and its end facing you, with `doors` rows. Pieces take a `wood` or `tint` and, where it fits, `set` (what's on a table, desk or counter), `facing`, `kind`, `lit`, `stack`, `open`, `cloth`, `pot` and `rise`.
  - **Painting** (`tools/paint/`): in world pixels, so maps that join paint identical pixels where they meet. Terrain first (grass in broad dithered patches with tufts, clustered pale flowers, stones and toadstools near the trees; worn paths with a darker rim and creeping grass; water with a bank lip, depth, ripples and lily pads; mud at the shore; a shaded forest floor), then everything standing, in order of its feet. Whatever is above the top of a thing's footprint row goes on the over layer, so you walk behind it, and anything nearer clears the over layer where it draws. Edges are made organic by testing each shape a little off from each pixel, by smooth noise. Trees stand on a jittered grid inside forests (willows and alders, each its own size, lean, crown and colours), with undergrowth along the edges; tall grass is packed sedge in four rows a cell, the front row on the over layer.
  - **Behaviour** comes from the same shapes: a cell is water, tall grass, a pool (rock pools, cotton grass) or forest when half of it is, things are solid in their footprint, and ledges, fences, hedges, bridges, sunken planks, houses, furniture and the overrides set their cells.
  - **Objects:** `warp` (`to` map, `dest` warp there, `exit` direction: the player arrives one step out of the destination's cell; `locked` flag: a locked door, solid until the flag is set, with a sign on its cell to say so), `npc` (`sprite`, `facing`, `move` still/look/wander, `script`, `show_if`/`hide_if` flags, `trainer` and its `sight` in cells, 4 by default), `sign` (`script`, also used for anything you can look at), `trigger` (an area, `script`, `unless` flag), `spot` (somewhere only scripts warp to, `facing`), `light` (a glow at night), `dark` (an area in the dark `unless` a flag is set: a switch lit it), `start` (where a new game begins).
  - **Map properties:** `display` (the arrival popup's name; interiors have none), `indoor` (true for interiors: lit, no fog), `border` (forest, water or void past the map's edges), `encounters`, `pool_encounters` (the rock pools' table), `backdrop` (where its battles are fought: marsh, the default, shore, town or substation; the substation is indoors, so the time of day doesn't tint it), and `north`/`south`/`west`/`east` as "map offset", where offset is the other map's first column or row in this one. Connections must be mutual; the tools check.
- **Maps in the game:** `tools/maps.ts` places the outdoor maps in one world by their connections and paints each with an 8-tile margin, its neighbours' shapes included. A family of maps (every outdoor map; each interior on its own) shares one palette of 14 banks; `tools/canvas.ts` plans the banks (tiles with the same colours are pooled, then rounds of giving each pool the bank that draws it best and letting each bank pick the 15 colours that draw its pools best), and cuts each layer into 4bpp tiles (repeats merged) and cells, written to `gen/data` as binary. `source/canvas_bg.cpp` streams a layer into a fixed 704-tile ring as the camera moves: each world tile has its own slot (world column mod 32, row mod 22), so a connected map loads the same tiles into the same slots and crossing an edge is seamless. The two layers and their palette live as long as the field (Butano frees video memory a frame late); a warp to another family just changes the colours. Behaviours: walk, solid, water, grass, ledge_down, counter. Ledges are hopped down two tiles.
- **Layers:** ground bg (priority 3), fog bg and actors (2), over bg (1), ui bg and sprites (0). Background video memory: the two map layers take 22 KB each, then the fog, the ui and the four maps. Actors sort by their feet (`z = -(feet y)`). The fog is a 4bpp 128 px periodic pattern blended at 3/8 and drifting east; lights are blended glow sprites behind the actors.
- **Events:** NPCs, trainers, signs and triggers run scripts (`scripts/*.nks`, compiled by `tools/script.ts`): `say`, `whisper` (the cipher), `face`, `look`, `walk` (waits for every walk), `move` (doesn't wait: two people walk together), `walkto` (to a cell, up or down first), `set`/`clear`/`if`/`unless` flags, `setvar`/`addvar`/`ifvar`, `goto`, `run` (carries on in another script), `wait`, `warp` (to a warp or a spot), `hide`, `showmon`/`hidemon` (a monster's card over the field), `end`. Who walks, looks or hides is `self`, `player`, or an npc by its name on the current map, so a scene can carry on across maps: a walk off a map's edge crosses into the next, where an npc of the same name picks up the rest of the steps. The compiler wraps text into 2-line pages by the font's real widths (212 px a line) and numbers flags and variables. The empty world is one flag that hides every townsperson.
- **Time:** the clock counts a game minute every 60 frames, from 08:00. Full night is 20:00 to 05:00, with dusk from 18:00 and dawn until 07:00. Every palette that shows the time (the outdoor maps', the characters', the fog's) has night colours made by the tools (darker towards navy, pale colours greyed, lights unchanged), and the game blends towards them in 16 steps. Interiors stay lit.
- **Text:** a variable-width font, with the cipher applied by the script compiler from each line's source sentence. It's a Butano sprite font generated from the bible's glyphs (`gen/include/nk_font.h`): the widths start at the space, the sheet at `!`. Extra characters (so far `é`) follow ASCII 126.
- **Sprite layers:** actors keep sprite priority 3 and sort by their feet (`z = -(feet y)`); the UI is on priority 0. Text sprites' z order is an `int8_t` in Butano, so UI z orders stay small.
- **Save:** SRAM, two slots with a checksum (`source/save.cpp`), written alternately so a save cut off half way leaves the other one whole. A slot holds the whole game state (`source/state.h`): the clock, flags, variables, where the player stands, the party, the box, the bag, money, the repellent's steps and the dex's seen and caught. The state is kept trivially copyable for this (plain arrays and bit sets, not `bn::bitset`, which points at its own storage). A save of another size is from another version and isn't read. With a save, the game boots to Continue or New game.
- **Game data:** `data/*.ts` (types and their chart, moves, monsters, items, wild encounter tables, trainers and their classes, shops) is the one source; `tools/data.ts` checks it and generates `nk_data.h/.cpp`. A map picks its wild monsters with an `encounters` property.
- **Battle** (`source/battle.cpp`): a turn is worked out at once into a list of events (lines of text, hp draining, lunges, blinks, faints, send-outs, experience, the jar), which then play in order, so the rules and the display stay apart. Gen 3's formulas, trimmed to our stats: damage (STAB 1.5x, crits 1 in 16 or 1 in 8 for keen moves, 85 to 100% spread, burn halves physical attack), stat stages from -6 to 6, accuracy and evasion stages, turn order by priority then speed (paralysis quarters it), running away, experience (yield x level / 4, half as much again from trainers: all of it to everyone who was out, half to the rest of the standing party, who only tell the level they end up at), the two growth curves, and catching (catch rate, hp left and status, with up to 3 wobbles). Sleep lasts 1 to 4 turns, confusion 1 to 4 and hits itself half the time, burn and poison take 1/8 a turn. With no pp left, a monster struggles. A fourth move asks which to forget. Losing every monster sends the player back to the last magic lantern they used (home, before any) with the party healed.
- **Trainer battles:** the trainer's portrait slides in where their monster will stand, then aside as it comes out; each next monster comes out once a turn has played. Trainers' monsters can't be caught or run from and give half as much experience again. A leader heals once below a third of its hp, and may call back a monster facing a 2x weakness for one that isn't. A trainer can have a line (`mid`) said once, when one of its monsters is first down to half its hp: their portrait steps in front of it to say it (Edith's warning about the tide). People are dressed on the player's body (`tools/bible/people.cjs`): a costume recolours it, swaps the head and draws its own things on top (hats, bags, a net), so everyone gets front, back and side views with walking frames. All of milestone 5's people are drawn: the birdwatcher, the moth catcher, the rambler, the lineworker, Lizzy, the father, the villager, the clerk, the guard and four townsfolk (a: a beanie and work jacket, b: headphones, c: a child, shorter, d: an old man in a long coat). The build fails if a trainer's sprite isn't drawn. Trainers' battle portraits are 64x96, the whole figure as gen 3 shows a trainer (three 64x32 strips, `source/portrait.h`), standing in front of the foe's pad with their feet just above the message box (the screen above the pad is too short for them). They're traced from the 3D figure: `tools/figure/dress.js` re-dresses it per character (recoloured zones for sleeves and shorts, simple meshes on bones for hats, hair, beards, bags and things held), `trainer.js` gives it gen 3's proportions (thicker limbs, a bigger head; a child's shorter), poses it and frames it by its feet, and `tools/bible/trainers.cjs` traces it in the character's ramps and draws the face by hand on projected landmarks. All six are drawn: Alma, Wren, Hal, the lineworker, Lizzy and Edith (whose portrait the intro uses too). Edith's round glasses traced as dark sockets at this size, so her portrait has none. Monsters without approved art borrow a starter's (`tools/monsters.ts`). All 20 of milestone 5's monsters have approved art: each is drawn in `tools/bible/<id>.cjs` (exporting `<id>` and `<id>Back`), which `tools/monsters.ts` picks up by itself. Each line's sheet is on the bible's Monsters page (`tools/bible/review.cjs <id>`), with the whole cast together (`tools/bible/lineup.cjs`). The rest of the dex (#21 to #63) is drawn and approved the same way, ahead of milestone 6 adding them to the game's data; `tools/bible/roster.cjs` holds the whole roster (from the roster table) so the art tools know names and lines before the data does, and `bibleArt()` in `tools/monsters.ts` loads any monster's art from its file. Deepcaller (#64) is designed with the finale.
- **Dark areas:** the unlit ones are covered by one hardware window (their bounding box, so they're laid out to light from the way in), inside which the painted layers fade nearly to black while the player's sprite doesn't. People in the dark are hidden and don't spot you, and you can't step into it ("It's too dark to see where you're going."). The fade can't mix with the fog's transparency, so that's put aside while it shows.
- **Candlelight:** an indoor map with `candlelit: "true"` uses sprite windows for a small light that follows the player and larger pools around lit `candle` objects. Place a `candle_stand` on each candle cell; facing it and pressing A lights it. Characters in the unlit part of the room are hidden and cannot spot the player. The flames persist through a battle and go out when leaving the map. A script can use `ifcandles label` to check that every candle is lit.
- **Gravenhurst's shapes:** the `chapel` house style adds a belfry and lancet windows. The chapel has brass candle stands and stained glass; the school has a blackboard, coat hooks and paper-strewn cells marked with the `encounter` shape, which uses the map's grass encounter table indoors.
- **Save indices:** maps and script flags are stored by number. Append new entries to `MAP_ORDER` and `FLAG_ORDER` so existing saves keep their positions, lantern checkpoints and story progress.
- **Trainer records:** the first sixteen trainer bits stay at their original save offsets. `NKM2` uses a trailing padding byte for eight more, and clears that byte when loading an older `NKMN` save.
- **Two-state maps:** the `variant` property is `tide` or a script flag. Shapes with `state: "normal"` or `"alternate"` appear only in that state; unmarked shapes appear in both. Both versions share a palette. The runtime swaps the art and walk grid together, waiting until a cell is clear before flooding it.
- **Locked edges:** `<side>_locked` holds an edge connection closed until its flag is set. When the neighbour's alternate terrain uses that same flag, the open side sees the alternate terrain across the join.
- **The empty world:** the `world_empty` flag removes every NPC except those with `remains: "true"` (the things left behind). A sign on a clerk's cell only answers once the clerk has gone, which is how the shops become self-service.
- **Staging:** `hidden: "true"` keeps an NPC away until a script runs `show`. `fadeout` and `fadein` hold the screen black between them.
- **Saves:** `NKM4` keeps 64 flags in its own two slots from 0x2000. Older saves are read from the start of SRAM and left untouched.
- **Night NPCs:** `night_only: "true"` can be combined with `show_if` and `hide_if`. Their schedule changes in place at the same threshold as night encounters. They do not occupy a cell during the day, and they wait for it to be clear before appearing.
- **Tide and wet planks:** low tide at Brinemouth runs from 05:00 to 08:00 and 17:00 to 20:00. `iflowtide label` checks the clock. An indoor `basin` is either flooded or has a drained plank lane (`lane`, zero-based from the left); on wet planks the player slides straight ahead until a dry tile or obstacle. `NKM3` stores the new story flags in a byte that was previously save padding.
- **Intro** (`source/intro.cpp`): a new game starts in the dark, with fog rolling in and Edith (her portrait) speaking; then the name entry (`name_entry`: the player's portrait, three rows of letters and a row of marks and controls; a capital first, then lower case by itself; an empty name is Rowan), her farewell, and the field fading in at home. Text in scripts can say `{name}`; the compiler measures it as a long name and the text box rewraps it.
- **Evolution** (`source/evolution.cpp`): after a battle that wasn't lost, each party member that levelled up in it and has reached its level evolves, before the field comes back. The monster stands in front of its own fog (a thick band, `evolution_fog`, blended), so it's a dark shape on pale fog as its palette fades to the outline colour; the glint is a small sprite at the brightest pixel of each form's front (worked out by `tools/data.ts`). The new form's moves at its level are offered, with a move to forget.
- **Wild encounters:** each step in tall grass has gen 3's rate x 16 in 2880 chance, from the day or the night slots. The repellent keeps away anything below the party's lead. A white double flash and a fade lead into the battle; the field is freed while it runs and rebuilt where the player stood, with a frame between the two (Butano frees video memory a frame late, and the map layers need the battle's).
- **UI layer** (`source/ui_layer.cpp`): one 4bpp background whose map is laid out at run time from the bible's panel as a 9-slice and the bars' tiles (`tools/battle.ts`). Its origin sits 4 px right and 2 px down in the field, so the text box keeps the bible's place (now 40 px high, on the grid), and at the corner for full screens. Menus (`source/menu.cpp`) are a panel with dim options, the chosen one bright, and the lantern cursor. Text wraps at run time too, by the font's widths. The party, summary, bag and box screens (`source/screens.cpp`) are shared by the field and the battle; their owner hides its own things while one is open. The game's random numbers come from one generator that steps every frame, so timing changes outcomes.
- **Start menu:** Dex and Party (once there's a monster), Bag, Save, Close. The dex lists all 64 with seen and caught counts; a seen one opens to its front, number, types and where it lives (`maps::habitats`, worked out by `tools/maps.ts` from the maps' encounter tables), and its text once caught. Scripts can also `heal` the party, mark where a lost battle wakes the player (`wakehere`, the lanterns), open the `box`, `givemon`, `giveitem` and `ask` a yes or no question. `wildbattle monster level` starts a battle with one wild monster (the rarities): the script carries on afterwards unless it was lost, `caught label` jumps if it was caught and `won label` if it was beaten or caught (not if the player ran). `battle trainer` starts a trainer battle: the field is freed for it and rebuilt afterwards, and the script carries on from there (with everyone where they stood) if it was won, or for a story battle either way; `beaten trainer label` jumps for a trainer who's been beaten. `shop name` opens a shop (`data/shops.ts`): buy from its stock or sell from the bag at half price, up and down by one, left and right by ten. The magic lantern heals and opens the box.
- **Site:**
  - The first built-in cart in the GBA SP's shelf (`src/main.ts`).
  - Build outputs are `public/carts/nokemon.{gba,png}`.
  - There's no site event.

## Layout

```
games/nokemon/
  build.sh
  Makefile                 butano project
  source/                  engine: field (the overworld), battle, screens, menu, ui_layer, text_box, actor, script (the vm), monster, state, save, clock
  data/                    the game's data: types, moves, monsters, items, encounters
  maps/                    tiled .tmx maps, as shapes (their paintings are previewed in gen/previews)
  scripts/                 event scripts (.nks)
  tools/                   maps.ts, canvas.ts (palette banks and tiles), tmx.ts, script.ts, daylight.ts, data.ts, monsters.ts (battle art), battle.ts (ui and battle art), shapes.ts (authors every map's shapes) and the rest
    paint/                 the map painter: kit.ts (canvas, pens, masks), scene.ts (shapes, terrain, behaviour), things.ts, coast.ts, town.ts, moor.ts (hedges, walls, gates, banks, walkways, heather), rooms.ts (interiors' walls and floors), furniture.ts
    bible/                 the art bible: approved art as codixel scripts, build.sh, the gallery (serve.ts)
    figure/                the 3d figure (figure.blend, poses, baku render scripts, render.sh) for traced sprites
    assets.ts              everything into gen/: the bible's art, the painted maps, scripts, generated c++, the cart label
    play.ts                runs the rom headless in the site's mgba core and saves screenshots (build/play); --sram=file keeps a save between runs
  gen/                     generated assets (ignored)
  vendor/butano/           butano at the pinned commit, fetched by build.sh (ignored)
  build/                   art bible gallery and figure renders (ignored)
```

The art bible scripts are the single source for the approved art: `tools/assets.ts` requires them directly (they only write their gallery images when run on their own). Palettes over the hardware's limit are reduced by merging the least visible colours, and each merge is printed (the player loses three: 16 colours into 15).

Build with `games/nokemon/build.sh`: it fetches Butano 21.11.0 (pinned by commit), runs `tools/assets.ts`, builds in the `devkitpro/devkitarm` image (pinned by digest) and copies `nokemon.gba` and the label into `public/carts/`. Check a build with e.g. `bun tools/play.ts 90 shot:boot right:40 shot:walked`.

## Milestones

1. **Art bible:** master palette, the player sprite, one test tileset (Hollowmere), one monster, the UI frame and the font. This locks the look.
2. **Scaffold (done):** Butano in docker, the cart on the GBA SP shelf with its label, the player walking the Hollowmere test screen on the 16px grid (tap to turn, hold B to run, no collision yet), the cloaked figure standing by the house, and the location popup sliding in on boot.
3. **Field (done):** Hollowmere, Route 1 and the player's house as Tiled maps, seamless connections, warps with fades, collision, ledges, tall grass, NPCs (still, looking round, wandering), signs, triggers, the text box, scripts with the cipher, the clock, day and night with lit windows and lanterns, and drifting fog. The maps were first tiled, then repainted as unique canvases (see Tech).
4. **Battle (done):** wild battles on Route 1 with the marsh backdrop, the trainer's throw, moves, 12 types, status, stat stages, experience and levelling, learning moves, catching with jars, running, the party, summary, bag and storage box screens, the start menu, and SRAM saves. Until content milestone 1, Edith hands over a Fogling with five jars and two salves the first time you talk to her, and Route 1's wild monsters are the three starters. Left for later milestones: evolution (with the first evolving lines), trainer battles and money (with trainers and shops), the dex screen.
5. **Content I:** Hollowmere, Greywash Shore, Route 1, Wirefield, gym 1, the first 20 monsters. Planned in full below.
6. **Content II:** the rest of the map, gyms 2 and 3, the abandoned places, all 64 monsters, the dex.
7. **The cloaks (done):** placement and escalation, the cipher, the notes.
8. **The finale:** the reveal, the empty world, the beach cutscene, the boss battle, the ending dance, the credits and the post-game catch.
9. **Audio:** both soundtracks, compared, then the chosen one finished.
10. **Polish:** the title screen, the cart label, balance (classic Pokémon difficulty: routes comfortable, a gym may win once if you rush, no grinding) and a full playthrough.
11. **Art review:** a big pass over every piece of art, side by side with gen 3, to perfect it. Until then a piece is approved once it's good enough, and its known flaws go in its notes. Known so far: in the painted maps: houses come in a handful of styles at fixed proportions; and the lights' glow dither is coarse. Interiors: the partition reads as a thick pillar where it's short (the home's bed alcove); record shelves still read a little like books; furniture's small things (cups, slides, knobs) are single pixels that can read as specks at 1x; doorways through a back wall show the near room's floor in shadow rather than the far room's. Milestone 6's people: the acolyte's snuffer and the fisher's line are faint at 1x; the fisher's and widow's buns stick out as blobs from the side and the peat cutter's shouldered spade is busy; the deckhand's and Old Gil's oilskins use the lantern yellow; Old Gil's pipe is a small block; the fossil hunter's glasses are left off his portrait; the climber's rope reads as a sash at a glance; the pale faces (Willow, the acolyte) have flattened shading. In battle: the trainer's back loses four colours (its eye's white glint among them) to the 15-colour limit; the starters' back sprites are flatly shaded; the marsh backdrop's pools are blocky and its treeline a flat band; the shore, town and substation backdrops are plain stand-ins (flat roofs, a thin tower, a sea without depth); the jar is plain; low hp is earth brown rather than a red; there are no party icons and no move animations beyond a lunge and a blink. The monsters: Wispwyrm's frilled head looks like a horned helmet from behind and its lantern's glow reads as sparks; Mistoad's late reflection isn't shown and its ground wisps look like blades; Brackmaw's haunches are smooth like boulders; Sorrowpie's near wing hides behind its head and the tallies are small at 1x; Palowl's turned face on its back reads as a pale oval; Ghowl's wing barring is grid-like; Bellhermit's bell is a bit flat and bright and its barnacles are specks; Gloamoth's dials read as ticked bands more than radios; Antennare's mast reads as a dark tower rather than a lattice; several backs (the hares', Sparkgrub's) are plain below the head. The rest of the dex: Gorsehog's pose is close to Urchling's and Hedgewight reads as a round bush; Peatlet is a plain potato shape and Bogwarden's arms are stiff; Vesperwing's hymn print is texture at 1x and Belfrey's bells read as hats; Barghest's echo leg looks like a net; Cairnstack's upside-down stone is subtle and Hengelord's ring is lopsided; Glasseel reads as a glass tube and Sluicefang's gill flaps merge into one hood; Tickworm's letters read only at 2x and Deathwatch's hands bunch at the twelve; Selkith's eye holes merge into a cross; Ringcap's clock half-reads and Hollowcap reads as a trumpet; the adders' palindrome can't be seen; Settwarden is stiff and symmetrical; Gullet's beak is duck-like and Shriekgull's back is bottle-shaped; Ammonarch's tentacles are busy; Pyrevixen's head is slightly beak-like; Tidelamp is mostly Glowjel scaled up; Lensgeist's bars look like a cage; Deadair's dial reads as a second mouth; Rollcall's hanging arm is faint; Psalmon's panes are busy; Hagstone's back figure is tiny.

Gravenhurst art review: the belfry sits on the chapel roof like a small bellcote; the hardware candle windows have hard edges; the loose board behind the school is found from the kid's directions rather than a visible opening.

Route 3 art review: the ridge banks read as terraces from a distance. Fossils on the lower path read as small brown spirals at 1x; the fishing line is only one pixel wide.

Route 4 art review: the sea wall follows the shore in short right-angle runs.

Milestone 7 art review: night-only cloaks appear and disappear at the light threshold without a transition.

### Walking and running

Learned from gen 3's sheets and timing tables, with our own drawings (`tools/bible/player.cjs`): a stride plants one leg forward near the middle, tucks the other behind it and swings the opposite arm across; from the side the legs open wide and the back foot comes up on its toe. The game drops the whole figure a pixel on each stride (`source/actor.cpp`). A stride is held for 8 frames of a 16 frame step, or 5 of 8 running. Running has nine frames of its own, for the player only: leaning in, head down, elbows bent, the back leg kicked up. A costume's `holds` keeps a hand that's carrying something still. Sliding, he stands and is carried.

### Battle animations

A move is a timed list of small pieces (`source/move_fx.cpp`), drawn in `tools/bible/fx.cjs`: thrown, woven, scattered, raised, rained down or circled between the two monsters, with the target shaking as they land and, for some, the scene behind darkened. Most go by type and kind (weaker, strong, touching, status); about thirty have their own by name in `own_stage`. They last a second or so, are soft rather than flashy, and never flash the whole screen. "X used Y!" stays up while one plays. A miss, or a move that doesn't affect the target, plays none.

What happens to a monster is shown the same way (`move_fx::condition`): stats rising and falling, healing, burns, poison, paralysis, sleep and confusion, when they start and each turn they matter.

In the Deepcaller battle (`source/boss.cpp`) the party's moves land on its face, and whoever's acting or affected steps up from behind the message box. Its own attacks are staged separately. Pieces are optional sprites: with a full party out there may be no palette left for one, and the move goes on without it.

### Milestone 11 plan

Four groups, each compared with gen 3 for quality, shown before and after, and committed once approved. Flaws are fixed and only what clearly falls short is redrawn; approved art is otherwise left alone.

1. **People and the player (done):** Edith and the cloaks redrawn with all their frames (`tools/bible/edith.cjs`, `cloak.cjs`), the player's battle back sprite and portrait re-posed with the trainers' proportions, and shadows (`source/actor.cpp`: a second sprite in its owner's palette, whose first colour is always the outline).
2. **Outdoor maps (done):** the shared brushes in `tools/paint/scene.ts` and `things.ts`, so every map changed at once and no cell of walkable ground did: plain grass in light and dark patches (kept on purpose: they hide the tile grid) with loose blades over them, tall grass in loose, uneven tussocks (never bare inside a patch, which would look safe; the cells are the behaviour `meadow`, and `actor::wade` draws blades over the feet of whoever stands in them), turfed ledges, stands of firs and birches, forests that thin into bushes at a ragged edge, paths worn wider and narrower, and overlapping slates.
3. **Towns and landmarks (done):** the pump house as a brick engine house (house style `pumphouse`), tanks with depth (`basin`), water that creeps (five paintings between a map's two states, `STAGES` in `tools/maps.ts`, stepped through by `field::_update_creep`; a cell can be walked on only if it's dry both before and after), and a beam turning round the lighthouse lens until Lensgeist is caught or resting.
4. **Interiors (done):** the later shops, the widow's cottage and both chapels furnished to the standard of the earlier rooms (new pieces in `tools/paint/furniture.ts`: `pew`, `altar`, `grave_slab`, `weed`, `lobster_pots`, `nets`, `wreaths`, `hymn_board`, and `chandler` and `fish` counters; an unknown `set` now fails the build), concrete with patches, cracks and oil, and stairs with treads and a banister.

### Milestone 10 plan

1. **The title screen and cartridge label (done).**
2. **Balance (done):** the level curve from Route 1 to Deepcaller, checked by simulating every trainer and gym (`tools/balance.ts`), with money, items and wild levels.
3. **A full playthrough (done):** a script played from a new game to the credits and the post-game with each starter, and what it turned up is fixed.
4. **Real hardware:** dropped. The game is only tested in emulators.

### Milestone 5 plan

Built in this order, committing after each step: systems with stand-in monsters, then the places, then the monsters as each is approved.

**The opening (done)**

1. **Intro:** black; fog rolls in; Edith's portrait fades up and says three or four lines about the marsh and its monsters, then asks the player's name.
2. **Name entry:** the player's portrait beside a grid of upper and lower case letters and a few symbols, with back and OK. Up to 10 letters; left empty, a fixed default.
3. **Home:** the player wakes up; his father says Edith was asking for him.
4. **The gates:** a villager stands at the north exit to Route 1 ("Edith was looking for you") until Edith has given you the jars; the south exit to Greywash is closed the same way until Edith walks you there.
5. **The choice:** Edith waits on the boardwalk outside her house with three jars in the fog. You look at each (its sprite, name and type) and confirm one, at level 5.
6. **The walk:** a scripted walk, Edith leading, from her house to Greywash Shore.
7. **The first battle:** Edith's old Palowl, level 5, with basic moves. During it she says the tide has been strange lately; a cloaked figure stands far down the beach, gone afterwards. Win or lose, she heals you and the story goes on, with no money lost.
8. **Edith's house:** she walks you back, and inside gives you 5 jars and 2 salves. The Route 1 gate clears.

**Places**

- **Wirefield** (done): the radio tower and its station on a gravel plot at the top, the substation (the gym) to the west, the shop, two houses, a gravel square with the lantern, and poles carrying wires to the tower. Its interiors are each their own place: the shop (green panelling, checkered lino, shelves of jars and tins, the clerk behind the counter), a lineworker's house (faded striped paper, pine boards, a workbench under a pegboard of tools), an older couple's parlour (damask over a panelled dado, a figured carpet, the dresser, armchairs at the fire, a longcase clock, the piano) and the gym, a substation (breeze block, concrete, cable trays, transformers and switchgear fenced off with railings, hazard stripes, the fuse boxes). The radio station's two floors are authored too (`wirefield_station_1f` and `_2f`), its door locked until `station_key`.
- **Greywash Shore** (done): the flood and boardwalk down from Hollowmere, a low cliff with a gap for the path, grey sand, two dunes, the sea along the south (cutting the east off at the lighthouse), rock pools to the west and the wreck.
- **Hollowmere:** finished properly, with its south exit to Greywash and Edith's house interior.
- **Route 1:** 3 trainers, levels 4 to 7, one or two monsters each, one of them avoidable. Three classes: a birdwatcher, a moth catcher and a rambler.
- **Greywash Shore** (south of Hollowmere): grey sand and animated surf along the south, dune grass, rock pools, the shipwreck (a big painted prop you can look at), the lighthouse far to the east with its door locked (M6's abandoned place), and Route 4 to the east cut off by the high tide.
- **Wirefield** (north of Route 1, about 32x28): the radio tower in the middle (its station locked until M6), the gym (a substation), the shop, a magic lantern, two houses you can enter, five or six townsfolk, and a guard at the Route 2 exit ("the bridge is out until the radio fixes it"). That guard is where milestone 5 ends.
- **Interiors:** every door you can see opens or is clearly shut: Edith's house, any Hollowmere house that opens, and Wirefield's shop, gym and two houses.
- **Cloaks:** only the story ones: the figure on the beach during Edith's battle, and Hollowmere's.

**Gym 1: Lizzy (Electric) (done, in a stand-in room)**

- A dark substation. Three dark sections, each lit by a switch (a hardware window opens over it), each hiding a lineworker, levels 8 to 10.
- Lizzy has Statikit 9, Gloamoth 9 and her ace Antennare 12.
- The badge, her prize money, and nothing else: there are no move-teaching items.

**Monsters (the first 20)**

- Mossling, Ashling and Fogling's lines (1 to 9; evolving at 14 and 30), Magpip's (10 to 12; 12 and 26), Palowl's (13 and 14; 18), Shellmit's (15 and 16; 20), Sparkgrub's (17 and 18; 10) and Statikit's (19 and 20; 16).
- **Route 1:** Magpip and Sparkgrub by day, Statikit rarely at the north end; at night Palowl (night only) and a rare Gloamoth.
- **Greywash Shore:** dune grass has Magpip and Statikit by day, and Sparkgrub at night only (drawn to the dark lighthouse); the rock pools have Shellmit. More pool monsters come in M6.
- Each one's art is approved one by one in the gallery before it's built; until then the starters' art stands in.

**Systems**

- Trainers (sight, walking up, the `!`, one battle each), trainer battles (portraits sliding in and out, no running, tiered AI), money and prizes, the shop, evolution (the fog scene), the gym's switches and dark sections, the name entry, the intro, and scripted walks for Edith.
- **Art:** overworld sprites and battle portraits for the three Route 1 classes, the lineworker, Lizzy and Edith (her portrait exists for the intro); battle backdrops for the shore, a Wirefield street and the substation, each day and night (done: the shore's sea and far lighthouse, the town's rooftops, tower and wires, the substation's wall, cabinets and lamplit floor).
- **Painter:** new shapes: `sand`, `surf` (animated by palette cycling), `dune_grass`, `rock_pool`, `wreck`, `lighthouse`, `cliff`, `radio_tower`, town buildings (`shop`, `gym`, a style with a hanging sign), `wire` and `pole`, `gravel`, and coastal pines; a third house size.

### Milestone 6 plan

Milestone 6 is complete: all six content batches are approved. Deepcaller (#64) remains part of the finale.

Built in this order, each place reviewed as one batch (its maps, interiors, trainers' art and encounters) with known flaws listed, and committed once approved.

1. **The monsters' game data (done, on the bible's roster page):** base stats, growth, catch rate, yield and learnsets for #21 to #63, with new moves for their types, balanced to the level curve (gym 2 about 22, gym 3 about 32). Shown as one table for approval, tuned later by playtesting. Deepcaller (#64) waits for the finale.
2. **Wirefield's radio station and the bridge:** beating Lizzy gets you the station's key. Inside (the abandoned place, two floors: a dusty reception and an office below, the studio and the transmitter room above, quiet but for the rarity) the transmitter is whispering the cloaks' words; switching it off is the one-off battle with Deadair, and its radio calls the bridge crew. Then the guard steps aside.
3. **Route 2:** a long east-west route, about 60x24, from the mended bridge at the west end: a hedged lane, open heath with tall grass, then a peat bog on boardwalks (cut peat banks as ledges), climbing to Gravenhurst's hill at the east. Four or five trainers. As built: the hedger Maud watches the lane's gate, so she can't be slipped past; a standing stone on the heath (Fen the birdwatcher watches it: no bird lands near it); the bog's cotton grass has its own table (Peatlet, with Urchling and Ringcap, Pipling at night) through the pool behaviour; and a hidden path of sunken planks, which Jed the peat cutter hints at once beaten, leads to an islet with two Stone Jars (1.5x the catch rate, also in Gravenhurst's shop). Wild levels 12 to 15, the trainers 14 to 18; Sorrowpie and Hedgewight are the rare ones at 17.
4. **Gravenhurst** and **Willow's gym:** a dark chapel lit by candle stands. Pressing A at one lights it (a hardware window, like Lizzy's switches) and shows the pews and aisle round it; some acolytes stand only where a candle shows them. Three or four candles lead to Willow at the altar. His team: Deathwatch 23, Ghowl 23, Lychhound 26 (ace); the acolytes use Belfrey, Hushpupa, Grimpup and Lychhound. **The school:** before the badge a kid guards it ("nobody goes in there"); after it, the kid shows you the loose board at the back. Rollcall is inside. **Layout:** a hilltop churchyard town, about 34x30: the road comes up from Route 2 into a small square (the lantern, the shop) on the hill; the chapel stands in a walled graveyard with yews at the top; the boarded-up school down one side; three or four houses; Route 3 leaves to the south-east, towards the cliffs. A lit candle stays lit until you leave the gym. **The vicar** took Willow in as a boy; she's fond of him, but uneasy at how calm he's become since he started keeping the chapel at night (a hint, not a plot).
   - **Approved layout:** a 34x30 town with three cottages, four candles along a winding aisle, and one empty classroom. Iris and Rowena are the chapel acolytes. Willow battles once all four stands are lit and awards the Vigil Badge. The classroom still has coats on their hooks; the register starts the level 22 Rollcall encounter, which returns on re-entry if knocked out.
5. **Route 3:** a 34x42 route south from Gravenhurst to the coast. The ridge road winds through heather and stone steps. The optional lower path passes exposed fossil scree and rejoins the ridge road above the dunes. Scree marked with fossil spirals has its own encounter table (Coilet and Cairnstack, with Brocklet at night); the ridge has Cairnlet below its evolution level and Cairnstack above it. Ruth climbs the ridge, Silas walks it and Ewan looks for fossils on the lower path. Old Gil is fishing off the jetty near the south end. He gives three Thick Salves once and mentions that his float sometimes goes under before he casts. The south road will connect to Brinemouth in the next batch.
6. **Brinemouth** and **Old Gil's gym:** townsfolk talk about him as everyone's grandad. The gym's switches flood or drain pool sections (opening one way, closing another) and its wet planks slide you until you hit something; deckhands on the dry bits. His team: Shriekgull 34 (so a Grass starter can't walk through), Bellhermit 34, Tidelamp 35, Sluicefang 37 (ace). **The drowned chapel:** low tide comes twice a game day for a few game hours, the sea's edge moving on Brinemouth's map, and opens its causeway; Psalmon and Hagstone are inside. The lighthouse keeper's widow gives you the lighthouse key.
   - **Approved layout:** a working harbour below the cliff steps, a fish market by the quay, and the pump house across the breakwater. The keeper's widow gives the key from her cottage. Two connected basins flood opposite each other; Nellie and Kit wait on the dry landings, and Old Gil awards the Tide Badge. The raised service walk returns to town with a one-way drop at its west end. Psalmon (28) and Hagstone (29) can be caught once and return after re-entry if knocked out.
7. **Route 4 and the lighthouse:** the Tide Badge opens the coastal loop between Brinemouth and Greywash. The 60x44 map follows a low sea wall past salt pools, dunes and an old lifeboat slip; Ossie the beachcomber and Netta the fisher challenge travellers. The sea uncovers the Greywash end of the road when the badge is earned. With the badge and the widow's key, the lighthouse is accessible before the finale. Its keeper's room leads to the lantern room and the Fresnel lens, which starts the one-off level 34 Lensgeist encounter. Lensgeist returns on re-entry if knocked out.
8. Along the way: **the dex screen**, and **every interior reworked**, the new ones distinct from the start (their own walls, floor, layout and character), Hollowmere's and Wirefield's redone to match.

- **The rarities** (Deadair, Rollcall, Lensgeist, Psalmon, Hagstone) are one-off encounters: a single creature you walk up to, a scripted battle, catchable once; knocked out, it's back the next time you enter.
- **Trainer classes:** nine new ones, plus Willow and Old Gil, each with an overworld sprite and a battle portrait: on Route 2 the peat cutter (waders, a turf spade, a flat cap) and the hedger (leather gloves, a billhook); in Willow's gym the acolyte (a pale chapel robe, a candle snuffer); in Gravenhurst and on Route 3 the gravedigger (a spade, a lantern, muddy boots); on Route 3 the climber (a rope coil, a helmet, a chalk bag) and the fossil hunter (a geologist's hammer, a satchel of finds); in Old Gil's gym the deckhand (oilskins, a knitted hat); in Brinemouth and on Route 4 the fisher (waders, a rod, a tackle box) and the beachcomber (a long coat with full pockets, a bucket).
- **Losing a battle** wakes you at the last magic lantern you healed at.
- **Shops:** Gravenhurst's and Brinemouth's add a stronger jar and a stronger salve.
- **The dex screen** (start menu): a scrolling list of all 64 by number with seen and caught marks (unseen ones are ---) and the counts at the top; an entry shows the front on its backdrop, number, name, types, the dex text and where it lives (place names, a moon for night only).

### Milestone 7 status

The cloak sightings, badge and night escalation, and four optional notes are complete and approved.

### Milestone 8 plan

1. **Gil's turn and the empty world (done):** reading the keeper's log and returning to Gil starts it.
2. **The beach (done):** the gathering, the rumble and the rising, and his father's shout. The scene is `beach_gathering` in `scripts/greywash.nks`; `beach_seen` makes a return after losing skip to the walk (`beach_again`). The rising is its own full-screen scene (`source/rising.cpp`), run between two fields as a battle is: the head is a separate background that scrolls up behind the near sea. The boss battle uses the same layers. While `world_empty` is set the clock stays at 23:00.
3. **The boss battle (done):** tough but fair, so an untrained party should expect a loss or two. Losing heals the party and wakes the player at the top of the beach; walking back down leads straight in. It's its own class (`source/boss.cpp`), started by the script op `boss`; it shares the ordinary battles' rules (`source/combat.cpp`) and move menu, and the rising's painting (`source/sleeper_view.cpp`). Winning sets `sleeper_beaten` and leads into the ending.
4. **The ending (done):** `beach_ending` in `scripts/greywash.nks`: the cloaks come off (`dress` swaps a character's sprite; people out of sight are put in the cloak's palette first, as the console only has 16 for sprites) and everyone walks home. `credits` runs `source/ending.cpp`: sunrise on the beach (`tools/bible/sunrise.cjs`), the player's traced dance (`tools/figure/dance.js`) with each party member in turn while the credits rise, then all together. Then `finish_game` in `main.cpp` clears `world_empty`, sets `game_finished`, saves, and the player wakes at home at 8:00. The cloaks are gone for good.
5. **The post-game catch (done):** Deepcaller (#64) sleeps off Greywash at night (the map's `sleeper` property). It's level 40, starts asleep and is hard to catch. Knocked out, it's back the next night.

## Open

- The roster draft (gallery, section 9) is waiting on review.
