/**
 * What the Performance Playground can measure. A page names one of these and up to four values for it, never a
 * statement, so nobody can ask for more than the limits here.
 */
export const works = {
  scan: {
    name: "Without an index",
    /** What the learner changes, one thing for each measurement. */
    knob: "Books",
    least: 100,
    most: 100_000,
  },
  lookup: { name: "With an index", knob: "Books", least: 100, most: 100_000 },
  even: { name: "Everybody about as popular", knob: "Follows", least: 1_000, most: 30_000 },
  uneven: { name: "A few stars", knob: "Follows", least: 1_000, most: 30_000 },
  store: { name: "Store readings", knob: "Readings in one commit", least: 1, most: 1_000 },
  crowd: { name: "Clients at once", knob: "Clients", least: 1, most: 16 },
} as const satisfies Record<string, { name: string; knob: string; least: number; most: number }>;

export type Work = keyof typeof works;
export const workNames = Object.keys(works) as [Work, ...Work[]];

/** The most values in one measurement. Together with the limits above, it caps the data and the time. */
export const mostValues = 4;

export const fits = (work: Work, at: number) =>
  Number.isInteger(at) && at >= works[work].least && at <= works[work].most;

/** One value of the knob, and what was measured there. Every time is in milliseconds. */
export interface Point {
  at: number;
  /** Answers that count. The warm-up is not among them. */
  answers: number;
  /** Half of the answers were at least as fast. */
  median: number;
  /** The medians of the rounds, the lowest and the highest. They say how much the number can be trusted. */
  between: [low: number, high: number];
  /** For the graphs: the slowest person, and how many follows a typical question passes. That is counted, not timed. */
  spread?: { slowest: number; passed: number };
  /** Answers, or stored records, in a second. */
  perSecond: number;
  /** Processors that ArcadeDB kept busy, on average. */
  cpus: number;
}

export interface Measured {
  work: Work;
  points: Point[];
  /** What was sent, as it went over the wire. */
  statement: string;
  /** The way to the database and back, with a statement that does nothing. It is part of every time. */
  trip: number;
  rounds: number;
  /** The first number of the generator, so that everybody gets the same data. */
  seed: number;
  /** The container. */
  limits: { cpus: number; memoryMb: number; heapMb: number };
  /** The computer around it. */
  computer: { system: string; processor: string; cpus: number; memoryGb: number };
  /** Measured then, in UTC. */
  measuredAt: string;
}

/** The same numbers in the same order from the same seed (mulberry32). */
export function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** The value below which the given share of the numbers lies. */
export function quantile(numbers: number[], share: number): number {
  const sorted = numbers.toSorted((one, two) => one - two);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1))] ?? 0;
}

/**
 * Who follows whom, from one number to another. In an even graph everybody is as likely to be followed. In an uneven
 * one the first is followed most, the second half as often, the third a third as often, as in many real networks.
 */
export function follows(people: number, count: number, uneven: boolean, seed: number): [number, number][] {
  const random = generator(seed);
  const reach: number[] = [];
  let sum = 0;
  for (let rank = 1; rank <= people; rank++) reach.push((sum += uneven ? 1 / rank : 1));
  const pick = () => {
    const wanted = random() * sum;
    let [low, high] = [0, people - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((reach[middle] ?? 0) < wanted) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return Array.from({ length: count }, () => [Math.floor(random() * people), pick()]);
}
