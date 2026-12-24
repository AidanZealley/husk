import type { Kit, Layer } from './layers'

/** A. Thick and thumping: a drum machine turned up too far, close and dry. */
export const thick: Kit = {
  rate: 44100,
  room: { seconds: 0.28, shape: (t) => (1 - t) ** 3, dark: 1900, send: 0.3 },
  level: 1,
  dip: 0.6,
  blow: ({ weight: w, note, edge, rubble }) => ({
    heat: 1.5 + w * 1.6,
    layers: [
      { make: 'sine', from: note * 3, to: note, glide: 0.022 + w * 0.012, level: 0.95, hold: 0.03 + w * 0.05, fall: 0.034 + w * 0.05 },
      { make: 'sawtooth', from: note * 1.6, to: note, glide: 0.03, dull: 4, level: 0.4, hold: 0.02 + w * 0.03, fall: 0.03 + w * 0.035 },
      { make: 'triangle', from: note * 2.5, to: note * 1.98, glide: 0.02, level: 0.3, hold: 0.015, fall: 0.025 },
      { make: 'noise', from: 1700, to: 500, glide: 0.04, q: 0.7, level: 0.75 * edge, hold: 0.004, fall: 0.012 + w * 0.01 },
      { make: 'noise', from: 3800, band: 'highpass', level: 0.38 * edge, hold: 0.002, fall: 0.006, clean: true },
      { make: 'noise', from: 800, to: 260, band: 'lowpass', level: 0.3 * rubble, after: 0.03, attack: 0.01, hold: 0.03, fall: 0.03 + rubble * 0.045 },
    ],
  }),
  boom: ({ note, size, edge }) => ({
    heat: 3.2,
    layers: [
      { make: 'sine', from: note * 3.6, to: note, glide: 0.05, level: 1, hold: 0.1 * size, fall: 0.11 * size },
      { make: 'sawtooth', from: note * 2, to: note * 0.98, glide: 0.06, dull: 4, level: 0.5, hold: 0.07 * size, fall: 0.08 * size },
      { make: 'triangle', from: note * 3, to: note * 2, glide: 0.04, level: 0.35, hold: 0.04, fall: 0.05 * size },
      { make: 'noise', from: 2200, to: 260, glide: 0.12 * size, band: 'lowpass', level: 0.8, hold: 0.015, fall: 0.04 * size },
      { make: 'noise', from: 3400, band: 'highpass', level: 0.4 * edge, hold: 0.003, fall: 0.01, clean: true },
      { make: 'noise', from: 600, to: 220, band: 'lowpass', level: 0.22, after: 0.05, attack: 0.02, hold: 0.06 * size, fall: 0.11 * size },
    ],
  }),
  air: ({ from, to, crest, tail }) => ({
    heat: 1,
    layers: [
      { make: 'noise', from, to: to * 0.75, glide: crest, q: 1, level: 0.75, attack: crest, fall: tail },
      { make: 'noise', from: 140, to: 320, glide: crest, q: 1.2, level: 0.8, attack: crest, fall: tail },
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
