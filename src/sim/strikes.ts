import { moveSpell } from './casting.ts'
import { type Run, STEP } from './run.ts'
import { moveSignature } from './signatures.ts'
import type { Tune } from './tune.ts'

/** Moves on everything that outlives the hand that did it, and ends it. Nothing else does either. What each does is with whoever adds them: `signatures.ts` and `casting.ts`. */
export function moveStrikes(run: Run, tune: Tune) {
  run.strikes = run.strikes.filter((s) => {
    s.t += STEP
    return 'signature' in s ? moveSignature(run, s, tune) : moveSpell(run, s, tune)
  })
}
