import type { Files } from "@lab/lab-schema";
import { Meta } from "@/components/ui/Text";
import frame from "../frame/Frame.module.css";
import { bytes } from "./words";
import styles from "./Storage.module.css";
import type { Place } from "./useStorage";

interface FileListProps {
  files: Files;
  /** The list before the last change, to mark what is new. */
  before: Files | null;
  open: number | null;
  onOpen?: (place: Place) => void;
}

/** The folder of the database. A file with records can be opened. */
export function FileList({ files, before, open, onOpen }: FileListProps) {
  const known = new Set(before?.files.map(({ name }) => name));
  const gone = before?.files.filter(({ name }) => !files.files.some((file) => file.name === name)) ?? [];
  return (
    <section className={frame.panel} aria-label="Files of the database">
      <div className={frame.answerHead}>
        <h3>Files of the database</h3>
        <Meta>{files.stopped ? "Read while ArcadeDB is stopped" : "Read while ArcadeDB runs"}</Meta>
      </div>
      <div className={frame.table} tabIndex={0} role="group" aria-label="Files">
        <table>
          <thead>
            <tr>
              <th scope="col">File</th>
              <th scope="col">What it holds</th>
              <th scope="col">Bytes</th>
            </tr>
          </thead>
          <tbody>
            {files.files.map(({ name, what, bytes: size, id, pages }) => (
              <tr key={name} data-open={id !== null && id === open ? true : undefined}>
                <td data-long>
                  {onOpen && id !== null && pages && name.endsWith(".bucket") ? (
                    <button
                      type="button"
                      aria-pressed={id === open}
                      onClick={() => onOpen({ file: id, page: 0 })}
                    >
                      {name}
                    </button>
                  ) : (
                    name
                  )}
                  {before && !known.has(name) ? <strong className={styles.new}> new</strong> : null}
                </td>
                <td data-long className={styles.words}>
                  {what ?? "Unknown to this lab"}
                </td>
                <td>{bytes(size)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {gone.length > 0 ? <p>Gone: {gone.map(({ name }) => name).join(", ")}</p> : null}
    </section>
  );
}
