import type { Bytes } from "./bytes.ts";

export interface Value {
  /** The kind of the value, as the engine names it. */
  kind: string;
  /** Null when this reader doesn't decode the kind. */
  text: string | null;
  bytes: number;
}

const floats = new DataView(new ArrayBuffer(8));

function float(bits: bigint): number {
  floats.setInt32(0, Number(BigInt.asIntN(32, bits)));
  return floats.getFloat32(0);
}

function double(bits: bigint): number {
  floats.setBigInt64(0, BigInt.asIntN(64, bits));
  return floats.getFloat64(0);
}

const number = (kind: string) => (from: Bytes, at: number) => {
  const { value, bytes } = from.signed(at);
  return { kind, text: String(value), bytes };
};

type Reader = (from: Bytes, at: number, names: readonly string[]) => Value;

/** The kinds of serializer/BinaryTypes.java that the scenarios use. The others are shown as not decoded. */
const readers: Record<number, Reader> = {
  0: () => ({ kind: "null", text: "null", bytes: 0 }),
  1: (from, at) => {
    const { value, bytes } = from.text(at);
    return { kind: "string", text: value, bytes };
  },
  2: (from, at) => ({ kind: "byte", text: String((from.byte(at) << 24) >> 24), bytes: 1 }),
  3: number("short"),
  4: number("integer"),
  5: number("long"),
  6: (from, at) => {
    const { value, bytes } = from.signed(at);
    return { kind: "float", text: String(float(value)), bytes };
  },
  7: (from, at) => {
    const { value, bytes } = from.signed(at);
    return { kind: "double", text: String(double(value)), bytes };
  },
  11: (from, at) => ({ kind: "boolean", text: String(from.byte(at) === 1), bytes: 1 }),
  18: (from, at, names) => {
    const { value, bytes } = from.unsigned(at);
    return { kind: "string", text: names[Number(value)] ?? null, bytes };
  },
};

/** A value of a known kind, without the byte that names the kind. */
export function readValue(from: Bytes, at: number, kind: number, names: readonly string[]): Value {
  return readers[kind]?.(from, at, names) ?? { kind: `kind ${kind}`, text: null, bytes: 0 };
}
