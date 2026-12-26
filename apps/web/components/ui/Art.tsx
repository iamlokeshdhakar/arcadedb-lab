import type { ReactNode } from "react";
import styles from "./Art.module.css";

const dot = (x: number, y: number, r = 4) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />;
const full = (x: number, y: number, r = 4) => (
  <circle key={`f${x}-${y}`} cx={x} cy={y} r={r} className={styles.full} />
);

/**
 * Line drawings on a 120 px grid, one per subject. All of them were drawn for this lab.
 * They set a mood and explain nothing, so screen readers skip them.
 */
const drawings = {
  /** A database next to its first record. */
  database: (
    <>
      <path d="M14 30v58c0 7 13 12 28 12s28-5 28-12V30M14 49c0 7 13 12 28 12s28-5 28-12M14 69c0 7 13 12 28 12s28-5 28-12" />
      <ellipse cx="42" cy="30" rx="28" ry="12" />
      <path d="M70 60h18" />
      <rect x="88" y="50" width="20" height="20" className={styles.full} />
    </>
  ),
  /** One thing, three shapes. */
  models: (
    <>
      <circle cx="44" cy="44" r="28" />
      <rect x="50" y="50" width="54" height="54" />
      <path d="M16 104L44 58l28 46z" />
      {full(60, 80, 6)}
    </>
  ),
  /** Records in three buckets. */
  buckets: (
    <>
      <path d="M12 40h28v64H12zM46 40h28v64H46zM80 40h28v64H80zM26 40V22h68v18M60 22v18" />
      {[52, 68, 84].map((y) => dot(26, y, 5))}
      {[68, 84].map((y) => dot(60, y, 5))}
      {full(60, 52, 5)}
      {dot(94, 84, 5)}
    </>
  ),
  /** A vertex and its edges. */
  graph: (
    <>
      <path d="M54 58L27 31M54 58L23.5 85.5M54 58l36-25M54 58l35 34M97.7 37l-1.5 52" />
      <circle cx="54" cy="58" r="13" className={styles.full} />
      {dot(22, 26, 7)}
      {dot(18, 90, 7)}
      {dot(98, 28, 9)}
      {dot(96, 98, 9)}
    </>
  ),
  /** A query that becomes a plan. */
  query: (
    <>
      <path d="M12 18h44M12 30h30M34 30v16h26v10" />
      <rect x="40" y="56" width="40" height="16" rx="8" className={styles.full} />
      <path d="M60 72v10M60 82H28v8M60 82h32v8" />
      <rect x="10" y="90" width="36" height="16" rx="8" />
      <rect x="74" y="90" width="36" height="16" rx="8" />
    </>
  ),
  /** One way down a tree. */
  index: (
    <>
      <path d="M52 34L36 50M68 34l16 16M25 66l-9 26.4M31 66l9 26.4M89 66l-9 26.4M95 66l9 26.4" />
      <rect x="52" y="18" width="16" height="16" className={styles.full} />
      <rect x="20" y="50" width="16" height="16" />
      <rect x="84" y="50" width="16" height="16" className={styles.full} />
      {[14, 42, 106].map((x) => dot(x, 98, 6))}
      {full(78, 98, 6)}
    </>
  ),
  /** Pages above a log. */
  storage: (
    <>
      <path d="M14 40l46-22 46 22-46 22zM14 54l46 22 46-22M14 68l46 22 46-22" />
      <path d="M14 104h76" />
      <rect x="94" y="98" width="12" height="12" className={styles.full} />
      <path d="M26 98v12M42 98v12M58 98v12M74 98v12" />
    </>
  ),
  /** Two transactions that meet at one record. */
  transaction: (
    <>
      <path d="M12 32h9M31 32h11l18 28 18 28h30M12 88h9M31 88h11l18-28 18-28h30M102 26l6 6-6 6M102 82l6 6-6 6" />
      <rect x="50" y="50" width="20" height="20" className={styles.full} />
      {dot(26, 32, 5)}
      {dot(26, 88, 5)}
    </>
  ),
  /** Load against time to answer. */
  performance: (
    <>
      <path d="M16 14v90h92M16 78c34 0 56-6 68-22 8-11 12-24 14-40" />
      <path d="M84 104V56" strokeDasharray="4 5" />
      {dot(38, 77, 5)}
      {dot(62, 71, 5)}
      {full(84, 56, 6)}
    </>
  ),
  /** Three nodes, one of them silent. */
  cluster: (
    <>
      <path d="M60 42L34 82M60 42l26 40" />
      <path d="M46 92h28" strokeDasharray="4 5" />
      <circle cx="60" cy="28" r="16" />
      <circle cx="28" cy="92" r="16" />
      <circle cx="92" cy="92" r="16" strokeDasharray="5 5" />
      <rect x="54" y="22" width="12" height="12" className={styles.full} />
      <path d="M22 88h12M22 96h12" />
    </>
  ),
  /** Several doors into one server. */
  server: (
    <>
      <path d="M52 20h56v80H52zM52 46h56M52 74h56M16 33h36M16 60h36M16 87h36" />
      {dot(12, 33)}
      {full(12, 60)}
      {dot(12, 87)}
      {[33, 60, 87].map((y) => full(96, y, 3))}
      <path d="M64 33h18M64 60h18M64 87h18" />
    </>
  ),
  /** Build, watch, restore, and again. */
  production: (
    <>
      <path d="M94 38a40 40 0 10 6 34M100 24v18H82" />
      <path d="M36 62h12l7-18 10 34 7-16h12" />
      {full(100, 74, 5)}
    </>
  ),
  /** Lines of code with one of them marked. */
  code: (
    <>
      <path d="M12 12h96v96H12zM12 30h96M26 46h26M34 60h40M34 88h30M26 102h0" />
      <rect x="34" y="69" width="58" height="11" className={styles.full} />
      {[22, 32].map((x) => dot(x, 21, 2.5))}
    </>
  ),
  /** A table, and the row someone is writing. */
  playground: (
    <>
      <path d="M12 18h96v66H12zM12 34h96M44 18v66M12 50h96M12 66h96" />
      <rect x="44" y="50" width="64" height="16" className={styles.full} />
      <path d="M22 96l8 8-8 8M36 112h18" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof drawings;

export function Art({ name, size = 72 }: { name: ArtName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth={size > 100 ? 1.1 : 1.9}
      aria-hidden="true"
      focusable="false"
      className={styles.art}
    >
      {drawings[name]}
    </svg>
  );
}
