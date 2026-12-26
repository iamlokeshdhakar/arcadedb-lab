import { useId } from "react";
import { works, type Measured, type Work } from "@lab/lab-schema";
import frame from "../frame/Frame.module.css";
import styles from "./Performance.module.css";
import { amount, chartsOf, milliseconds, type Chart, type Result } from "./results";

const names = Object.fromEntries(Object.entries(works).map(([work, { name }]) => [work, name])) as Record<
  Work,
  string
>;

const day = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Everything that was measured in this round, in bars and as a table, with how it came about. */
export function Charts({ results, recorded }: { results: Result[]; recorded: boolean }) {
  const last = results.reduce<Measured | null>(
    (newest, { measured }) => (newest && newest.measuredAt > measured.measuredAt ? newest : measured),
    null,
  );
  if (!last) return null;
  const { limits, computer, rounds } = last;
  const passed = results.flatMap(({ work, point }) =>
    point.spread ? [`${names[work]}: ${point.spread.passed.toLocaleString("en-US")}`] : [],
  );
  return (
    <section className={frame.panel} aria-label="What was measured">
      {chartsOf(results, names).map((chart) => (
        <Bars key={chart.title} chart={chart} />
      ))}
      {passed.length > 0 ? (
        <p>Follows that a typical question passes, counted and not timed. {passed.join(". ")}.</p>
      ) : null}
      <p className={frame.hint}>
        {recorded
          ? `Measured on ${day(last.measuredAt)} on another computer, so yours will give other numbers. `
          : "Measured on your computer. "}
        {computer.system}, {computer.cpus} processors, {computer.memoryGb} GB of memory. ArcadeDB could use{" "}
        {limits.cpus} processors and {limits.heapMb} MB for Java. {rounds} rounds after a warm-up.
      </p>
      <details className={styles.more}>
        <summary>All numbers, and how they were measured</summary>
        <Numbers results={results} />
        <Method results={results} last={last} />
      </details>
    </section>
  );
}

function Bars({ chart: { title, bars } }: { chart: Chart }) {
  const id = useId();
  const most = Math.max(...bars.map(({ value }) => value)) || 1;
  return (
    <div className={styles.chart}>
      <h3 id={id}>{title}</h3>
      <ul aria-labelledby={id}>
        {bars.map(({ group, name, value, text, second }, index) => (
          <li key={index} data-first={group !== null || undefined}>
            <span className={styles.name}>
              {group ? <strong>{group}</strong> : null}
              {name ? <span>{name}</span> : null}
            </span>
            <span className={styles.track}>
              <span
                className={styles.bar}
                data-second={second || undefined}
                style={{ width: `calc((100% - 88px) * ${value / most})` }}
              />
              <span className={styles.value}>{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const columns = ["What", "Half within", "Lowest and highest round", "Per second", "Processors", "Answers"];

function Numbers({ results }: { results: Result[] }) {
  return (
    <div className={frame.table} tabIndex={0} role="group" aria-label="All numbers">
      <table>
        <thead>
          <tr>
            {columns.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.map(({ work, point }) => (
            <tr key={`${work} ${point.at}`}>
              <td data-long>
                {names[work]}, {amount[work](point.at)}
              </td>
              <td>{milliseconds(point.median)}</td>
              <td>
                {milliseconds(point.between[0])}, {milliseconds(point.between[1])}
              </td>
              <td>{point.perSecond.toLocaleString("en-US")}</td>
              <td>{point.cpus.toFixed(1)}</td>
              <td>{point.answers.toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Method({ results, last }: { results: Result[]; last: Measured }) {
  const { limits, computer, trip, seed } = last;
  const statements = new Map(results.map(({ work, measured }) => [work, measured.statement]));
  return (
    <>
      <h4>What was sent</h4>
      {[...statements].map(([work, statement]) => (
        <p key={work}>
          {names[work]}: <code>{statement}</code>
        </p>
      ))}
      <h4>How</h4>
      <ul>
        <li>The data is made up, and the same for everybody (seed {seed}).</li>
        <li>The values take turns in each round, so that a busy moment of the computer meets all of them.</li>
        <li>
          The way to the database and back is part of every time. A statement that does nothing takes{" "}
          {milliseconds(trip)}.
        </li>
        <li>The data is in memory and no commit waits for a disk, so the numbers say nothing about disks.</li>
        <li>
          The container has {limits.memoryMb} MB of memory. Processor of the computer:{" "}
          {computer.processor || "not known"}.
        </li>
      </ul>
    </>
  );
}
