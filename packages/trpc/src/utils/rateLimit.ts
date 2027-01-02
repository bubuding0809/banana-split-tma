const windows = new Map<string, { count: number; endsAt: number }>();

/**
 * False once `key` had `limit` turns in this window. Each server instance
 * counts for itself, so this only stops a runaway client.
 */
export const takeTurn = (key: string, limit: number, windowMs: number) => {
  const now = Date.now();
  const current = windows.get(key);
  if (current && current.endsAt > now) return ++current.count <= limit;
  for (const [old, { endsAt }] of windows)
    if (endsAt <= now) windows.delete(old);
  windows.set(key, { count: 1, endsAt: now + windowMs });
  return true;
};
