import Link from "next/link";
import type { Ref } from "react";
import { Icon } from "@/components/ui/Icon";
import { Pill } from "@/components/ui/Pill";
import { Label, RichText } from "@/components/ui/Text";
import styles from "./Panel.module.css";
import { ProofNote } from "./ProofNote";
import { Sign, toneOf } from "./Sign";
import { partsOf } from "./state";
import type { Address, ArchitectureData, PartData, Statement, ViewData } from "./types";

interface PartPanelProps {
  data: ArchitectureData;
  part: PartData;
  view: ViewData;
  heading: Ref<HTMLHeadingElement>;
  onPart: (id: string) => void;
  onView: (id: string) => void;
  onClose: () => void;
}

export function PartPanel({ data, part, view, heading, onPart, onView, onClose }: PartPanelProps) {
  const group = data.groups.find((candidate) => candidate.id === part.group);
  const names = new Map(data.parts.map((entry) => [entry.id, entry]));
  const elsewhere = data.views.filter((other) => other !== view && partsOf(other).includes(part.id));
  return (
    <>
      <div className={styles.top}>
        <Pill tone={toneOf(part.group)}>
          <Sign group={part.group} size={14} />
          {group?.name}
        </Pill>
        <button type="button" className={styles.close} aria-label="Close this part" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <h3 ref={heading} tabIndex={-1} className={styles.title}>
        {part.name}
      </h3>
      <p className={styles.lead}>{part.short}</p>
      <Statements title="What it does" list={part.what} sources={data.sources} />
      <Statements title="Why it is there" list={[part.why]} sources={data.sources} />
      {part.how.length > 0 ? (
        <Statements title="Good to know" list={part.how} sources={data.sources} />
      ) : null}
      <div className={styles.block}>
        <Label as="h3">Works with</Label>
        <ul className={styles.works}>
          {part.works.map((entry) => {
            const other = names.get(entry.part);
            return other ? (
              <li key={`${entry.part} ${entry.text}`}>
                <button type="button" onClick={() => onPart(other.id)}>
                  <Sign group={other.group} size={14} />
                  <span>{other.name}</span>
                </button>
                <p>
                  <RichText>{entry.text}</RichText>
                </p>
              </li>
            ) : null;
          })}
        </ul>
        <ProofNote proof={part.worksProof} sources={data.sources} />
      </div>
      <Further lessons={part.lessons} labs={part.labs} />
      {elsewhere.length > 0 ? (
        <div className={styles.block}>
          <Label as="h3">See it in another view</Label>
          <ul className={styles.choices}>
            {elsewhere.map((other) => (
              <li key={other.id}>
                <button type="button" onClick={() => onView(other.id)}>
                  <span>{other.name}</span>
                  <Icon name="arrow-right" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

interface StatementsProps {
  title: string;
  list: Statement[];
  sources: ArchitectureData["sources"];
}

function Statements({ title, list, sources }: StatementsProps) {
  return (
    <div className={styles.block}>
      <Label as="h3">{title}</Label>
      {list.map((statement) => (
        <div key={statement.text}>
          <p>
            <RichText>{statement.text}</RichText>
          </p>
          <ProofNote proof={statement.proof} sources={sources} />
        </div>
      ))}
    </div>
  );
}

export function Further({ lessons, labs = [] }: { lessons: Address[]; labs?: Address[] }) {
  return (
    <div className={styles.block}>
      <Label as="h3">Go deeper</Label>
      <ul className={styles.further}>
        {lessons.map((lesson) => (
          <li key={lesson.href}>
            <Link href={lesson.href}>
              <span className={styles.number}>{lesson.number}</span>
              <span>{lesson.title}</span>
            </Link>
          </li>
        ))}
        {labs.map((lab) => (
          <li key={lab.href}>
            <Link href={lab.href}>
              <span className={styles.number}>Lab</span>
              <span>{lab.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
