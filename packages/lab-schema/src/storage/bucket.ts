import { Bytes } from "./bytes.ts";
import { pageHeader } from "./dictionary.ts";
import { readValue } from "./values.ts";

export type SlotState =
  | "free"
  | "record"
  /** The first part of a record that did not fit. */
  | "first-part"
  | "next-part"
  /** Nine bytes that say where the record is now. */
  | "pointer"
  | "moved-here";

export interface Slot {
  slot: number;
  /** `#1:0` */
  rid: string;
  state: SlotState;
  bytes: number;
  /** The properties and the start of each value, or null when there is no whole record to read. */
  holds: [name: string, value: string][] | null;
}

export interface BucketPage {
  page: number;
  pageBytes: number;
  /** Bytes behind the last record. */
  unused: number;
  slots: Slot[];
}

/** engine/LocalBucket.java: 2,048 slots in a page of format 0, 256 in a page of format 1. */
export const slotsOf = (format: number) => (format === 1 ? 256 : 2048);
const slotTable = pageHeader + 2;
const shownLetters = 60;

const states: Record<string, SlotState> = {
  "0": "free",
  "-1": "pointer",
  "-2": "first-part",
  "-3": "next-part",
  "-4": "first-part",
};

function readSlot(page: Bytes, start: number): { state: SlotState; body: number; bytes: number } {
  const { value, bytes: marker } = page.signed(start);
  const size = Number(value);
  const state = states[String(size)] ?? (size > 0 ? "record" : "moved-here");
  const body = start + marker;
  if (state === "record" || state === "moved-here") return { state, body, bytes: marker + Math.abs(size) };
  if (state === "pointer") return { state, body, bytes: marker + 8 };
  if (state === "free") return { state, body, bytes: marker };
  // A part: its length (4 bytes), the position of the next part (8 bytes), then the content.
  return { state, body: body + 12, bytes: marker + 12 + page.int(body) };
}

/** A position is the page times the slots of a page, plus the slot (ST-2). */
export function readBucketPage(
  data: Uint8Array,
  bucket: number,
  number: number,
  { format = 0, names = [] }: { format?: number; names?: readonly string[] } = {},
): BucketPage {
  const page = new Bytes(data);
  const most = slotsOf(format);
  const used = page.short(pageHeader);
  if (used > most) throw new RangeError("This is not a page of records");
  const slots: Slot[] = [];
  let last = slotTable + most * 4;
  for (let slot = 0; slot < used; slot++) {
    const offset = page.int(slotTable + slot * 4);
    const rid = `#${bucket}:${number * most + slot}`;
    if (offset === 0) {
      slots.push({ slot, rid, state: "free", bytes: 0, holds: null });
      continue;
    }
    const at = pageHeader + offset;
    const { state, body, bytes } = readSlot(page, at);
    last = Math.max(last, at + bytes);
    const whole = state === "record" || state === "first-part" || state === "moved-here";
    slots.push({ slot, rid, state, bytes, holds: whole ? readRecord(page, body, at + bytes, names) : null });
  }
  return { page: number, pageBytes: data.length, unused: data.length - last, slots };
}

/** serializer/BinarySerializer.java: the kind, then a table of the properties, then their values. */
function readRecord(page: Bytes, from: number, end: number, names: readonly string[]): Slot["holds"] {
  const kind = page.byte(from);
  let next = from + 1;
  // A vertex starts with two places of edge lists, an edge with two record ids.
  if (kind === 1) next += 24;
  else if (kind === 2) for (let part = 0; part < 4; part++) next += page.signed(next).bytes;
  else if (kind !== 0) return null;
  const values = from + page.int(next);
  const count = page.unsigned(next + 4);
  next += 4 + count.bytes;
  const found: [string, string][] = [];
  for (let left = Number(count.value); left > 0; left--) {
    const id = page.unsigned(next);
    const place = page.unsigned(next + id.bytes);
    next += id.bytes + place.bytes;
    const at = values + Number(place.value);
    const text = inside(page, at, end) ? readValue(page, at + 1, page.byte(at), names).text : null;
    found.push([
      names[Number(id.value)] ?? `name ${id.value}`,
      text === null ? "…" : text.length > shownLetters ? `${text.slice(0, shownLetters)}…` : text,
    ]);
  }
  return found;
}

/** The value of a record in parts can stand in the next part, or go on there. */
function inside(page: Bytes, at: number, end: number) {
  if (at >= end) return false;
  if (page.byte(at) !== 1) return true;
  const { value, bytes } = page.unsigned(at + 1);
  return at + 1 + bytes + Number(value) <= end;
}
