"use client";

import Link from "next/link";
import { RichText } from "@/components/ui/Text";
import { plural } from "@/lib/text";
import { ProofNote } from "./ProofNote";
import { Sign, toneOf } from "./Sign";
import styles from "./TextVersion.module.css";
import type { ArchitectureData, PartData, Proof } from "./types";

/**
 * Everything that the map holds, in reading order. It needs no script and no picture.
 * It takes the same data as the map, so that the page carries every text only once more.
 */
export function PartsAsText({ data }: { data: ArchitectureData }) {
  return (
    <div className={styles.list}>
      {data.groups.map((group) => {
        const parts = data.parts.filter((part) => part.group === group.id);
        return (
          <details key={group.id} className={styles.group}>
            <summary>
              <span className={styles.sign} data-tone={toneOf(group.id)}>
                <Sign group={group.id} size={20} />
              </span>
              <h3>{group.name}</h3>
              <span className={styles.about}>
                {group.short} {plural(parts.length, "part")}.
              </span>
            </summary>
            <div className={styles.parts}>
              {parts.map((part) => (
                <Part key={part.id} part={part} sources={data.sources} />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function Part({ part, sources }: { part: PartData; sources: ArchitectureData["sources"] }) {
  const statements = [...part.what, part.why, ...part.how];
  return (
    <article id={`part-${part.id}`} className={styles.part} aria-labelledby={`part-${part.id}-name`}>
      <h4 id={`part-${part.id}-name`}>{part.name}</h4>
      <p className={styles.short}>
        <RichText>{part.short}</RichText>
      </p>
      {statements.map((statement) => (
        <p key={statement.text}>
          <RichText>{statement.text}</RichText>
          {statement.proof.simplified ? <span className={styles.simplified}> (Simplified)</span> : null}
        </p>
      ))}
      <h5>Works with</h5>
      <ul className={styles.works}>
        {part.works.map((entry) => (
          <li key={entry.text}>
            <RichText>{entry.text}</RichText>
          </li>
        ))}
      </ul>
      <p className={styles.further}>
        Go deeper:{" "}
        {[...part.lessons, ...part.labs].map((address, index) => (
          <span key={address.href}>
            {index > 0 ? ", " : null}
            <Link href={address.href}>{address.title}</Link>
          </span>
        ))}
      </p>
      <ProofNote
        proof={joined([...statements.map((statement) => statement.proof), part.worksProof])}
        sources={sources}
      />
    </article>
  );
}

export function FlowsAsText({ data }: { data: ArchitectureData }) {
  return (
    <div className={styles.list}>
      {data.flows.map((flow) => (
        <details key={flow.id} id={`flow-${flow.id}`} className={styles.group}>
          <summary>
            <h3>{flow.question}</h3>
            <span className={styles.about}>{plural(flow.steps.length, "step")}</span>
          </summary>
          <div className={styles.flow}>
            <ol>
              {flow.steps.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <p>
                    <RichText>{step.text}</RichText>
                  </p>
                </li>
              ))}
            </ol>
            <ProofNote proof={joined(flow.steps.map((step) => step.proof))} sources={data.sources} />
          </div>
        </details>
      ))}
    </div>
  );
}

function joined(proofs: Proof[]): Proof {
  const order: Proof["levels"] = ["tested", "source-verified", "documented", "simulation"];
  const levels = new Set(proofs.flatMap((proof) => proof.levels));
  return {
    levels: order.filter((level) => levels.has(level)),
    simplified: false,
    links: [...new Set(proofs.flatMap((proof) => proof.links))],
    runs: [...new Set(proofs.flatMap((proof) => proof.runs))],
  };
}
