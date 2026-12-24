import type { Kit, Layer } from './layers'

/** A. Thick and thumping: a drum machine turned up too far, close and dry. */
export const thick: Kit = {
  rate: 44100,
  room: { seconds: 0.28, shape: (t) => (1 - t) ** 3, dark: 1900, send: 0.3 },
  level: 0.88,
  warnings: 2.4,
  dip: 0.6,
  blow: ({ weight: w, note, edge, rubble }) => ({
    heat: 1.4 + w * 1.4,
    layers: [
      // The beater, over the top of everything else for its first instant.
      { make: 'sine', from: note * 5, to: note * 1.8, glide: 0.012, level: 0.8 + edge * 0.4, hold: 0.004, fall: 0.008, clean: true },
      { make: 'noise', from: 3200, band: 'highpass', level: 0.4 * edge, hold: 0.002, fall: 0.005, clean: true },
      { make: 'sine', from: note * 3, to: note, glide: 0.02 + w * 0.012, level: 0.9, hold: 0.008 + w * 0.022, fall: 0.022 + w * 0.026 },
      { make: 'sawtooth', from: note * 1.6, to: note, glide: 0.03, dull: 4, level: 0.4, hold: 0.006 + w * 0.016, fall: 0.018 + w * 0.02 },
      { make: 'triangle', from: note * 2.5, to: note * 1.98, glide: 0.02, level: 0.3, hold: 0.006, fall: 0.016 },
      { make: 'noise', from: 1700, to: 500, glide: 0.04, q: 0.7, level: 0.75 * edge, hold: 0.004, fall: 0.01 + w * 0.01 },
      { make: 'noise', from: 800, to: 260, band: 'lowpass', level: 0.2 * rubble, after: 0.03, attack: 0.01, hold: 0.02, fall: 0.02 + rubble * 0.03, clean: true },
    ],
  }),
  boom: ({ note, size, edge }) => ({
    heat: 2.8,
    layers: [
      { make: 'sine', from: note * 5, to: note * 1.8, glide: 0.018, level: 1.1 + edge * 0.4, hold: 0.006, fall: 0.014, clean: true },
      { make: 'noise', from: 3000, band: 'highpass', level: 0.42 * edge, hold: 0.003, fall: 0.009, clean: true },
      { make: 'sine', from: note * 3.6, to: note, glide: 0.05, level: 0.95, hold: 0.035 * size, fall: 0.055 * size },
      { make: 'sawtooth', from: note * 2, to: note * 1.02, glide: 0.06, dull: 4, level: 0.5, hold: 0.03 * size, fall: 0.045 * size },
      { make: 'triangle', from: note * 3, to: note * 2, glide: 0.04, level: 0.35, hold: 0.02, fall: 0.04 * size },
      { make: 'noise', from: 2200, to: 260, glide: 0.12 * size, band: 'lowpass', level: 0.8, hold: 0.01, fall: 0.03 * size },
      { make: 'noise', from: 700, to: 240, band: 'lowpass', level: 0.24, after: 0.05, attack: 0.02, hold: 0.04 * size, fall: 0.08 * size, clean: true },
    ],
  }),
  air: ({ from, to, crest, tail }) => ({
    heat: 1,
    layers: [
      { make: 'noise', from, to: to * 0.75, glide: crest, q: 1, level: 1.5, attack: crest, fall: tail },
      { make: 'noise', from: 140, to: 320, glide: crest, q: 1.2, level: 2, attack: crest, fall: tail },
    ],
  }),
  shot: ({ note, weight: w }) => ({
    heat: 1.8 + w * 1.4,
    layers: [
      { make: 'square', from: note * 5, to: note, glide: 0.035 + w * 0.03, dull: 2, level: 0.55, hold: 0.015 + w * 0.03, fall: 0.018 + w * 0.04 },
      { make: 'sine', from: note * 2.4, to: note * 0.9, glide: 0.03, level: 0.7, hold: 0.02 + w * 0.05, fall: 0.022 + w * 0.05 },
      { make: 'noise', from: 2600, to: 700, glide: 0.05, q: 0.6, level: 0.6, hold: 0.003, fall: 0.012 + w * 0.02 },
    ],
  }),
  metal: ({ notes, weight: w, ring }) => ({
    heat: 1.6,
    layers: [
      ...notes.map((f, i): Layer => ({ make: 'triangle', from: f * 1.03, to: f, glide: 0.02, level: 0.42 / (1 + i * 0.4), hold: 0.006, fall: ring / (1 + i * 0.35) })),
      { make: 'sine', from: 380, to: 165, glide: 0.02, level: 0.7 * w, hold: 0.02, fall: 0.035 },
      { make: 'noise', from: 3000, q: 0.6, level: 0.5, hold: 0.002, fall: 0.008 },
    ],
  }),
  cry: ({ from, to, length, rough }) => ({
    heat: 1.2 + rough * 1.6,
    layers: [
      { make: 'sawtooth', from, to, glide: length, dull: 3, level: 0.45, attack: 0.006, hold: length * 0.55, fall: length * 0.14 },
      { make: 'square', from: from * 0.503, to: to * 0.503, glide: length, dull: 5, level: 0.35 * rough, attack: 0.006, hold: length * 0.5, fall: length * 0.14 },
    ],
  }),
}
