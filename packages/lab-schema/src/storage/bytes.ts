/** Reads the number forms of ArcadeDB's files (com.arcadedb.database.Binary). */
export class Bytes {
  readonly data: Uint8Array;
  private readonly view: DataView;

  constructor(data: Uint8Array) {
    this.data = data;
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }

  get length() {
    return this.data.length;
  }

  byte(at: number) {
    return this.view.getUint8(at);
  }

  short(at: number) {
    return this.view.getUint16(at);
  }

  int(at: number) {
    return this.view.getInt32(at);
  }

  long(at: number) {
    return Number(this.view.getBigInt64(at));
  }

  /** 7 bits in each byte, the low ones first. The high bit says that another byte follows. */
  unsigned(at: number): { value: bigint; bytes: number } {
    let value = 0n;
    for (let bytes = 0; bytes < 10; bytes++) {
      const part = this.byte(at + bytes);
      value |= BigInt(part & 0x7f) << BigInt(7 * bytes);
      if (part < 0x80) return { value: BigInt.asUintN(64, value), bytes: bytes + 1 };
    }
    throw new RangeError(`No number at ${at}`);
  }

  /** The same with the sign in the lowest bit, so that small negative numbers stay short. */
  signed(at: number): { value: bigint; bytes: number } {
    const { value, bytes } = this.unsigned(at);
    return { value: value & 1n ? -((value + 1n) >> 1n) : value >> 1n, bytes };
  }

  /** A length, then the text in UTF-8. */
  text(at: number): { value: string; bytes: number } {
    const { value, bytes } = this.unsigned(at);
    const end = at + bytes + Number(value);
    if (end > this.length) throw new RangeError(`The text at ${at} ends outside`);
    return { value: decoder.decode(this.data.subarray(at + bytes, end)), bytes: end - at };
  }
}

const decoder = new TextDecoder();
