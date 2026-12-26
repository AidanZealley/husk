import type * as THREE from 'three'
import type { Finish } from '../finish'
import { type Ink, type Joints, mixPaint, type Paint, type Palette } from '../gear/kit'
import type { SpellId } from '../../sim/spells'
import { FOCI } from '../spells/looks'
import type { Arms, Hand } from './catalogue'
import { earlier } from './earlier'
import { guns } from './guns'
import { swords } from './swords'

export * from './catalogue'

/**
 * Builds one onto the hand that holds it, which is at 0, pointing along +Z. A sword's point is at 1.9 and a heavy sword's at 2.15,
 * with the cutting edge along -Y and bare grip from -0.3 (or -0.4) to 0.1. A gun ends by 0.76, and its barrel is about 0.1 above the hand.
 */
export type Build = (at: THREE.Group, p: Paint, move: Joints['move']) => void
/** Its paints are its own, so it looks the same with any armour. `glow` is also the colour of its trail or its shots. */
export type Model = { colors: Omit<Palette, 'aura'>; finish?: Partial<Record<Ink, Finish>>; build: Build }
/** `barrel` is the middle of the end its shots leave from: how high above the hand, and how far ahead. */
export type GunModel = Model & { barrel: readonly [up: number, ahead: number] }

const MODELS: { weapon: Record<Arms['weapon'], Model>; gun: Record<Arms['gun'], GunModel> } = {
  weapon: { ...earlier.weapon, ...swords },
  gun: { ...earlier.gun, ...guns },
}
const modelIn = (hand: Hand, arms: Arms) => (MODELS[hand] as Record<string, Model>)[arms[hand]]
/** The colour of the light each one gives off. */
export const glowsOf = (arms: Arms) => ({ weapon: modelIn('weapon', arms).colors.glow, gun: modelIn('gun', arms).colors.glow })

/** What is in the other hand: a spell, if there is one, and otherwise the gun. */
const otherIn = ({ gun }: Arms, spell: SpellId | null) => (spell ? FOCI[spell] : MODELS.gun[gun])
/** Where a shot or a spell leaves it, in the space of the joint it is built on. */
export const barrelOf = (arms: Arms, spell: SpellId | null) => { const [y, z] = otherIn(arms, spell).barrel; return { x: 0, y, z } }

const paints = new Map<Model, Paint>()
function make(m: Model, at: THREE.Group, move: Joints['move']) {
  if (!paints.has(m)) paints.set(m, mixPaint(m.colors, m.finish))
  m.build(at, paints.get(m)!, move)
}
/** Puts both in the hero's hands. */
export function wield(joints: Joints, arms: Arms, spell: SpellId | null = null) {
  make(modelIn('weapon', arms), joints.hand, joints.move)
  make(otherIn(arms, spell), joints.gun, joints.move)
}
/** One of them by itself. */
export const lay = (hand: Hand, id: string, at: THREE.Group, move: Joints['move']) => make((MODELS[hand] as Record<string, Model>)[id], at, move)
