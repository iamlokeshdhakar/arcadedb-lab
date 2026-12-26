import { Pill } from "@/components/ui/Pill";
import { RichText } from "@/components/ui/Text";
import { EvidenceLabel } from "@/features/evidence/EvidenceLabel";
import { library } from "@/lib/content";
import { formatDate, javaName } from "@/lib/text";
import { exampleState, exampleText, type Example, type Run } from "@lab/content-schema";
import { exampleHash } from "@lab/content-schema/node";
import { CodeBlock } from "./CodeBlock";
import styles from "./Lesson.module.css";

/** A runnable example. Its label comes from recorded runs and cannot be set by hand. */
export function ExampleBlock({ id }: { id: string }) {
  const { examples, runs, version } = library();
  const example = examples.get(id);
  if (!example) throw new Error(`Unknown example "${id}"`);
  const { setup, statement, expected } = exampleText(example, version.id);
  const hash = exampleHash(example, version.id, examples);
  const result = exampleState(example, hash, runs.values(), version.id);

  return (
    <figure className={styles.example} id={`example-${id}`}>
      <figcaption>
        <span className={styles.exampleTitle}>{example.title}</span>
        <span className={styles.exampleState}>
          {result.state === "tested" ? (
            <EvidenceLabel level="tested" />
          ) : (
            <Pill icon="unknown" open>
              {result.state === "failed" ? "Failed" : "Not tested"}
            </Pill>
          )}
        </span>
      </figcaption>
      {example.notRun ? <p className={styles.exampleNote}>{example.notRun}</p> : null}
      {example.settings.length > 0 ? (
        <>
          <p>First, start the server with this:</p>
          <CodeBlock wrap code={["bin/server.sh", ...example.settings].join(" \\\n  ")} language="bash" />
        </>
      ) : null}
      {setup ? <Setup example={example} text={setup} /> : null}
      <Statement example={example} text={statement} />
      {example.measured && result.state === "tested" ? (
        <>
          <p>
            What we measured, on {result.run.machine.replace(/^linux \S+/, "Linux")}:
            <span className={styles.exampleNote}> Your numbers will differ.</span>
          </p>
          <CodeBlock wrap code={result.run.output} />
        </>
      ) : expected ? (
        <>
          <p>
            {example.outcome === "error" ? "ArcadeDB refuses it and says:" : "What you get:"}
            {expected.includes("…") ? (
              <span className={styles.exampleNote}> “…” stands for a part that is left out.</span>
            ) : null}
          </p>
          <CodeBlock wrap code={expected} {...(/^[[{]/.test(expected) && { language: "json" as const })} />
        </>
      ) : null}
      {result.state === "tested" ? <RecordedRun run={result.run} example={example} /> : null}
    </figure>
  );
}

function Setup({ example, text }: { example: Example; text: string }) {
  const statement = <Statement example={example} text={text} language={setupLanguage(example)} />;
  // A long preparation would push the point of the example off the screen.
  const long = text.trim().split("\n").length > 6;
  return (
    <>
      {long ? (
        <details className={styles.run}>
          <summary>First, prepare the database</summary>
          {statement}
        </details>
      ) : (
        <>
          <p>First, prepare the database:</p>
          {statement}
        </>
      )}
      <p>Then run:</p>
    </>
  );
}

/** A database is prepared in SQL, whatever language the example itself is about. */
const setupLanguage = ({ language }: Example): Example["language"] =>
  language === "bash" || language === "steps" ? language : "sql";

function Statement({
  example,
  text,
  language = example.language,
}: {
  example: Example;
  text: string;
  language?: Example["language"];
}) {
  if (language !== "steps") return <CodeBlock code={text} language={language} />;
  return (
    <ol className={styles.doing}>
      {text
        .trim()
        .split("\n")
        .map((line) => (
          <li key={line}>
            <RichText>{line}</RichText>
          </li>
        ))}
    </ol>
  );
}

/** What backs the label "Tested": the build, the machine and everything that came back. */
function RecordedRun({ run, example }: { run: Run; example: Example }) {
  const { examples } = library();
  const title = example.after ? examples.get(example.after)?.title : undefined;
  return (
    <details className={styles.run}>
      <summary>The recorded run</summary>
      <dl>
        <div>
          <dt>ArcadeDB</dt>
          <dd>
            {run.build.name}, SHA-256 <code>{run.build.sha256.slice(0, 12)}…</code>
          </dd>
        </div>
        <div>
          <dt>Java</dt>
          <dd>{javaName(run.java)}</dd>
        </div>
        <div>
          <dt>Machine</dt>
          <dd>{run.machine}</dd>
        </div>
        <div>
          <dt>Ran</dt>
          <dd>
            {formatDate(run.endedAt.slice(0, 10))}
            {title ? `, right after “${title}”` : ""}
          </dd>
        </div>
      </dl>
      {example.measured ? null : run.output ? (
        <CodeBlock wrap code={run.output} />
      ) : (
        <p>It printed nothing.</p>
      )}
    </details>
  );
}
