import { CUES, cuesOf } from './cues'
import { type Kit, record } from './layers'
import type { Style } from './style'

/** A style made entirely by code, from one kit. It has one room, wherever the hero is. */
export async function synth(ctx: BaseAudioContext, kit: Kit): Promise<Style> {
  const { room, level, warnings, dip } = kit
  const n = Math.ceil(room.seconds * ctx.sampleRate)
  const walls = ctx.createBuffer(2, n, ctx.sampleRate)
  // A different echo in each ear is what makes it a place.
  for (const side of [0, 1]) {
    const d = walls.getChannelData(side)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * room.shape(i / n)
  }
  return {
    mixes: CUES, tapes: await record(kit, CUES), level, warnings, dip, hush: { to: 0.25, hold: 0.08 },
    notes: (e) => cuesOf(e)?.filter((id) => id in CUES).map((id) => ({ id })) ?? null,
    echo: () => ({ walls, send: room.send, dark: room.dark }),
  }
}
