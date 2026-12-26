import type { FileEntry, PageView, Slot, SlotState } from "@lab/lab-schema";
import frame from "../frame/Frame.module.css";
import { bytes } from "./words";
import styles from "./Storage.module.css";
import type { Place } from "./useStorage";

/** A page can hold 2,048 records. The picture shows the first ones. */
const most = 24;

const states: Record<SlotState, string> = {
  free: "Free. A new record can take this place.",
  record: "",
  "first-part": "The first part of a large record.",
  "next-part": "A further part of a large record.",
  pointer: "The record has moved. This says where to.",
  "moved-here": "A record that moved here.",
};

interface PageOfProps {
  view: PageView;
  file: FileEntry;
  onOpen: (place: Place) => void;
  /** A recorded run holds one page only. */
  fixed: boolean;
}

/** One page of a bucket, with its records in the order of their places. */
export function PageOf({ view: { file: id, page, pages }, file, onOpen, fixed }: PageOfProps) {
  const name = file.name.split(".")[0] ?? file.name;
  const { slots, unused, pageBytes } = page;
  return (
    <section className={frame.panel} aria-label={`Page ${page.page} of ${name}`}>
      <div className={frame.answerHead}>
        <h3>
          Page {page.page} of {name}
        </h3>
        <span>{bytes(pageBytes)} bytes</span>
      </div>
      {pages > 1 && !fixed ? (
        <div className={styles.pages} role="group" aria-label="Pages">
          {Array.from({ length: Math.min(pages, 8) }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={index === page.page}
              onClick={() => onOpen({ file: id, page: index })}
            >
              Page {index}
            </button>
          ))}
        </div>
      ) : null}
      <ol className={styles.places}>
        {slots.slice(0, most).map((slot) => (
          <PlaceOf key={slot.slot} slot={slot} />
        ))}
        {slots.length > most ? <li data-free>and {bytes(slots.length - most)} more places</li> : null}
        <li data-free>{bytes(unused)} bytes at the end are not in use.</li>
      </ol>
    </section>
  );
}

function PlaceOf({ slot: { rid, state, holds, bytes: size } }: { slot: Slot }) {
  return (
    <li data-free={state === "free" || undefined}>
      <strong>{rid}</strong>
      <span>
        {states[state]}
        {holds?.map(([name, value]) => (
          <span key={name}>
            {name}: {value}
          </span>
        ))}
      </span>
      {state === "free" ? null : <span>{bytes(size)} bytes</span>}
    </li>
  );
}
