const segment = {
  id: /^[0-9a-f]{32}$/,
  database: /^[A-Za-z][A-Za-z0-9_]{0,29}$/,
  number: /^\d{1,9}$/,
  /** An index as ArcadeDB names it, such as Book[isbn]. */
  index: /^[\w.]{1,80}\[[\w,.]{1,120}\]$/,
  /** What a learner looks for in an index, behind a sign that keeps the part of the path from being empty. */
  key: /^=[^\p{Cc}]{0,200}$/u,
};

/** Every request a page may make. Anything else stops here. */
const routes: [method: string, ...path: (string | RegExp)[]][] = [
  ["GET", "health"],
  ["GET", "sessions"],
  ["POST", "sessions"],
  ["DELETE", "sessions", segment.id],
  ["POST", "sessions", segment.id, "execute"],
  ["POST", "sessions", segment.id, "act"],
  ["POST", "sessions", segment.id, "databases"],
  ["DELETE", "sessions", segment.id, "databases", segment.database],
  ["GET", "sessions", segment.id, "structure", segment.database],
  ["GET", "sessions", segment.id, "graph", segment.database],
  ["GET", "sessions", segment.id, "files", segment.database],
  ["GET", "sessions", segment.id, "page", segment.database, segment.number, segment.number],
  ["GET", "sessions", segment.id, "indexes", segment.database],
  ["GET", "sessions", segment.id, "index", segment.database, segment.index, segment.key],
];

const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * Says why a request may not reach the runner, or null when it may. The labs run on the learner's own
 * computer, so a page of another site must not be able to use them, also not through a name that points here.
 */
export function mayPass(method: string, path: string[], headers: Headers): string | null {
  const known = routes.some(
    ([wanted, ...parts]) =>
      wanted === method &&
      parts.length === path.length &&
      parts.every((part, at) => (typeof part === "string" ? part === path[at] : part.test(path[at] ?? ""))),
  );
  if (!known) return "Unknown request.";
  const host = headers.get("host") ?? "";
  const allowed = (process.env.LAB_ALLOWED_HOSTS ?? "").split(",").filter(Boolean);
  if (!local.test(host) && !allowed.includes(host)) return "The labs answer on this computer only.";
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return "The request comes from another site.";
  if (method === "GET") return null;
  const origin = headers.get("origin");
  if (origin !== `http://${host}` && origin !== `https://${host}`)
    return "The request comes from another site.";
  if (method === "POST" && !headers.get("content-type")?.startsWith("application/json")) return "Send JSON.";
  return null;
}
