import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onward } from '../src/app/menu.ts'

const ACROSS = 6

const columns = [['a', 'b', 'c'], ['d', 'e']], things = (from: string, n: number) => Array.from({ length: n }, (_, i) => `${from}${i}`)
const walk = (from: string, ways: string, grids: string[][], cols: string[][] = columns) => [...ways].reduce((at, w) => onward(at, ({ u: 'up', d: 'down', l: 'left', r: 'right' } as const)[w as 'u']!, cols, grids, ACROSS), from)

test('a stick leads through the columns into the bag and back', () => {
  const grids = [things('x', 14)]
  assert.equal(walk('a', 'r', grids), 'd')
  assert.equal(walk('c', 'r', grids), 'e', 'a shorter column is entered at its end')
  assert.equal(walk('e', 'r', grids), `x${ACROSS}`, 'and the bag in the same row')
  assert.equal(walk('x0', 'l', grids), 'd')
  assert.equal(walk('x5', 'r', grids), 'x5', 'a row ends')
  assert.equal(walk('x10', 'd', grids), 'x13', 'the short last row is reached from every column')
  assert.equal(walk('a', 'ulud', grids), 'b')
})
test('two grids are gone through as one, and none leads nowhere', () => {
  const grids = [things('x', 8), things('y', 2)]
  assert.equal(walk('x7', 'd', grids), 'y1')
  assert.equal(walk('x11', 'd', [things('x', 12), things('y', 2)]), 'y1')
  assert.equal(walk('y0', 'u', grids), 'x6')
  assert.equal(walk('x0', 'l', grids, []), 'x0', 'without columns there is nothing left of it')
  assert.equal(walk('d', 'r', [[]]), 'd', 'an empty bag is not gone into')
})
