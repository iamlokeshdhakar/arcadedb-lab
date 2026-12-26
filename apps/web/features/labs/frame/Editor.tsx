"use client";

import { useId } from "react";
import type { Client, Language, Mode } from "@lab/lab-schema";
import { PrimaryButton } from "@/components/ui/Actions";
import { RichText } from "@/components/ui/Text";
import { wordsFor } from "./actions";
import styles from "./Frame.module.css";
import { draftOf, type Workbench } from "./useWorkbench";

const languages: Record<Language, string> = { sql: "SQL", sqlscript: "SQL script", opencypher: "openCypher" };

const modes: { id: Mode; name: string }[] = [
  { id: "run", name: "Run it" },
  { id: "explain", name: "Only the plan" },
  { id: "profile", name: "Run it and show the plan" },
];

interface EditorProps {
  bench: Workbench;
  /** For the Query Playground: the language, parameters and plans. */
  full?: boolean;
  /** For the Transaction Simulator: who sends the statement. */
  clients?: Client[];
}

/** The statement. Ctrl or Cmd with Enter runs it. */
export function Editor(props: EditorProps) {
  return props.bench.draft.action ? <ActionForm bench={props.bench} /> : <StatementForm {...props} />;
}

const starting = "Starting…";

function ActionForm({ bench }: { bench: Workbench }) {
  const { draft, state, recorded } = bench;
  if (!draft.action) return null;
  const { verb, text } = wordsFor(draft.action);
  const busy = state.busy === "starting" ? starting : state.busy === "running" ? "One moment…" : null;
  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        void bench.run();
      }}
    >
      <p>
        {draft.client ? <strong>Client {draft.client}. </strong> : null}
        <RichText>{text}</RichText>
      </p>
      <div className={styles.actions}>
        <PrimaryButton type="submit" disabled={busy !== null || state.available === null}>
          {busy ?? (recorded ? "Show the recorded step" : verb)}
        </PrimaryButton>
      </div>
    </form>
  );
}

function StatementForm({ bench, full = false, clients = [] }: EditorProps) {
  const { draft, setDraft, state, recorded, parametersFine, step } = bench;
  const id = useId();
  const changed = JSON.stringify(draft) !== JSON.stringify(draftOf(step));
  const idle = state.busy === null;
  const stopped = state.session?.stopped === true && !recorded;
  const ready =
    !stopped && idle && parametersFine && draft.statement.trim() !== "" && state.available !== null;
  const verb = recorded
    ? "Show the recorded answer"
    : state.busy === "starting"
      ? starting
      : state.busy === "running"
        ? "Running…"
        : state.session
          ? "Run"
          : state.other
            ? "Load and run"
            : "Start and run";
  const run = () => {
    if (ready) void bench.run();
  };
  return (
    <form
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        run();
      }}
    >
      {full ? (
        <div className={styles.fields}>
          <label>
            Language
            <select
              value={draft.language}
              disabled={recorded}
              onChange={(event) => setDraft({ ...draft, language: event.target.value as Language })}
            >
              {Object.entries(languages).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            What to do
            <select
              value={draft.mode}
              disabled={recorded || draft.language === "sqlscript"}
              onChange={(event) => setDraft({ ...draft, mode: event.target.value as Mode })}
            >
              {modes.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      {clients.length > 0 ? (
        <label>
          Who sends it
          <select
            value={draft.client ?? ""}
            disabled={recorded}
            onChange={(event) => setDraft({ ...draft, client: event.target.value as Client })}
          >
            {clients.map((client) => (
              <option key={client} value={client}>
                Client {client}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label htmlFor={id}>
        {full ? "Statement" : languages[draft.language]}
        {changed && !recorded ? " (changed by you)" : ""}
      </label>
      <textarea
        id={id}
        className={styles.statement}
        value={draft.statement}
        rows={Math.min(14, Math.max(4, draft.statement.split("\n").length + 1))}
        readOnly={recorded}
        maxLength={20_000}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(event) =>
          setDraft({
            ...draft,
            statement: event.target.value,
            // A script that was written for a step may become a single statement and the other way round.
            language: full ? draft.language : languageOf(event.target.value, draft.language),
          })
        }
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            run();
          }
        }}
      />
      {full ? (
        <label>
          Parameters, as JSON
          <input
            type="text"
            value={draft.parameters}
            readOnly={recorded}
            placeholder='{"who": "Ana"}'
            spellCheck={false}
            autoCapitalize="off"
            aria-invalid={!parametersFine}
            aria-describedby={parametersFine ? undefined : `${id}-parameters`}
            onChange={(event) => setDraft({ ...draft, parameters: event.target.value })}
          />
          {parametersFine ? null : (
            <span id={`${id}-parameters`} className={styles.hint}>
              Write an object, for example {'{"who": "Ana"}'}.
            </span>
          )}
        </label>
      ) : null}
      {/* A step as it is written says so itself, or asks it as a guess. */}
      {changed && draft.mode === "profile" && draft.language !== "sqlscript" ? (
        <p className={styles.hint}>This runs the statement. If it writes, the data changes.</p>
      ) : null}
      {stopped ? <p className={styles.hint}>ArcadeDB is stopped. Take the step that starts it.</p> : null}
      <div className={styles.actions}>
        <PrimaryButton type="submit" disabled={!ready}>
          {verb}
        </PrimaryButton>
        {changed && !recorded ? (
          <button type="button" className={styles.plain} onClick={() => setDraft(draftOf(step))}>
            Back to the step
          </button>
        ) : null}
      </div>
    </form>
  );
}

/** More than one statement needs the script language. Semicolons inside quotes do not count. */
export function languageOf(statement: string, before: Language): Language {
  if (before === "opencypher") return before;
  const bare = statement.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "").trim();
  return /;\s*\S/.test(bare) || /^(BEGIN|LET|WHILE|IF|FOREACH)\b/i.test(bare) ? "sqlscript" : "sql";
}
