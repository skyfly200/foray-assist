// Run: node --experimental-strip-types --test tests/neon-migrations.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { generate } from '../scripts/neon/convert.mjs'

const dir = new URL('../neon/migrations/', import.meta.url)

test('neon/migrations matches what the converter writes from supabase/migrations', () => {
  const expected = generate()
  assert.deepEqual(readdirSync(dir).sort(), Object.keys(expected).sort(), 'run node scripts/neon/convert.mjs')
  for (const [name, sql] of Object.entries(expected)) {
    assert.equal(readFileSync(new URL(name, dir), 'utf8'), sql, `${name} is stale: run node scripts/neon/convert.mjs`)
  }
})

test('nothing Supabase-only is left in the converted SQL', () => {
  for (const [name, sql] of Object.entries(generate())) {
    const code = sql.replace(/--[^\n]*/g, '')
    for (const left of [/\bstorage\./, /\bauth\.users\b/, /email_confirmed_at/, /\banon\b/, /service_role/]) {
      assert.doesNotMatch(code, left, `${name} still has ${left}`)
    }
  }
})
