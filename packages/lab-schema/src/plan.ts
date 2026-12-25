import type { Outcome, PlanStep } from "./api.ts";

/**
 * A plan as a row of steps, in the order in which the rows pass them. An SQL plan already has this order. A plan of
 * the Cypher optimizer names the last step first, so it is turned round here.
 */
export interface Stage {
  /** In plain words, or null for a step that the lab doesn't know. */
  does: string | null;
  /** As ArcadeDB names it, without the numbers. */
  name: string;
  detail: string[];
  /** Measured by ArcadeDB, for PROFILE only. */
  micros: number | null;
  /** Counted by ArcadeDB, for PROFILE in Cypher only. */
  rows: number | null;
  /** Rows that the planner expected, for Cypher only. */
  guess: number | null;
  /** Steps that end here side by side, when there is more than one. */
  sides: Stage[][];
}

const meanings: [RegExp, string | ((found: string[]) => string)][] = [
  [/^FETCH FROM INDEX (\S+)/, ([, index]) => `Finds the entries that fit in the index ${index}`],
  [/^EXTRACT VALUE FROM INDEX ENTRY/, "Loads the records that the index named"],
  [/^FETCH FROM TYPE (\S+) WITH FILTER/, ([, type]) => `Reads every ${type} and keeps what fits`],
  [/^FETCH FROM TYPE (\S+)/, ([, type]) => `Reads every ${type}`],
  [/^SCAN WITH FILTER BUCKET/, "Reads every record of the bucket and keeps what fits"],
  [/^FETCH FROM BUCKET/, "Reads every record of the bucket"],
  [/^FETCH FROM RIDs/, "Goes straight to the records by their ids"],
  [/^CALCULATE USERTYPE SIZE/, "Looks up the number of records, and reads none"],
  [/^FILTER ITEMS BY TYPE/, "Keeps the records of the type"],
  [/^FILTER ITEMS BY CLUSTERS/, "Keeps the records of the buckets"],
  [/^FILTER ITEMS WHERE/, "Keeps what fits"],
  [/^CALCULATE AGGREGATE PROJECTIONS/, "Forms groups, and counts or sums"],
  [/^CALCULATE PROJECTIONS/, "Takes the values that are asked for"],
  [/^GUARANTEE SINGLE ROW/, "Gives one row even if nothing was found"],
  [/^ORDER ?BY/i, "Sorts"],
  [/^DISTINCT/, "Drops repeated rows"],
  [/^SKIP/, "Leaves out the first rows"],
  [/^LIMIT/, "Stops after enough rows"],
  [/^EXPAND$/, "Makes a row of each value in a list"],
  [/^PARALLEL/, "Starts several searches, whose steps follow"],
  [/^DEPTH-FIRST TRAVERSE|^BREADTH-FIRST TRAVERSE/, "Follows the links from record to record"],
  [/^PREFETCH (\S+)/, ([, name]) => `Loads the records for ${name}`],
  [/^SET$/, "Takes the records to start from, one by one"],
  [/^MATCH +[-<]+/, "Follows the edges"],
  [
    /^NodeIndexSeek\(\w*:?(\w*)\) \[index=([^\],]+\])/,
    ([, , index]) => `Finds one key in the index ${index}`,
  ],
  [
    /^NodeIndexRangeScan\(\w*:?(\w*)\) \[index=([^\],]+\])/,
    ([, , index]) => `Finds a range in the index ${index}`,
  ],
  [/^NodeByLabelScan\(\w*:(\w+)\).*\[filter:/, ([, type]) => `Reads every ${type} and keeps what fits`],
  [/^NodeByLabelScan\(\w*:(\w+)\)/, ([, type]) => `Reads every ${type}`],
  [/^ExpandAll/, "Follows the edges"],
  [/^ExpandInto/, "Looks for an edge between two vertices"],
  [/^VarLengthExpand|^EXPAND PATH/, "Follows the edges over several steps"],
  [/^CartesianProduct/, "Combines every row of one side with every row of the other"],
  [/^(NodeHashJoin|ValueHashJoin|IndexNestedLoopJoin)/, "Brings the two sides together"],
  [/^Filter\b|^FILTER WHERE/, "Keeps what fits"],
  [/^MATCH NODE \(.*\[index: ([^\]]+\])/, ([, index]) => `Finds the vertices in the index ${index}`],
  // EXPLAIN doesn't say here whether an index will help. PROFILE does.
  [/^MATCH NODE \(\w*:(\w+)/, ([, type]) => `Finds the vertices of ${type}`],
  [/^MATCH NODE/, "Finds the vertices"],
  [/^OPTIONAL MATCH/, "Looks for the pattern, and keeps the row if nothing fits"],
  [/^MATCH RELATIONSHIP/, "Follows the edges"],
  [/^TYPE COUNT OPTIMIZATION/, "Looks up the number of records, and reads none"],
  [/^(GROUP BY )?AGGREGATION/, "Forms groups, and counts or sums"],
  [/^PROJECT RETURN|^WITH\b/, "Takes the values that are asked for"],
  [/^FINAL PROJECTION/, "Puts the values in their order"],
  [/^SET \(/, "Changes the values"],
];

const number = (text: string | undefined) =>
  text === undefined ? null : Number(text.replaceAll(",", "").trim());

/** Without the names that ArcadeDB gives to values on their way. */
const plain = (text: string) =>
  text
    .replace(/ AS _\$\$\$\w+\$\$\$_\d+/g, "")
    .replace(/_\$\$\$\w+\$\$\$_\d+ AS /g, "")
    .trim();

function stageOf(first: string, detail: string[] = []): Stage {
  const line = first.trim().replace(/^\+ /, "");
  const measured = /\(([\d,]+)μs(?:, ([\d,]+) rows)?[^()]*(?:\([^()]*\)[^()]*)*\)\s*$/.exec(line);
  const guess = /[[ ]cost=[\d.]+, rows=(\d+)\]/.exec(line);
  const bare = line
    .replace(measured?.[0] ?? "\0", "")
    .replace(/ \(\)\s*$/, "")
    .trim();
  const name = bare
    .replace(/,? ?\[?cost=[\d.]+, rows=\d+\]/, (text) => (text.includes("[") ? "" : "]"))
    .trim();
  const [, words] = meanings.find(([pattern]) => pattern.test(name)) ?? [];
  return {
    does: typeof words === "function" ? words(meaningIn(name)) : (words ?? null),
    name,
    detail: detail.map(plain).filter(Boolean),
    micros: number(measured?.[1]),
    rows: number(measured?.[2]),
    guess: number(guess?.[1]),
    sides: [],
  };
}

const meaningIn = (name: string): string[] =>
  meanings.map(([pattern]) => pattern.exec(name)).find((found) => found !== null) ?? [];

function sqlStages(steps: PlanStep[]): Stage[] {
  return steps.flatMap(({ text, children }) => {
    const [first = "", ...detail] = text.split("\n");
    const stage = stageOf(first, detail);
    if (children.length === 0) return [stage];
    // The buckets of a type do one thing together.
    if (stage.name.startsWith("FETCH FROM TYPE")) {
      const [bucket] = children;
      const filter = bucket?.text.split("\n").slice(1) ?? [];
      const buckets = children.length > 1 ? [`${children.length} buckets`] : [];
      return [{ ...stage, detail: [...filter, ...buckets] }];
    }
    return [{ ...stage, detail: [] }, ...sqlStages(children)];
  });
}

interface Node {
  stage: Stage;
  from: Node[];
}

const inOrder = ({ stage, from }: Node): Stage[] => {
  const [only] = from;
  if (from.length === 1 && only) return [...inOrder(only), stage];
  return [{ ...stage, sides: from.map(inOrder) }];
};

/** Lines such as `+ ExpandAll(…)`, in which a deeper line hands its rows to the one above it. */
function tree(lines: string[]): Stage[] {
  const roots: Node[] = [];
  const open: { depth: number; node: Node }[] = [];
  for (const line of lines) {
    const depth = line.search(/\S/);
    const node: Node = { stage: stageOf(line), from: [] };
    while ((open.at(-1)?.depth ?? -1) >= depth) open.pop();
    (open.at(-1)?.node.from ?? roots).push(node);
    open.push({ depth, node });
  }
  return roots.flatMap(inOrder);
}

const steps = /^\s*\+ |^OrderByStep$/;

/** From a heading up to the next empty line. */
function part(lines: string[], heading: RegExp): string[] {
  const at = lines.findIndex((line) => heading.test(line));
  if (at < 0) return [];
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => line.trim() === "");
  return (end < 0 ? rest : rest.slice(0, end)).filter((line) => steps.test(line));
}

function cypherStages(text: string): Stage[] {
  const lines = text.split("\n");
  return [
    ...tree(part(lines, /^(Physical Plan|Execution Plan( \([^)]*\))?):$/)),
    ...part(lines, /^Steps After the Optimized Match:$/).map((line) => stageOf(line)),
  ];
}

/** The steps of a plan, or none when it can't be read that way. Then its text is what is left. */
export const stagesOf = ({ text, steps }: NonNullable<Outcome["plan"]>): Stage[] =>
  steps.length > 0 ? sqlStages(steps) : cypherStages(text);
