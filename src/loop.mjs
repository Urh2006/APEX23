// Match a short section of the tail to the head before blending. Vorbis
// decoders can disagree on padding, so calculate the overlap after decoding.
export function smoothLoop(samples, rate) {
  const size = samples.length
  const min = Math.round(rate * 0.0075)
  const max = Math.min(Math.floor(size / 6), Math.round(rate * 0.052))
  if (min < 2 || max < min) return samples

  let energy = 0
  for (let i = 1; i < size; i++) energy += (samples[i] - samples[i-1]) ** 2
  const jump = samples[0] - samples[size-1]
  if (jump * jump <= 16 * energy / (size - 1)) return samples

  let overlap = 0, best = 0.8
  for (let n = min; n <= max; n++) {
    let a = 0, b = 0, dot = 0
    // Strided correlation keeps the search cheap for low-frequency engines.
    for (let i = 0; i < n; i += 4) {
      const head = samples[i], tail = samples[size-n+i]
      a += head * head
      b += tail * tail
      dot += head * tail
    }
    const match = 2 * dot / (a + b)
    if (match > best) { best = match; overlap = n }
  }
  if (!overlap) return samples
  const result = samples.slice(overlap)
  for (let i = 0; i < overlap; i++) {
    const fade = 0.5 - 0.5 * Math.cos(Math.PI * i / (overlap - 1))
    result[size-2*overlap+i] = samples[size-overlap+i] * (1-fade) + samples[i] * fade
  }
  return result
}
