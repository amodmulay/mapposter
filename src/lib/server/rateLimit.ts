/** Drops the entries that were added first until the map fits the limit. */
export function dropOldest<T>(map: Map<string, T>, limit: number) {
  while (map.size > limit) map.delete(map.keys().next().value!);
}

/**
 * Limits how often one client may call a route. Counts live in memory, so each server instance
 * has its own.
 */
export function createLimiter({ limit, windowMs, maxClients = 5000 }: { limit: number; windowMs: number; maxClients?: number }) {
  const clients = new Map<string, { count: number; resets: number }>();
  /** Returns false once the client is over the limit. */
  return (client: string, now = Date.now()): boolean => {
    const entry = clients.get(client);
    if (!entry || entry.resets <= now) {
      clients.delete(client);
      clients.set(client, { count: 1, resets: now + windowMs });
      dropOldest(clients, maxClients);
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

export function clientAddress(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
