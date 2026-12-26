import { codeToHtml, createCssVariablesTheme } from "shiki";
import { CopyButton } from "./CopyButton";
import styles from "./Code.module.css";

// Colors come from styles/product.css.
const theme = createCssVariablesTheme({ name: "lab", variablePrefix: "--shiki-" });

const languages = {
  sql: "SQL",
  sqlscript: "SQL script",
  cypher: "Cypher",
  gremlin: "Gremlin",
  graphql: "GraphQL",
  mongo: "MongoDB query",
  redis: "Redis",
  java: "Java",
  javascript: "JavaScript",
  python: "Python",
  bash: "Shell",
  json: "JSON",
  http: "HTTP",
} as const;

/** How to color a language that the highlighter has no grammar for. */
const grammar: Partial<Record<keyof typeof languages, string>> = {
  sqlscript: "sql",
  gremlin: "groovy",
  mongo: "json",
  redis: "text",
};

export type CodeLanguage = keyof typeof languages;

export function isCodeLanguage(value: string | undefined): value is CodeLanguage {
  return value !== undefined && value in languages;
}

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  /** Output wraps, so that a long message can be read on a phone. Commands keep their lines. */
  wrap?: boolean;
}

export async function CodeBlock({ code, language, wrap = false }: CodeBlockProps) {
  const text = code.replace(/\n$/, "");
  const html = await codeToHtml(text, {
    lang: language ? (grammar[language] ?? language) : "text",
    theme,
  });
  const name = language ? languages[language] : "Text";
  return (
    <div className={styles.block}>
      <div className={styles.head}>
        <span>{name}</span>
        <CopyButton text={text} />
      </div>
      <div
        className={styles.code}
        data-wrap={wrap || undefined}
        role="group"
        aria-label={`${name} code`}
        tabIndex={0}
        dangerouslySetInnerHTML={{ __html: html.replace(' tabindex="0"', "") }}
      />
    </div>
  );
}
