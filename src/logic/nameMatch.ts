// Compares two names and returns how alike they are, from 0 to 100.
// Used for "name on PAN vs legal name" and "name at bank vs legal name".

// Common short forms are treated as the full word.
const SHORT_FORMS: Record<string, string> = {
  PVT: 'PRIVATE',
  LTD: 'LIMITED',
  CO: 'COMPANY',
  '&': 'AND',
};

// "Cloud Nine Cushions Pvt. Ltd." -> ["CLOUD", "NINE", "CUSHIONS", "PRIVATE", "LIMITED"]
export function nameWords(name: string): string[] {
  return name
    .toUpperCase()
    .replace(/&/g, ' & ')
    .replace(/[^A-Z0-9& ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => SHORT_FORMS[word] ?? word);
}

// How well does one word match another? 1 = same, 0.6 = an initial ("T" for "TARA"), 0 = different.
function wordScore(a: string, b: string): number {
  if (a === b) return 1;
  if ((a.length === 1 && b.startsWith(a)) || (b.length === 1 && a.startsWith(b))) return 0.6;
  return 0;
}

export function nameMatch(nameA: string, nameB: string): number {
  const a = nameWords(nameA);
  const b = nameWords(nameB);
  if (a.length === 0 || b.length === 0) return 0;

  // For every word in A, take its best match in B (each B word is used once).
  const unused = [...b];
  let matched = 0;
  for (const word of a) {
    let bestIndex = -1;
    let best = 0;
    unused.forEach((other, i) => {
      const s = wordScore(word, other);
      if (s > best) {
        best = s;
        bestIndex = i;
      }
    });
    if (bestIndex >= 0) {
      matched += best;
      unused.splice(bestIndex, 1);
    }
  }
  // 2 x matched words / total words in both names, as a percentage.
  return Math.round(((2 * matched) / (a.length + b.length)) * 100);
}
