/**
 * Small subsequence fuzzy matcher. Returns a score (higher is better) and the
 * matched character indices, or null when `query` is not a subsequence.
 * Consecutive matches, word-boundary matches and matches in the file name
 * (after the last "/") score higher.
 */
export interface FuzzyMatch {
  score: number;
  indices: number[];
}

export function fuzzyMatch(query: string, target: string): FuzzyMatch | null {
  if (!query) return { score: 0, indices: [] };
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  const nameStart = target.lastIndexOf('/') + 1;
  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    if (ch === ' ') continue;
    const found = t.indexOf(ch, ti);
    if (found === -1) return null;
    let s = 1;
    if (found === prev + 1) s += 5;
    const before = target[found - 1];
    if (found === 0 || before === '/' || before === '.' || before === '-' || before === '_') s += 4;
    else if (target[found] !== t[found] && before === before?.toLowerCase()) s += 3; // camelCase hump
    if (found >= nameStart) s += 2;
    score += s;
    indices.push(found);
    prev = found;
    ti = found + 1;
  }
  score -= target.length * 0.02;
  return { score, indices };
}
