import "server-only";
import { architecture } from "@/features/architecture/data";
import { statementGroups } from "@/features/reference/statements";
import { library, hrefOf } from "@/lib/content";
import { levelHref } from "@/lib/links";
import { plain } from "@/lib/text";
import { isOnShow } from "@lab/content-schema";
import type { SearchEntry } from "./search";

/** Titles and outcomes of everything the curriculum names, the parts of the architecture and the statements to copy. */
export function searchEntries(): SearchEntry[] {
  const { curriculum, lessons, labs } = library();
  return [
    ...curriculum.flatMap((level) => [
      {
        id: `level-${level.id}`,
        kind: "Level" as const,
        number: level.number,
        title: plain(level.title),
        outcome: plain(level.outcome),
        href: levelHref(level.id),
        planned: false,
      },
      ...level.lessons.map((node) => ({
        id: node.id,
        kind: "Lesson" as const,
        number: node.number,
        title: plain(node.title),
        outcome: plain(lessons.get(node.id)?.outcomes.join(". ") ?? ""),
        href: hrefOf(node),
        planned: !isOnShow(node.status),
      })),
    ]),
    ...labs.map((lab) => ({
      id: `lab-${lab.id}`,
      kind: "Lab" as const,
      number: lab.letter,
      title: lab.title,
      outcome: `${lab.learn}. ${lab.teaches}`,
      href: `/labs/${lab.id}`,
      planned: lab.status === "planned",
    })),
    ...architecture().parts.map((part) => ({
      id: `part-${part.id}`,
      kind: "Part" as const,
      number: "",
      title: part.name,
      outcome: part.short,
      href: `/architecture?part=${part.id}`,
      planned: false,
    })),
    ...statementGroups.flatMap(({ title, entries }) =>
      entries.map(({ example, task }) => ({
        id: `statement-${example}`,
        kind: "Statement" as const,
        number: "",
        title: task,
        outcome: `${title}: a statement to copy`,
        href: `/reference/statements#statement-${example}`,
        planned: false,
      })),
    ),
  ];
}
