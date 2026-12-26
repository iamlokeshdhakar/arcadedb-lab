import type { Measured, Point, Work } from "@lab/lab-schema";
import type { Run } from "../frame/useWorkbench";

const number = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, word: string) => `${number(count)} ${word}${count === 1 ? "" : "s"}`;

/** Three digits that mean something. More would only look exact. */
export const milliseconds = (value: number) =>
  `${value.toLocaleString("en-US", { maximumFractionDigits: value < 10 ? 2 : value < 100 ? 1 : 0 })} ms`;

/** A value of the knob in words. */
export const amount: Record<Work, (at: number) => string> = {
  scan: (at) => plural(at, "book"),
  lookup: (at) => plural(at, "book"),
  even: (at) => plural(at, "follow"),
  uneven: (at) => plural(at, "follow"),
  store: (at) => `${number(at)} in a commit`,
  crowd: (at) => plural(at, "client"),
};

/** Two measurements that a scenario compares. The second one takes the accent color, in every chart. */
const pairs: Work[][] = [
  ["scan", "lookup"],
  ["even", "uneven"],
];
const isSecond = (work: Work) => pairs.some(([, second]) => second === work);
const isPaired = (work: Work) => pairs.some((pair) => pair.includes(work));

export interface Bar {
  /** The value of the knob, on the first bar of its group only. Null when all bars share it. */
  group: string | null;
  name: string | null;
  value: number;
  text: string;
  second: boolean;
}

export interface Chart {
  title: string;
  bars: Bar[];
}

interface Kind {
  title: string;
  of: (point: Point) => number;
  text: (value: number) => string;
}

const half: Kind = {
  title: "Half of the answers came within",
  of: ({ median }) => median,
  text: milliseconds,
};
const rate = (what: string): Kind => ({
  title: `${what} per second`,
  of: ({ perSecond }) => perSecond,
  text: number,
});
const slowest: Kind = {
  title: "The slowest person waited",
  of: ({ spread }) => spread?.slowest ?? 0,
  text: milliseconds,
};

/** Each chart has one unit. Two units never share one. */
const kinds: Record<Work, Kind[]> = {
  scan: [half],
  lookup: [half],
  even: [half, slowest],
  uneven: [half, slowest],
  store: [rate("Stored readings")],
  crowd: [
    rate("Answers"),
    half,
    { title: "Processors in use, of 2", of: ({ cpus }) => cpus, text: (value) => value.toFixed(1) },
  ],
};

export interface Result {
  work: Work;
  point: Point;
  measured: Measured;
}

/** The newest measurement for each value, in the order of the values. */
export function resultsOf(runs: Pick<Run, "measured">[]): Result[] {
  const found = new Map<string, Result>();
  for (const { measured } of runs)
    for (const point of measured?.points ?? [])
      if (measured) found.set(`${measured.work} ${point.at}`, { work: measured.work, point, measured });
  return [...found.values()].sort(
    (one, two) => one.point.at - two.point.at || Number(isSecond(one.work)) - Number(isSecond(two.work)),
  );
}

export function chartsOf(results: Result[], names: Record<Work, string>): Chart[] {
  const [first] = results;
  if (!first) return [];
  return kinds[first.work].map(({ title, of, text }) => ({
    title,
    bars: results.map(({ work, point }, index) => ({
      group: results[index - 1]?.point.at === point.at ? null : amount[work](point.at),
      name: isPaired(work) ? names[work] : null,
      value: of(point),
      text: text(of(point)),
      second: isSecond(work),
    })),
  }));
}
