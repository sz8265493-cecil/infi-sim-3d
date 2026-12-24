// 240 accepted byte values give each face exactly 12 possible inputs.
// Discard the remaining 16 bytes and draw again to avoid modulo bias.
export function rollD20(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff) {
    throw new RangeError('D20 count must be a nonnegative array length')
  }
  if (!n) return []
  const rolls = new Array(n)
  const bytes = new Uint8Array(Math.min(n, 4096))
  let i = 0
  while (i < n) {
    const count = Math.min(bytes.length, n - i)
    crypto.getRandomValues(count === bytes.length ? bytes : bytes.subarray(0, count))
    for (let j = 0; j < count; j++) {
      const byte = bytes[j]
      if (byte < 240) rolls[i++] = 1 + byte % 20
    }
  }
  return rolls
}
