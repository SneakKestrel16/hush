# Design

The numbers live in `src/sim.js`. Bots that know where everything is win about 60% of rounds;
difficulty for people is a guess until a group has played.

## A round

`Level` draws all of this from the seed. The host may pick the place; "Surprise us" never repeats the
last one.

| Place | Floor plan | Trick |
|---|---|---|
| St. Agnes' Home | Crooked maze with square rooms | Thunder deafens Mother |
| Asylum | Three long corridors, a door every few steps | Echoes also come over loudspeakers |
| Catacombs | Winding tunnels, ragged chambers, few loops | Tremors instead of thunder |
| Funfair | Large tents side by side, little to hide behind | Carousels start up and deafen Mother |
| Hedge garden | Rings round a fountain, open sky | Up to seven hedges move with each thunderclap |

- **The night**: ordinary, storm, blackout, fog, swollen heads, endless chickens or a light-sleeping
  Mother (`NIGHTS` in `src/level.js`).
- **The cast**: Mother, the resident of the place, and one of the Still One, the Double, the Moth and
  Nibbles. They come one after another: Mother alone (she does nothing for 25 s), the resident once a
  doll is in bed or after 3 minutes, the last one after the second doll or 5.5 minutes (`Sim.stirs`).
  Until 2026-12-26 there were two or three extras from the start; the first playtest found it too much.
- **Four dolls** (three on the light sleeper's night) and **two of four rites**:
  - scream into the well: a real scream, or hold E to rattle the bucket, which is slower
  - light three candles within 75 s of each other
  - crank the generator for 11 s: loud, and it turns every lamp on
  - ring three bells in the order written on a wall; a wrong bell calls Mother
- **Rooms** with their own surfaces and furniture, from the list of the place in `src/places.js`.
- **Things to find**: flash camera (blinds all but Mother), salt (a ring nothing crosses for 40 s),
  music box (holds Mother for 11 s), pep pills, and diary pages with hints.
- **Toys**: piano, toilet and gramophone. All of them attract Mother.

Thunder, a tremor or the carousel tune deafens Mother for 5 s, which is the time to run or talk.

To add a place: an entry in `PLACES`, a floor plan in `LAYOUTS`, and paint and props for any new names.
`npm test` then checks its maps. It does not catch a missing texture or prop: look at the rooms too.

## What hunts you

- **Mother** is blind. Voices, steps, crying dolls, chickens and ghosts' honks each carry some
  metres. Near ones start a chase, far ones draw her to the spot. Closets hide you if you keep quiet
  and she was not already on your heels.
  Left alone for 55 s she comes looking, she uses your friends' voices when close, some chases happen
  on all fours, and she may knock on the closet you sit in: silence saves you, a word does not.
- **The Still One** moves only while no living player looks at it,
  and sometimes it makes every torch go out for 0.45 s.
- **The Moth** flies to torches. Put yours out until it leaves, or it eats your light for 22 s.
- **Nibbles** steals a doll out of its bed and runs. Touch him or flash him and he drops it.
- **The Double** is a friend, with their name, waving. It does not kill.
  Its scream brings Mother.
- **Echoes** are clips of what players said, played from somewhere they are not. Clips stay in
  memory, and only players who left the box ticked are recorded.
- **Shoving** the Double sends it away. Shoving a friend is only rude.
- **Private scares** (steps behind you, whispers, a glimpse of Mother) differ for each player.

Only Nibbles enters the nursery until the dolls are in bed and both rites are done. Then the door in the far corner opens and nowhere is.

## Residents

One per place, in `src/residents.js` (rules) and `src/monsters.js` (bodies). Each has exactly one rule,
told at the start of the night, so that the places play differently and not only look different.

| Place | Who | What happens | What saves you |
| --- | --- | --- | --- |
| House | Father | The clock strikes, 12 s later he takes one person who is alone | A friend within 6 m, a closet, the nursery |
| Asylum | The Doctor | Seen by his lamp, chased, put to bed far away and dizzy. Never kills | Staying out of the beam, closets, the camera |
| Catacombs | The Digger | Follows footsteps, grabs legs, kills after 6 s | Standing still or sneaking; hammering E; a friend's shove |
| Funfair | Mr. Giggles | Comes with the ride tune, chases whoever does not dance | Dancing, which also earns 10 s of speed |
| Garden | The Gardener | Walks to whoever carries a doll and cuts through hedges | Out-walking him, or dropping the doll (X) |

## Pressure

`tests/balance.mjs` plays bots that only know what they have seen. On 2026-12-23 somebody escaped in
26, 50, 70 and 80% of rounds with 1, 2, 4 and 6 players (10 seeds per place and size). Bots are not
people: these numbers compare settings, they do not predict a real group. Because small groups almost
never won before, Mother is slower for fewer than four players (0.78, 0.84, 0.92) and the nursery wants
one doll more than there are players, at most what the map holds.

`Sim` takes one number, `hard`, that scales her speed and hearing: 0.8, 1 or 1.17 from the lobby, plus
2.5% for each night survived in a row, up to six. A running player does 4.6 m/s and a chase 4 m/s at
`hard` 1. A player who is alone wakes in the nursery after the first two deaths.

Ghosts see every monster through walls and can barely be heard, so the dead become scouts.

## Secret dares

Everybody gets one private task per round (`src/dares.js`), shown about 19 s in and under the task list.
The host judges it. Doing it gives 10 s of speed and tells the others only that somebody obeyed; the end
screen reveals them all. No two players get the same one, and nobody alone gets one that needs a
friend. Dares travel in the normal snapshot, so a player who reads network traffic could cheat.

To add one: an entry in `DARES` with its text, plus `tick` or a call to `Sim.dared` where the deed
happens, and a line in `tests/test.mjs`.

## What the dead can do

| Key | Does |
|---|---|
| E | Honks and startles, every 10 s. Mother hears it |
| Q | Slams the nearest closet within 7 m, every 8 s. It draws Mother there: help or mischief |
| R | Makes torches and lamps fail for 2.4 s for everyone living within 11 m, every 8 s. Only the picture: monsters do not notice |
| C, held | The ghost's voice reaches only the nearest living player within 12 m, clearly and from behind |

## Network model

- The host runs `Sim` and broadcasts snapshots and events 20 times a second. Each peer owns only its
  own position, view and mic level.
- Every peer builds the house from the host's seed, so anything random in `Level` must come from its
  own generator, in the same order.
- The public PeerJS broker introduces peers. Game data and voices then go directly, or through
  PeerJS's TURN relays when a router blocks that.
- If the host leaves, the round ends. Late joiners watch as ghosts until the next round.

## Files

| File | Job |
|---|---|
| `src/places.js` | The five places: floor plans, looks, furniture lists |
| `src/level.js` | Map generation, paths, collision, sight |
| `src/sim.js` | Rules and monsters (host only) |
| `src/dares.js` | The secret dares: texts, goals, dealing |
| `src/net.js` | Rooms, roster, voice calls |
| `src/audio.js` | All sound, made in code, plus mic level and echoes |
| `src/surfaces.js` | Painted textures, bumps and wet patches |
| `src/bodies.js`, `src/monsters.js` | Loads the sculpted bodies in `models/`; how each one moves |
| `src/props.js` | Furniture, rites and items |
| `src/world.js` | Builds the house, lights it and draws the picture |
| `src/main.js` | Screens, input, camera, private scares |
| `tools/sculpt/` | Makes the bodies, see [Models](models.md) |

`vendor/` holds three.js 0.188.0 and PeerJS 1.5.5 from npm, both under the MIT licence.
