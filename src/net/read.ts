/**
 * Reads what came from somebody else's machine. A reader gives a clean copy of what it expects, holding nothing else, or throws. So
 * whatever comes out of one has the type it says, names this build knows, and numbers that are finite and in range.
 */
export type Read<T> = (v: unknown) => T

const fail = (what: string): never => { throw new Error(`Expected ${what}`) }

export const num = (least: number, most: number): Read<number> => (v) => (typeof v === 'number' && v >= least && v <= most ? v : fail(`a number from ${least} to ${most}`))
export const int = (least: number, most: number): Read<number> => (v) => (Number.isInteger(num(least, most)(v)) ? (v as number) : fail('a whole number'))
export const flag: Read<boolean> = (v) => (typeof v === 'boolean' ? v : fail('yes or no'))
export const text = (most: number): Read<string> => (v) => (typeof v === 'string' && v.length <= most ? v : fail('a short text'))
export const one = <const T extends string | number | boolean>(...all: readonly T[]): Read<T> => (v) => (all.includes(v as T) ? (v as T) : fail(`one of ${all.join(', ')}`))
/** One of the names in a table. Names every object has, such as `constructor`, are not in it. */
export const key = <T extends object>(table: T): Read<keyof T & string> => one(...(Object.keys(table) as (keyof T & string)[]))
export const nil = <T>(read: Read<T>): Read<T | null> => (v) => (v === null ? null : read(v))
/** For what may be left out. */
export const may = <T>(read: Read<T>): Read<T | undefined> => (v) => (v === undefined ? undefined : read(v))
export const list = <T>(read: Read<T>, most: number): Read<T[]> => (v) => (Array.isArray(v) && v.length <= most ? v.map(read) : fail(`a list of at most ${most}`))
export const pair = <A, B>(a: Read<A>, b: Read<B>): Read<[A, B]> => (v) => (Array.isArray(v) && v.length === 2 ? [a(v[0]), b(v[1])] : fail('a pair'))

type Fields<T> = { [K in keyof Required<T>]: Read<T[K]> }
const plain = (v: unknown) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : fail('an object'))
/** Every field has to be named here, so adding one to the type without saying how to read it does not compile. */
export const shape = <T extends object>(fields: Fields<T>): Read<T> => (v) => {
  const from = plain(v)
  const to: Record<string, unknown> = {}
  for (const k of Object.keys(fields)) {
    const got = (fields as Record<string, Read<unknown>>)[k](Object.hasOwn(from, k) ? from[k] : undefined)
    if (got !== undefined) to[k] = got
  }
  return to as T
}
/** One of several shapes, told apart by their `kind`. */
export const kinds = <T extends { kind: string }>(all: { [K in T['kind']]: Read<unknown> }): Read<T> => (v) => {
  const { kind } = plain(v)
  return { kind, ...(all[key(all)(kind)](v) as object) } as T
}
export const both = <A, B>(a: Read<A>, b: Read<B>): Read<A & B> => (v) => ({ ...a(v), ...b(v) })
