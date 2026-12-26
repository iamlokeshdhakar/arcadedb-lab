import { Fragment } from "react";
import { Row, Rows } from "@/components/ui/Rows";
import { RichText } from "@/components/ui/Text";
import { sourceUrl, type Source } from "@lab/content-schema";
import styles from "./Evidence.module.css";

const kinds = {
  "source-code": "Source code",
  test: "Test",
  docs: "Official docs",
  "release-note": "Release notes",
  article: "Article",
} as const;

/** Lets a long path wrap between folders and not inside a name. */
function breakAtSlashes(path: string) {
  return path.split("/").map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? (
        <>
          /<wbr />
        </>
      ) : null}
      {part}
    </Fragment>
  ));
}

/** What the claims of a lesson rest on, and further reading. */
export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <details className={styles.how}>
      <summary>Show the sources</summary>
      <Rows label="Sources">
        {sources.map((source) => (
          <Row
            key={source.id}
            href={sourceUrl(source)}
            title={source.title}
            text={
              <>
                Verifies: <RichText>{source.verifies}</RichText>.
                {"path" in source ? (
                  <span className={styles.path}>
                    {breakAtSlashes(source.path)}
                    {source.lines ? (
                      <>
                        ,{" "}
                        <span className={styles.lines}>
                          {source.lines.includes("-") ? "lines" : "line"} {source.lines}
                        </span>
                      </>
                    ) : null}
                  </span>
                ) : null}
              </>
            }
            aside={<span>{kinds[source.kind]}</span>}
          />
        ))}
      </Rows>
    </details>
  );
}
