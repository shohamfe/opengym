// The biggest size at which a name (yours, so any length) still fits its box: no word may be
// wider than `width`, and no more than `lines` lines. Gabarito 900 runs about .56em a letter.
export function fitTitle(name, width, max, lines = 2) {
  const words = String(name || '').trim().split(/\s+/)
  const rows = size => {
    const per = width / (size * 0.56)
    let n = 1, len = 0
    for (const w of words) {
      if (w.length > per) return Infinity
      if (len && len + 1 + w.length > per) { n++; len = w.length } else len += (len ? 1 : 0) + w.length
    }
    return n
  }
  let size = max
  while (size > 20 && rows(size) > lines) size--
  return size
}
