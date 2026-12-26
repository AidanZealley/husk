import { moveSpell } from './casting.ts'
import { type Run, STEP } from './run.ts'
import { moveSignature } from './signatures.ts'
import type { Tune } from './tune.ts'

/** Moves on everything that outlives the hand that did it, and ends it. Nothing else does either. One may leave another behind, which begins a step later. What each does is with whoever adds them: `signatures.ts` and `casting.ts`. */
export function moveStrikes(run: Run, tune: Tune) {
  const now = run.strikes
  run.strikes = []
  const left = now.filter((s) => {
    s.t += STEP
    return 'signature' in s ? moveSignature(run, s, tune) : moveSpell(run, s, tune)
  })
  run.strikes = [...left, ...run.strikes]
}
