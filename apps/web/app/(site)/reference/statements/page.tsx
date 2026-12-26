import { TextLink } from "@/components/ui/Actions";
import { Hero, Section } from "@/components/ui/Section";
import { CodeBlock } from "@/features/lesson/CodeBlock";
import { statementGroups } from "@/features/reference/statements";
import { hrefOf, library } from "@/lib/content";
import { plain, plural, twoDigits } from "@/lib/text";
import { exampleText } from "@lab/content-schema";
import styles from "./statements.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "ArcadeDB statements to copy",
  description: "The ArcadeDB statements you need most, each with the lesson that explains it.",
  path: "/reference/statements",
});

export default function StatementsPage() {
  const { examples, lessons, order, version } = library();
  const lessonOf = (id: string) => order.find((node) => lessons.get(node.id)?.examples.includes(id));
  const count = statementGroups.reduce((sum, { entries }) => sum + entries.length, 0);
  return (
    <>
      <Hero
        tone="peach"
        label="The statements"
        note={plural(count, "statement")}
        title="Copy it"
        light="Then change it"
        lead="The statements you need most. Each one ran on a real server, and its lesson says how it works."
      />
      {statementGroups.map((group, index) => (
        <Section
          key={group.id}
          id={group.id}
          {...(index % 2 === 1 && { tone: "soft" as const })}
          label={`${twoDigits(index + 1)} / ${plural(group.entries.length, "statement")}`}
          title={group.title}
          light={group.light}
        >
          <ul className={styles.list}>
            {group.entries.map(({ example: id, task }) => {
              const example = examples.get(id);
              const lesson = lessonOf(id);
              if (!example || !lesson || example.language === "steps") throw new Error(`No example "${id}"`);
              return (
                <li key={id} id={`statement-${id}`}>
                  <h3>{task}</h3>
                  <CodeBlock
                    code={exampleText(example, version.id).statement}
                    language={example.language}
                    wrap
                  />
                  <TextLink href={`${hrefOf(lesson)}#example-${id}`}>{plain(lesson.title)}</TextLink>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </>
  );
}
