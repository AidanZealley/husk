import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { MATERIALS } from '../src/profile/economy.ts'
import { ITEMS } from '../src/profile/items.ts'

test('everything that can be owned or picked up has an icon, and its own', () => {
  const { cells } = JSON.parse(readFileSync(new URL('../src/render/icons.json', import.meta.url), 'utf8'))
  assert.deepEqual(Object.keys(cells).sort(), [...ITEMS, ...MATERIALS].sort(), 'run pnpm icons')
  assert.equal(new Set(Object.values(cells)).size, ITEMS.length + MATERIALS.length)
})
