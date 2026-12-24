import type { Kit, Layer } from './layers'

/** C. Huge: something giant struck in a dark hall. Lower and longer, and the place answers. */
export const huge: Kit = {
  rate: 44100,
  // A few hard returns off the nearest walls, then the hall.
  room: { seconds: 1.5, shape: (t) => (t < 0.012 ? 0 : [0.018, 0.031, 0.047].some((r) => Math.abs(t - r) < 0.0012) ? 2.6 : Math.exp(-t * 5.5)), dark: 1150, send: 0.7 },
  level: 0.57,
  warnings: 2.4,
  dip: 0.85,
  blow: ({ weight: w, note, edge, rubble }) => ({
    heat: 1.7 + w * 1.7,
    layers: [
      { make: 'sine', from: note * 4.2, to: note * 1.4, glide: 0.02, level: 0.8 + edge * 0.4, hold: 0.005, fall: 0.012, clean: true },
      { make: 'noise', from: 1500, to: 500, glide: 0.04, q: 0.5, level: 0.7 * edge, hold: 0.004, fall: 0.009, clean: true },
      { make: 'sine', from: note * 2.6, to: note * 0.9, glide: 0.06 + w * 0.05, level: 0.9, hold: 0.012 + w * 0.024, fall: 0.034 + w * 0.045 },
      // Two that disagree slightly, which growls.
      { make: 'sawtooth', from: note * 1.3, to: note * 0.9, glide: 0.08, dull: 5, level: 0.32, hold: 0.012, fall: 0.036 + w * 0.036 },
      { make: 'sawtooth', from: note * 1.42, to: note * 0.98, glide: 0.08, dull: 5, level: 0.3, hold: 0.012, fall: 0.036 + w * 0.036 },
      ...rubbles(rubble * 0.26, 0.07, 3),
    ],
  }),
  boom: ({ note, size, edge }) => ({
    heat: 3,
    layers: [
      { make: 'sine', from: note * 4.5, to: note * 1.4, glide: 0.03, level: 1.1 + 0.4 * edge, hold: 0.008, fall: 0.018, clean: true },
      { make: 'noise', from: 1700, to: 500, glide: 0.06, q: 0.5, level: 0.5 + 0.3 * edge, hold: 0.006, fall: 0.014, clean: true },
      { make: 'sine', from: note * 3.4, to: note * 0.85, glide: 0.16 * size, level: 0.95, hold: 0.045 * size, fall: 0.1 * size },
      { make: 'sawtooth', from: note * 1.5, to: note * 0.85, glide: 0.18 * size, dull: 5, level: 0.38, hold: 0.04 * size, fall: 0.1 * size },
      { make: 'sawtooth', from: note * 1.64, to: note * 0.93, glide: 0.18 * size, dull: 5, level: 0.36, hold: 0.04 * size, fall: 0.1 * size },
      { make: 'noise', from: 1900, to: 160, glide: 0.35 * size, band: 'lowpass', level: 0.8, hold: 0.012, fall: 0.06 * size },
      ...rubbles(0.26, 0.13 * size, 5),
    ],
  }),
  air: ({ from, to, crest, tail }) => ({
    heat: 1,
    layers: [
      { make: 'noise', from: from * 0.6, to: to * 0.5, glide: crest, q: 1.4, level: 1.7, attack: crest, fall: tail * 1.6 },
      { make: 'sine', from: 70, to: 150, glide: crest, level: 0.3, attack: crest, fall: tail },
    ],
  }),
  shot: ({ note, weight: w }) => ({
    heat: 2.2 + w,
    layers: [
      { make: 'sawtooth', from: note * 4, to: note * 0.7, glide: 0.07 + w * 0.08, dull: 1.6, level: 0.55, hold: 0.02 + w * 0.04, fall: 0.035 + w * 0.06 },
      { make: 'sine', from: note * 2, to: note * 0.7, glide: 0.06, level: 0.75, hold: 0.02 + w * 0.05, fall: 0.035 + w * 0.07 },
      { make: 'noise', from: 1900, to: 400, glide: 0.09, q: 0.6, level: 0.7, hold: 0.004, fall: 0.016 + w * 0.03 },
    ],
  }),
  metal: ({ notes, weight: w, ring }) => ({
    heat: 1.6,
    layers: [
      ...notes.flatMap((f, i): Layer[] => [1, 1.013].map((d) => ({ make: 'triangle', from: f * 0.75 * d, level: 0.26 / (1 + i * 0.4), hold: 0.008, fall: (ring * 1.7) / (1 + i * 0.3) }))),
      { make: 'sine', from: 320, to: 120, glide: 0.04, level: 0.8 * w, hold: 0.03, fall: 0.06 },
      { make: 'noise', from: 2200, q: 0.6, level: 0.5, hold: 0.002, fall: 0.012 },
    ],
  }),
  cry: ({ from, to, length, rough }) => ({
    heat: 1.3 + rough * 1.6,
    layers: [1, 1.03, 0.5].map((d): Layer => ({ make: 'sawtooth', from: from * 0.85 * d, to: to * 0.8 * d, glide: length * 1.2, dull: 3.2, level: 0.27, attack: 0.01, hold: length * 0.6, fall: length * 0.24 })),
  }),
}

/** Separate pieces hitting the floor, fewer and duller as they go. */
function rubbles(level: number, spread: number, n: number): Layer[] {
  return Array.from({ length: n }, (_, i) => ({
    make: 'noise', from: 900 / (1 + i * 0.35), to: 300 / (1 + i * 0.2), glide: 0.06, q: 1.6, level: level / (1 + i * 0.25), after: spread * (0.6 + i + Math.random() * 0.5), hold: 0.006, fall: 0.022 + spread * 0.12, clean: true,
  }))
}
