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
- **Automatic gain is off on purpose.** With it on, a whisper and a scream look alike. Mics differ,
  so there is a sensitivity slider.
