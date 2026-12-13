type Session = Pick<Storage, "getItem" | "setItem">;
type RequestViews = (url: string, init: RequestInit) => Promise<Response>;

function methodFor(slug: string, storage: () => Session) {
  try {
    const session = storage();
    const key = `viewed:${slug}`;
    if (session.getItem(key) !== null) return "GET";
    // Reserve the attempt before dispatch. A lost response can still mean
    // the increment succeeded. Remounts may read but must not replay it.
    session.setItem(key, "1");
    return "POST";
  } catch {
    return "GET";
  }
}

export function createViewLoader(
  storage: () => Session,
  request: RequestViews,
) {
  const pending = new Map<string, Promise<number | null>>();

  async function load(slug: string) {
    try {
      const response = await request(`/api/views/${encodeURIComponent(slug)}`, {
        method: methodFor(slug, storage),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const data: unknown = await response.json();
      if (!data || typeof data !== "object" || !("views" in data)) return null;
      const { views } = data;
      return typeof views === "number" &&
        Number.isSafeInteger(views) &&
        views >= 0
        ? views
        : null;
    } catch {
      return null;
    }
  }

  return (slug: string) => {
    const current = pending.get(slug);
    if (current) return current;
    const next = load(slug).finally(() => pending.delete(slug));
    pending.set(slug, next);
    return next;
  };
}

export const loadViews = createViewLoader(
  () => window.sessionStorage,
  (url, init) => fetch(url, init),
);
