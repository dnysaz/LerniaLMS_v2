export type RequestTrace = {
  at: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  userId: string | null;
  userName: string | null;
  role: string | null;
};

const MAX_TRACES = 400;
const traces: RequestTrace[] = [];

function sanitizePath(url: string): string {
  // Keep path + query but strip obvious secret-like query params.
  try {
    const u = new URL(url, "http://localhost");
    const blocked = ["token", "access_token", "refresh_token", "secret", "signature", "key"];
    for (const k of [...u.searchParams.keys()]) {
      if (blocked.includes(k.toLowerCase())) u.searchParams.set(k, "[redacted]");
    }
    const q = u.searchParams.toString();
    const path = u.pathname + (q ? `?${q}` : "");
    return path.slice(0, 300);
  } catch {
    return url.slice(0, 300);
  }
}

export function recordRequestTrace(trace: Omit<RequestTrace, "path"> & { path: string }): void {
  const path = sanitizePath(trace.path);
  // Skip noisy superadmin health polling endpoints from the visitor feed.
  if (
    path.startsWith("/v1/analytics/system-health") ||
    path.startsWith("/v1/analytics/visitors") ||
    path.startsWith("/analytics/system-health") ||
    path.startsWith("/analytics/visitors")
  ) return;
  traces.unshift({ ...trace, path });
  if (traces.length > MAX_TRACES) traces.length = MAX_TRACES;
}

export function getRecentRequestTraces(limit = 50, offset = 0): { items: RequestTrace[]; total: number; limit: number; offset: number; hasMore: boolean } {
  // Page size is 50 per UI request, but allow a larger window (up to buffer)
  // so "Load more" can request 50/100/150... without being capped back to 50.
  const safeLimit = Math.min(MAX_TRACES, Math.max(1, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const items = traces.slice(safeOffset, safeOffset + safeLimit);
  const nextOffset = safeOffset + items.length;
  return { items, total: traces.length, limit: safeLimit, offset: safeOffset, hasMore: nextOffset < traces.length };
}
