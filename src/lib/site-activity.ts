const listeners = new Set<() => void>();
let count = 0;

function notify() {
  for (const listener of listeners) listener();
}

export function beginActivity() {
  count++;
  if (count === 1) notify();

  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    count--;
    if (count === 0) notify();
  };
}

export function subscribeActivity(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function activityPending() {
  return count > 0;
}

export function activityDuringServerRender() {
  return false;
}

export async function withActivity<T>(work: () => Promise<T>): Promise<T> {
  const finish = beginActivity();
  try {
    return await work();
  } finally {
    finish();
  }
}

// Next uses these headers for interactive renders, actions and speculative prefetches.
export function isSiteRequest(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  origin: string,
  baseHref = origin,
) {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url ?? String(input), baseHref);
  if (url.origin !== origin) return false;
  if (url.pathname === "/api/analytics") return false;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return true;

  const headers = new Headers(init?.headers ?? request?.headers);
  if (headers.has("next-action")) return true;
  return (
    headers.get("rsc") === "1" &&
    !headers.has("next-router-prefetch") &&
    !headers.has("next-router-segment-prefetch") &&
    !headers.get("purpose")?.includes("prefetch") &&
    !headers.get("sec-purpose")?.includes("prefetch")
  );
}
