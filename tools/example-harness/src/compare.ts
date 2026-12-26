/** Key order carries no meaning in JSON, so both sides are compared in one order. */
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, entry]) => [key, ordered(entry)]),
  );
}

const canonical = (value: unknown) => JSON.stringify(ordered(value));

/** What stays on the screen: no colors, no masked password, and only the last state of a progress line. */
export function plainOutput(text: string): string {
  return (
    text
      // eslint-disable-next-line no-control-regex
      .replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "")
      // eslint-disable-next-line no-control-regex
      .replace(/(?:\u0008\*)+/g, "*")
      .replace(/\r+\n/g, "\n")
      .replace(/^.*\r/gm, "")
      .replace(/[ \t]+$/gm, "")
      .trim()
  );
}

/** True when the output is the expected text. "…" stands for anything, also several lines. */
export function matchesText(output: string, expected: string): boolean {
  const pattern = plainOutput(expected)
    .split("…")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("[\\s\\S]*?");
  return new RegExp(`^${pattern}$`).test(plainOutput(output));
}

/** Rows must be equal, in the same order. */
export function matchesRows(rows: unknown, expected: string): boolean {
  return canonical(rows) === canonical(JSON.parse(expected));
}

/** Nothing is written down before it has gone through here. */
export function withoutSecrets(text: string, password: string, folder: string): string {
  const inHeader = Buffer.from(`root:${password}`).toString("base64");
  return text
    .replaceAll(password, "<password>")
    .replaceAll(inHeader, "<password>")
    .replaceAll(folder, "<folder>");
}
