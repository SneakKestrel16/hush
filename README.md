# HUSH

A co-op horror game in the browser for 1 to 6 players. Find five lost dolls in a dark house and
carry them back to the nursery. Mother is blind, but she hears your real microphone.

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
| E | Pick up, tuck in, hide in a closet; hold to revive a friend |
| Q | Throw a squeaky chicken, which lures Mother |
| F / G / V | Torch / dance / mute mic |

## Check

`npm test` builds 300 houses and has bots play 80 rounds of the rules. It does not cover graphics,
sound, networking or voice. More in [docs](docs/README.md).
