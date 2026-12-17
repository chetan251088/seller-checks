const cache = globalThis as unknown as { rateHits?: Map<string, number[]> };

function hits(): Map<string, number[]> {
  cache.rateHits ??= new Map();
  return cache.rateHits;
}

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = hits();
  if (bucket.size > 5000) {
    for (const [name, times] of bucket) {
      if (times.every((time) => now - time >= windowMs)) bucket.delete(name);
    }
  }
  const recent = (bucket.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    bucket.set(key, recent);
    return false;
  }
  recent.push(now);
  bucket.set(key, recent);
  return true;
}
