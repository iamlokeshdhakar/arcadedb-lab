"use client";

import { useState } from "react";
import { isIdentifier, sqlName, sqlText, type TypeView } from "@lab/lab-schema";
import { OutlineButton } from "@/components/ui/Actions";
import frame from "../frame/Frame.module.css";
import type { Workbench } from "../frame/useWorkbench";
import styles from "./Playground.module.css";

const kinds = { document: "DOCUMENT", vertex: "VERTEX", edge: "EDGE" } as const;

/** A number stays a number, and so do true and false. Everything else becomes text. */
export function sqlValue(value: string): string {
  const text = value.trim();
  return /^-?\d+(\.\d+)?$/.test(text) || /^(true|false)$/.test(text) ? text : sqlText(value);
}

/** Small forms that write a statement into the editor. The learner still runs it, and sees the SQL. */
export function Builder({ bench, types }: { bench: Workbench; types: TypeView[] }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<keyof typeof kinds>("document");
  const [type, setType] = useState("");
  const [values, setValues] = useState([
    { property: "", value: "" },
    { property: "", value: "" },
  ]);
  const own = types.filter((entry) => entry.kind === "document" || entry.kind === "vertex");
  const target = own.some((entry) => entry.name === type) ? type : (own[0]?.name ?? "");
  const given = values.filter(({ property }) => property.trim() !== "");
  const write = (statement: string) =>
    bench.setDraft({ ...bench.draft, language: "sql", mode: "run", statement });

  return (
    <details className={styles.builder}>
      <summary>Write a statement with a form</summary>
      <div className={styles.forms}>
        <form
          className={frame.form}
          onSubmit={(event) => {
            event.preventDefault();
            write(`CREATE ${kinds[kind]} TYPE ${name.trim()}`);
          }}
        >
          <h3>A new type</h3>
          <label>
            Name
            <input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Kind
            <select value={kind} onChange={(event) => setKind(event.target.value as keyof typeof kinds)}>
              <option value="document">Document</option>
              <option value="vertex">Vertex, a point of a graph</option>
              <option value="edge">Edge, a connection</option>
            </select>
          </label>
          <OutlineButton type="submit" disabled={!isIdentifier(name.trim())}>
            Write it
          </OutlineButton>
        </form>
        <form
          className={frame.form}
          onSubmit={(event) => {
            event.preventDefault();
            const pairs = given.map(
              ({ property, value }) => `${sqlName(property.trim())} = ${sqlValue(value)}`,
            );
            write(`INSERT INTO ${sqlName(target)} SET ${pairs.join(", ")}`);
          }}
        >
          <h3>A new record</h3>
          <label>
            Type
            <select
              value={target}
              disabled={own.length === 0}
              onChange={(event) => setType(event.target.value)}
            >
              {own.length === 0 ? <option value="">Create a type first</option> : null}
              {own.map((entry) => (
                <option key={entry.name}>{entry.name}</option>
              ))}
            </select>
          </label>
          {values.map((pair, index) => (
            <div key={index} className={styles.pair}>
              {(["property", "value"] as const).map((field) => (
                <label key={field}>
                  {field === "property" ? "Property" : "Value"}
                  <input
                    value={pair[field]}
                    maxLength={200}
                    onChange={(event) =>
                      setValues(
                        values.map((old, at) =>
                          at === index ? { ...old, [field]: event.target.value } : old,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          ))}
          <OutlineButton type="submit" disabled={target === "" || given.length === 0}>
            Write it
          </OutlineButton>
        </form>
      </div>
    </details>
  );
}
