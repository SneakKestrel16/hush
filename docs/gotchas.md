# Gotchas

- **Background tabs stop drawing.** The host's rules run off a timer in a Web Worker, so alt-tabbing
  does not freeze everyone.
- **The number of lights is fixed.** Adding one makes three.js recompile its shaders, which stutters.
  Spare lights sit at zero brightness.
- **A sphere's front (+Z) is at u = 0.25** of its texture, not the middle.
- **Mother's face hides itself easily.** Hair, or teeth sunk into the black of the mouth, covered it
  in the first version. Look at a screenshot after changing `motherHead`.
- **Chrome plays a remote voice through Web Audio only if an `<audio>` element also holds the
  stream**, hence the muted tag in `addVoice` (from memory, not retested here).
- **The torch burns out anything close.** `World.adapt` dims it by the distance to what it hits
  (walls, bodies, furniture), and
  the things in your hands use painted light (`inHand`) because they sit inside the beam.
- **Static furniture is baked** into one mesh per material (`bake`). Anything that moves or changes
  must stay out of that group.
- **Materials made with a key are shared between rounds** and marked `keep`, so `clear()` skips them.
- **Monsters wait at (0, 0) while `on` is false.** That is inside the nursery, so check `on` first.
- **The host's rules and its own screen share one `Level`.** When hedges move, only guests apply the
  edges from the `shift` event. Late joiners get every move so far in the `start` message.
- **Middle-of-room props stand where four cells meet.** Monsters walk between cell centres and ignore
  furniture, so anything on a cell centre gets walked through.
- **A `DynamicsCompressor` adds make-up gain.** Screams left it 5 dB over full scale (measured
  2026-12-23), so a fixed trim follows it. Measure at `Sound.output`, after the trim.
- **Sky, rain and dust have to be hidden during a scare**, or they show behind the face.
- **Checks on this PC can reach the game through `window.hush`**, which exists only on `127.0.0.1`.
- **Send your position before an action.** The host judges reach by the last report, so a press right
  after a step was lost on a slow link. `act()` sends both, in that order.
- **Automated runs must fake pointer lock.** Even a hidden browser takes the real mouse.
- **The Doctor's lamp takes the first friend's torch light.** The number of lights is fixed, because
  changing it recompiles every shader. With six players one friend's beam is missing in the asylum.
- **Automatic picture never raises itself above a level that was too slow once** (`World.pace`),
  otherwise it would swing back and forth. Gaps over 250 ms are hidden tabs and do not count.
- **Automatic gain is off on purpose.** With it on, a whisper and a scream look alike. Mics differ,
  so there is a sensitivity slider.
