import type * as THREE from 'three'
import type { Finish } from '../finish'
import { type Ink, type Joints, mixPaint, type Paint, type Palette } from '../gear/kit'
import { type Arms, type Hand, HANDS } from './catalogue'
import { earlier } from './earlier'
import { guns } from './guns'
import { swords } from './swords'

export * from './catalogue'

/**
 * Builds one onto the hand that holds it, which is at 0, pointing along +Z. A sword's point is at 1.9 and a heavy sword's at 2.15,
 * with the cutting edge along -Y and bare grip from -0.3 (or -0.4) to 0.1. A gun ends by 0.75, and its barrel is about 0.1 above the hand.
 */
export type Build = (at: THREE.Group, p: Paint, move: Joints['move']) => void
/** Its paints are its own, so it looks the same with any armour. `glow` is also the colour of its trail or its shots. */
export type Model = { colors: Omit<Palette, 'aura'>; finish?: Partial<Record<Ink, Finish>>; build: Build }

const MODELS: { [H in Hand]: Record<Arms[H], Model> } = {
  weapon: { ...earlier.weapon, ...swords },
  gun: { ...earlier.gun, ...guns },
}
const modelIn = (hand: Hand, arms: Arms) => (MODELS[hand] as Record<string, Model>)[arms[hand]]
/** The colour of the light each one gives off. */
export const glowsOf = (arms: Arms) => ({ weapon: modelIn('weapon', arms).colors.glow, gun: modelIn('gun', arms).colors.glow })

const paints = new Map<Model, Paint>()
/** Puts both in the hero's hands. */
export function wield(joints: Joints, arms: Arms) {
  for (const hand of HANDS) {
    const m = modelIn(hand, arms)
    if (!paints.has(m)) paints.set(m, mixPaint(m.colors, m.finish))
    m.build(hand === 'weapon' ? joints.hand : joints.gun, paints.get(m)!, joints.move)
  }
}
