"use client";

import { useState } from "react";
import type { Level } from "@lab/lab-schema";
import { OutlineButton, PrimaryButton, TextLink } from "@/components/ui/Actions";
import { Pill } from "@/components/ui/Pill";
import { RichText } from "@/components/ui/Text";
import frame from "../frame/Frame.module.css";
import { ScenarioHead, StepNote, StepText } from "../frame/Scenario";
import type { LabProps } from "../frame/useWorkbench";
import { Client } from "./Client";
import styles from "./Cluster.module.css";
import { leftOut, rules, type Source } from "./rules";
import { Servers } from "./Servers";
import { useCluster } from "./useCluster";
import { verbOf } from "./words";

const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export function ClusterLab({ scenarios, lessons, first, compared = [], commits }: LabProps) {
  const lab = useCluster(scenarios, compared, first);
  const [level, setLevel] = useState<Level>("plain");
  const { scenario, step, cluster, event, reply, real } = lab;
  const check = compared.find((each) => each.scenario === scenario.id);
  return (
    <div className={frame.lab}>
      <div className={frame.bar}>
        <div className={frame.now}>
          <Pill icon="model" tone="mustard">
            Simulation
          </Pill>
          <p>
            No server runs here.{" "}
            {check
              ? `Three real servers with ArcadeDB ${check.version} gave the same answers on ${day(check.comparedOn)}.`
              : "This scenario was not compared with real servers."}
          </p>
        </div>
        <div className={frame.actions}>
          <OutlineButton disabled={lab.moments.length === 0} onClick={lab.reset}>
            Start over
          </OutlineButton>
        </div>
      </div>
      <ScenarioHead bench={lab} lessons={lessons[scenario.id] ?? []} />
      <div className={frame.split}>
        <div className={frame.side}>
          <StepText bench={lab} />
          {step.cluster ? <PrimaryButton onClick={lab.take}>{verbOf(step.cluster)}</PrimaryButton> : null}
          {event ? <Client {...{ event, reply, cluster, real }} /> : null}
          <StepNote bench={lab} lessons={lessons[scenario.id] ?? []} />
        </div>
        <Servers cluster={cluster} level={level} onLevel={setLevel} onEvent={lab.act} />
      </div>
      <section className={styles.rules} aria-labelledby="cluster-rules">
        <h2 id="cluster-rules">
          The rules. <span>The three servers follow these, and nothing else.</span>
        </h2>
        <ol>
          {rules.map(({ rule, source }) => (
            <li key={rule}>
              <p>
                <RichText>{rule}</RichText>
              </p>
              {commits ? <TextLink href={addressOf(source, commits)}>{source.title}</TextLink> : null}
            </li>
          ))}
        </ol>
        <h3>Simpler than the real thing</h3>
        <ul>
          {leftOut.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function addressOf({ in: where, path, line }: Source, commits: { code: string; docs: string | null }) {
  const base = "https://github.com/ArcadeData";
  return where === "code"
    ? `${base}/arcadedb/blob/${commits.code}/${path}#L${line}`
    : `${base}/arcadedb-docs/blob/${commits.docs ?? "main"}/${path}?plain=1#L${line}`;
}
