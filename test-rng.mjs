#!/usr/bin/env node
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Load the browser ES module without changing package.json or Node globals.
const source = await readFile(new URL('./d20.js', import.meta.url), 'utf8')
const load = (prefix = '') => import('data:text/javascript;base64,' +
  Buffer.from(prefix + '\n' + source).toString('base64'))
const { rollD20 } = await load()

function histogram(rolls) {
  const bins = Array(20).fill(0)
  for (const face of rolls) {
    assert.ok(Number.isInteger(face) && face >= 1 && face <= 20)
    bins[face - 1]++
  }
  return bins
}

// Only the test module receives a synthetic byte stream. Force all rejected
// values first, then visit each accepted byte once, including 0 and 239.
const fixture = await load(`
  let consumed = 0
  export const used = () => consumed
  const crypto = {getRandomValues(bytes) {
    if (consumed + bytes.length > 256) throw new Error('Unexpected extra draw')
    for (let i = 0; i < bytes.length; i++) bytes[i] = (240 + consumed++) % 256
    return bytes
  }}
`)
assert.deepEqual(fixture.rollD20(0), [])
assert.equal(fixture.used(), 0)
const sequence = fixture.rollD20(240)
assert.equal(fixture.used(), 256)
assert.deepEqual(sequence, Array.from({length: 240}, (_, i) => i % 20 + 1))
assert.deepEqual(histogram(sequence), Array(20).fill(12))
for (const n of [-1, 0.5, NaN, Infinity, 2 ** 32]) assert.throws(() => rollD20(n), RangeError)
const unavailable = await load("const crypto = {getRandomValues() { throw new Error('Unavailable') }}")
assert.throws(() => unavailable.rollD20(1), /Unavailable/)
console.log('All 256 byte cases passed. Each face has 12 accepted byte values.')

// Live samples are descriptive. Equal sequences or unusual histograms are
// possible for fair dice and should never trigger a reroll or failed build.
for (let sample = 1; sample <= 2; sample++) {
  const rolls = rollD20(12)
  assert.equal(rolls.length, 12)
  histogram(rolls)
  console.log('Live sample', sample, rolls.join(' '))
}
const n = 100000
const rolls = rollD20(n)
assert.equal(rolls.length, n)
const bins = histogram(rolls)
const expected = n / 20
const chiSquare = bins.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0)
console.log('Faces 1–20', bins.join(' '))
console.log(JSON.stringify({n, expected, min: Math.min(...bins), max: Math.max(...bins),
  mean: rolls.reduce((s, v) => s + v, 0) / n, chiSquare, df: 19}))
