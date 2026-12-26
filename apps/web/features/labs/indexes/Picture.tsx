import type { IndexView, KeyPageView } from "@lab/lab-schema";
import frame from "../frame/Frame.module.css";
import styles from "./Indexes.module.css";

const number = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, word: string) => `${number(count)} ${word}${count === 1 ? "" : "s"}`;
const cut = (text: string | null) => (text === null ? "" : text.length > 14 ? `${text.slice(0, 13)}…` : text);

type Looks = NonNullable<IndexView["walk"]>["looks"];

/** An index as its files hold it, and the way to one key. */
export function Picture({ view, asked }: { view: IndexView; asked: string }) {
  const { entry, lsm, hash, walk } = view;
  return (
    <section className={frame.panel} aria-label={`Index ${entry.name}`}>
      <div className={frame.answerHead}>
        <h3>{entry.name}</h3>
        <span>
          {hash ? "Hash index" : "LSM tree, sorted"}, {number(entry.bytes)} bytes
        </span>
      </div>
      {walk ? <p role="status">{summary(walk)}</p> : null}
      {asked && !walk && entry.properties.length === 1 ? (
        <p role="status">{cut(asked)} isn’t a key that this index can hold.</p>
      ) : null}
      {lsm ? <Lsm lsm={lsm} looks={walk?.looks ?? []} /> : null}
      {hash ? <Hash hash={hash} looks={walk?.looks ?? []} /> : null}
      <p className={frame.hint}>
        Pages and keys are read from the files. The way to a key follows the rules of the source code.
      </p>
    </section>
  );
}

function summary({ key, looks }: NonNullable<IndexView["walk"]>) {
  const way =
    looks[0]?.where === "bucket" ? "straight to one bucket" : `${plural(looks.length, "page")} opened`;
  const found = looks.some((look) => look.found);
  return `The way to ${cut(key)}: ${way}, ${found ? "and it is there" : "and it isn’t there"}.`;
}

interface CardProps {
  title: string;
  text: string;
  order?: number | undefined;
  found?: boolean | undefined;
}

/** A page. The number says when a search opens it. */
function Card({ title, text, order, found }: CardProps) {
  return (
    <li
      className={styles.card}
      data-opened={order !== undefined || undefined}
      data-found={found || undefined}
    >
      <span className={styles.head}>
        <strong>{title}</strong>
        {order !== undefined ? (
          <span className={styles.order}>
            <span className="visually-hidden">Look number </span>
            {order}
          </span>
        ) : null}
      </span>
      <span>{text}</span>
      {found ? <span>Found here</span> : null}
    </li>
  );
}

const range = ({ entries, first, last }: KeyPageView) =>
  `${plural(entries, "key")}${first === null ? "" : `, ${cut(first)} to ${cut(last)}`}`;

interface LsmProps {
  lsm: NonNullable<IndexView["lsm"]>;
  looks: Looks;
}

function Lsm({ lsm, looks }: LsmProps) {
  const place = (where: Looks[number]["where"], at: number) => {
    const index = looks.findIndex((look) => look.where === where && look.at === at);
    return index < 0 ? {} : { order: index + 1, found: looks[index]?.found };
  };
  const { open, merged } = lsm;
  // After a merge, the new file begins with an empty page. A search passes over it.
  const filled = open.filter(({ entries }) => entries > 0);
  return (
    <>
      <div className={styles.part}>
        <h4>New keys, the newest page first</h4>
        <p>Sorted within each page.</p>
        <ol className={styles.cards}>
          {(filled.length > 0 ? filled : open).toReversed().map((page) => (
            <Card
              key={page.page}
              title={`Page ${page.page}`}
              text={range(page)}
              {...place("open", page.page)}
            />
          ))}
        </ol>
      </div>
      {merged.map(({ root, pages }) => (
        <div className={styles.part} key={root}>
          <h4>Merged keys, in order from page to page</h4>
          <ol className={styles.cards}>
            <Card
              title="Root"
              text={`Where each of ${plural(pages.length, "page")} begins`}
              {...place("root", root)}
            />
            {pages.map((page) => (
              <Card
                key={page.page}
                title={`Page ${page.page}`}
                text={range(page)}
                {...place("merged", page.page)}
              />
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

interface HashProps {
  hash: NonNullable<IndexView["hash"]>;
  looks: Looks;
}

function Hash({ hash: { buckets }, looks }: HashProps) {
  return (
    <div className={styles.part}>
      <h4>The buckets</h4>
      <p>A calculation turns each key into the number of a bucket. A full bucket splits in two.</p>
      <ol className={styles.cards}>
        {buckets.map(({ page, entries }, index) => {
          const look = looks.find(({ at }) => at === page);
          return (
            <Card
              key={page}
              title={`Bucket ${index + 1}`}
              text={plural(entries, "key")}
              {...(look && { order: 1, found: look.found })}
            />
          );
        })}
      </ol>
    </div>
  );
}
