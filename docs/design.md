# Design

The numbers live in `src/sim.js`. Bots that know where every doll is win about two rounds in three;
difficulty for people is a guess until a group has played.

## What hunts you

- **Mother** is blind. Voices, steps, crying dolls, chickens and ghosts' honks each carry some
  metres. Near ones start a chase, far ones draw her to the spot. Closets hide you if you keep quiet
  and she was not already on your heels.
- **The Still One** wakes after the first doll. It moves only while no living player looks at it,
  and sometimes it makes every torch go out for 0.45 s.
- **The Double** appears after the second doll: a friend, with their name, waving. It does not kill.
  Its scream brings Mother.
- **Echoes** are clips of what players said, played from somewhere they are not. Clips stay in
  memory, and only players who left the box ticked are recorded.
- **Private scares** (steps behind you, whispers, a glimpse of Mother) differ for each player.

The nursery is safe until all dolls are in bed. Then the door in the far corner opens and nowhere is.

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
| `src/level.js` | House generation, paths, collision, sight |
| `src/sim.js` | Rules and monsters (host only) |
| `src/net.js` | Rooms, roster, voice calls |
| `src/audio.js` | All sound, made in code, plus mic level and echoes |
| `src/models.js`, `src/world.js` | Bodies and textures; lights and drawing |
| `src/main.js` | Screens, input, camera, private scares |

`vendor/` holds three.js 0.188.0 and PeerJS 1.5.5 from npm, both under the MIT licence.
