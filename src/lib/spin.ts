/**
 * The tie-break for a room with several matches: one key, chosen from a hash of `seed` (the room id)
 * and the keys. Everyone with the same matches lands on the same title, without storing anything.
 * A new match changes the result, since there's something new to choose from.
 */
export function spinWinner(seed: string, keys: string[]): string | null {
  if (keys.length === 0) return null;
  const sorted = [...keys].sort();
  // FNV-1a: small, fast and spreads well enough to pick from a handful.
  let hash = 0x811c9dc5;
  for (const char of `${seed}|${sorted.join(",")}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return sorted[(hash >>> 0) % sorted.length];
}
