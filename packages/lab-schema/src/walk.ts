import type { Walk } from "./scenario.ts";

const identifier = /^[A-Za-z][A-Za-z0-9_]*$/;
const rid = /^#\d+:\d+$/;

/** Text as an SQL value. */
export function sqlText(value: string): string {
  return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
}

export function isIdentifier(value: string): boolean {
  return identifier.test(value);
}

/** A name in a statement. Names that are not plain stand between backticks. */
export function sqlName(value: string): string {
  return identifier.test(value) ? value : `\`${value.replaceAll("`", "")}\``;
}

/** The statement of a traversal. */
export function walkStatement(walk: Omit<Walk, "from">, start: string | Walk["from"]): string {
  if (typeof start === "string" && !rid.test(start)) throw new Error(`${start} is not a record id`);
  const from =
    typeof start === "string"
      ? start
      : `(SELECT FROM ${sqlName(start.type)} WHERE name = ${sqlText(start.name)})`;
  const edge = walk.edge ? `'${walk.edge.replaceAll("'", "")}'` : "";
  return [
    "SELECT @rid, name, $depth AS depth FROM (",
    `  TRAVERSE ${walk.direction}(${edge}) FROM ${from}`,
    `  MAXDEPTH ${walk.depth} STRATEGY BREADTH_FIRST`,
    ")",
  ].join("\n");
}
