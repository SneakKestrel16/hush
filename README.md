# HUSH

A co-op horror game in the browser for 1 to 6 players. Find the lost dolls in a dark house,
carry them back to the nursery and finish two tasks to open the front door. The place, floor plan,
tasks, monsters and the rules of the night change every round. Places: a children's home, an asylum,
catacombs, a funfair and a hedge garden whose walls move. Mother is blind, but she hears your real microphone.

## Play

**<https://sneakkestrel16.github.io/hush/>** (GitHub Pages, updated on every push to `main`)

- The page must come from `https://` or `localhost`, or browsers refuse the microphone.
- On this PC: `npm start`, then open <http://localhost:8080>. Friends elsewhere need the folder on
  any static host. There is nothing to build and no server to run.
- One player opens a house and sends the link. The host's tab runs the game, so it has to stay open.

| Key | Does |
|---|---|
| WASD, mouse | Move, look |
| Shift / C | Run (loud) / sneak (silent) |
| E | Pick up, tuck in, hide, ring, light; hold to revive a friend or crank the generator |
| R | Use the item you carry |
| Q | Throw a squeaky chicken, which lures Mother |
| Tab | Hold to see the map you have drawn so far |
| Click | Shove a friend, which also shows whether they are one |
| Dead: Q / R / C | Slam a closet / break the lights / hold to whisper to one friend |
| F / G / V | Torch / dance / mute mic |

The host picks the place and how bad it is. Each night survived in a row makes the next one slightly
worse. Everybody also gets a secret dare that is only revealed at the end. Escapes unlock hats, kept in your own browser
(opening the page with `#everyhat` at the end of the address unlocks them all). Alone, you get two second chances.

Each place has a resident with one rule: Father (house) takes whoever is alone when the clock stops,
the Doctor (asylum) sees where his lamp points, the Digger (catacombs) feels footsteps, Mr. Giggles
(funfair) wants you to dance, and the Gardener (garden) wants the doll you carry (X drops it).

The first visit loads about 17 MB of monsters. On a slow PC, set Picture to the first choice.

## Check

`node tests/balance.mjs [hard]` plays every place with bots that have to search, in about five seconds.

`npm test` builds 300 maps and has bots play 160 rounds of the rules. It does not cover graphics,
sound, networking or voice. More in [docs](docs/README.md).
