import type { Kit, Layer } from './layers'

/** B. Crunchy and crushed: an old console with its speaker torn, all square edges, and every sound cut off dead. */
export const crunch: Kit = {
  rate: 11025,
  steps: 9,
  // Stays level, then stops: the shut-off echo of old drum records.
  room: { seconds: 0.13, shape: (t) => 1 - t * 0.35, dark: 3600, send: 0.34 },
  level: 0.66,
  warnings: 3.6,
  dip: 0.45,
  blow: ({ weight: w, note, edge, rubble }) => ({
    heat: 2 + w * 1.8,
    layers: [
      // One full-width burst, louder than all that follows, then the pitch falls out from under it.
      { make: 'grit', from: 5500, to: 2600, glide: 0.02, level: 1.2 * (0.4 + edge * 0.6), hold: 0.01, fall: 0.003, clean: true },
      { make: 'square', from: note * 4, to: note * 0.95, glide: 0.05 + w * 0.04, level: 0.52, hold: 0.022 + w * 0.045, fall: 0.012 + w * 0.016 },
      { make: 'square', from: note * 2.02, to: note * 1.42, glide: 0.09, level: 0.26, hold: 0.02 + w * 0.04, fall: 0.012 + w * 0.012 },
      { make: 'grit', from: 4200, to: 1300, glide: 0.05 + w * 0.05, level: 0.42 * edge, hold: 0.016 + w * 0.012, fall: 0.012 + w * 0.01 },
      { make: 'grit', from: 1300, to: 420, glide: 0.14, level: 0.13 * rubble, after: 0.05, hold: 0.02 + rubble * 0.04, fall: 0.012 + w * 0.012, clean: true },
    ],
  }),
  boom: ({ note, size, edge }) => ({
    heat: 3.4,
    layers: [
      { make: 'grit', from: 5500, to: 2200, glide: 0.03, level: 1 + 0.4 * edge, hold: 0.016, fall: 0.004, clean: true },
      { make: 'square', from: note * 5, to: note, glide: 0.11 * size, level: 0.5, hold: 0.045 * size, fall: 0.034 * size },
      { make: 'triangle', from: note * 2.5, to: note * 1.02, glide: 0.08, level: 0.7, hold: 0.05 * size, fall: 0.04 * size },
      { make: 'grit', from: 5000, to: 380, glide: 0.26 * size, level: 0.5 + edge * 0.1, hold: 0.03 * size, fall: 0.036 * size },
      { make: 'grit', from: 900, to: 300, glide: 0.2 * size, level: 0.16, after: 0.12 * size, hold: 0.1 * size, fall: 0.03 * size, clean: true },
    ],
  }),
  air: ({ from, to, crest, tail }) => ({
    heat: 1.2,
    layers: [{ make: 'noise', from: from * 1.4, to: to * 1.5, glide: crest, q: 1.8, level: 0.95, attack: crest, fall: tail * 0.7 }],
  }),
  shot: ({ note, weight: w }) => ({
    heat: 2.6 + w,
    layers: [
      { make: 'square', from: note * 9, to: note * 0.9, glide: 0.06 + w * 0.06, level: 0.65, hold: 0.03 + w * 0.05, fall: 0.012 + w * 0.02 },
      { make: 'grit', from: 5500, to: 1100, glide: 0.08, level: 0.5 + w * 0.2, hold: 0.012 + w * 0.03, fall: 0.012 + w * 0.02 },
    ],
  }),
  metal: ({ notes, weight: w, ring }) => ({
    heat: 2,
    layers: [
      ...notes.map((f, i): Layer => ({ make: 'square', from: f, level: 0.36 / (1 + i * 0.3), hold: ring * 0.35, fall: ring / (1.6 + i * 0.4) })),
      { make: 'square', from: 420, to: 150, glide: 0.04, level: 0.55 * w, hold: 0.025, fall: 0.02 },
      { make: 'grit', from: 5500, level: 0.5, hold: 0.006, fall: 0.008 },
    ],
  }),
  cry: ({ from, to, length, rough }) => ({
    heat: 1.5 + rough * 2,
    layers: [
      { make: 'square', from, to, glide: length, level: 0.42, hold: length * 0.5, fall: length * 0.1 },
      { make: 'sawtooth', from: from * 1.34, to: to * 1.31, glide: length, level: 0.34 * rough, hold: length * 0.45, fall: length * 0.1 },
    ],
  }),
}
