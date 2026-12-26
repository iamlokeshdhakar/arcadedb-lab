import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { isValidElement, type ComponentProps, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { EvidenceLegend } from "@/features/evidence/EvidenceLegend";
import { ClaimCard } from "@/features/evidence/ClaimCard";
import { SourceLink } from "@/features/evidence/SourceLink";
import { hrefOf, library } from "@/lib/content";
import { plain } from "@/lib/text";
import { CodeBlock, isCodeLanguage } from "./CodeBlock";
import { Diagram, SlotReuse } from "./Diagram";
import { FourModels, Layers, Network } from "./Drawings";
import { ExampleBlock } from "./ExampleBlock";
import { Screenshot } from "./Screenshot";
import styles from "./Lesson.module.css";

/** The key idea of a lesson, marked with the asterisk. */
function Insight({ children }: { children: ReactNode }) {
  return (
    <div className={styles.insight}>
      <Icon name="asterisk" size={24} />
      <div>{children}</div>
    </div>
  );
}

function Pre({ children }: ComponentProps<"pre">) {
  if (!isValidElement<{ className?: string; children?: ReactNode }>(children)) return <pre>{children}</pre>;
  const language = children.props.className?.replace("language-", "");
  return <CodeBlock code={String(children.props.children)} {...(isCodeLanguage(language) && { language })} />;
}

function Table(props: ComponentProps<"table">) {
  return (
    <div className={styles.table} role="group" aria-label="Table" tabIndex={0}>
      <table {...props} />
    </div>
  );
}

/** A link to another lesson. The number and the title come from the curriculum. */
function LessonLink({ id }: { id: string }) {
  const node = library().nodes.get(id);
  if (!node) throw new Error(`Unknown lesson "${id}"`);
  return (
    <Link href={hrefOf(node)}>
      {node.number} {plain(node.title)}
    </Link>
  );
}

/** Everything a lesson's text may use. No import is needed in the text itself. */
export const lessonComponents = {
  pre: Pre,
  table: Table,
  Claim: ClaimCard,
  Example: ExampleBlock,
  Diagram,
  Insight,
  SlotReuse,
  Layers,
  FourModels,
  Network,
  Screenshot,
  EvidenceLegend,
  LessonLink,
  SourceLink,
} satisfies MDXComponents;
