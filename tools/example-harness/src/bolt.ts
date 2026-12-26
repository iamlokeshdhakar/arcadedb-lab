import { connect, type Socket } from "node:net";

/** The smallest Bolt client that can sign in, run one statement and read its rows. Version 4.4 of the protocol. */

type Value = string | number | boolean | null | Value[] | { [key: string]: Value };

const text = (value: string) => {
  const bytes = Buffer.from(value, "utf8");
  const head = bytes.length < 16 ? [0x80 + bytes.length] : [0xd1, bytes.length >> 8, bytes.length & 255];
  return Buffer.concat([Buffer.from(head), bytes]);
};
function pack(value: Value): Buffer {
  if (value === null) return Buffer.from([0xc0]);
  if (typeof value === "boolean") return Buffer.from([value ? 0xc3 : 0xc2]);
  if (typeof value === "string") return text(value);
  if (typeof value === "number") {
    const bytes = Buffer.alloc(9);
    bytes[0] = 0xcb;
    bytes.writeBigInt64BE(BigInt(value), 1);
    return bytes;
  }
  if (Array.isArray(value)) return Buffer.concat([Buffer.from([0x90 + value.length]), ...value.map(pack)]);
  const entries = Object.entries(value);
  return Buffer.concat([
    Buffer.from([0xa0 + entries.length]),
    ...entries.flatMap(([key, entry]) => [text(key), pack(entry)]),
  ]);
}

class Reader {
  private at = 0;
  private readonly bytes: Buffer;
  constructor(bytes: Buffer) {
    this.bytes = bytes;
  }
  private take(count: number) {
    this.at += count;
    return this.bytes.subarray(this.at - count, this.at);
  }
  private many = (count: number) => Array.from({ length: count }, () => this.value());
  private map = (count: number) =>
    Object.fromEntries(Array.from({ length: count }, () => [String(this.value()), this.value()]));
  value(): Value {
    const mark = this.take(1).readUInt8();
    if (mark < 0x80) return mark;
    if (mark >= 0xf0) return mark - 256;
    if (mark < 0x90) return this.take(mark - 0x80).toString();
    if (mark < 0xa0) return this.many(mark - 0x90);
    if (mark < 0xb0) return this.map(mark - 0xa0);
    // A structure: its kind, then its fields.
    if (mark < 0xc0) return [this.take(1).readUInt8(), ...this.many(mark - 0xb0)];
    if (mark === 0xc0) return null;
    if (mark === 0xc1) return this.take(8).readDoubleBE();
    if (mark === 0xc2 || mark === 0xc3) return mark === 0xc3;
    if (mark === 0xc8) return this.take(1).readInt8();
    if (mark === 0xc9) return this.take(2).readInt16BE();
    if (mark === 0xca) return this.take(4).readInt32BE();
    if (mark === 0xcb) return Number(this.take(8).readBigInt64BE());
    if (mark === 0xd0) return this.take(this.take(1).readUInt8()).toString();
    if (mark === 0xd1) return this.take(this.take(2).readUInt16BE()).toString();
    if (mark === 0xd4) return this.many(this.take(1).readUInt8());
    if (mark === 0xd8) return this.map(this.take(1).readUInt8());
    throw new Error(`Unknown Bolt value 0x${mark.toString(16)}`);
  }
}

const kinds = { success: 0x70, record: 0x71, failure: 0x7f };

export async function bolt(
  port: number,
  password: string,
  database: string,
  statement: string,
  parameters: Record<string, Value> = {},
): Promise<Value[][]> {
  const socket: Socket = connect(port, "127.0.0.1");
  const chunks: AsyncIterator<Buffer> = socket[Symbol.asyncIterator]() as AsyncIterator<Buffer>;
  let waiting = Buffer.alloc(0);
  const read = async (count: number) => {
    while (waiting.length < count) {
      const next = await chunks.next();
      if (next.done) throw new Error("The server closed the connection");
      waiting = Buffer.concat([waiting, next.value]);
    }
    const taken = waiting.subarray(0, count);
    waiting = waiting.subarray(count);
    return taken;
  };
  const send = (kind: number, ...fields: Value[]) => {
    const message = Buffer.concat([Buffer.from([0xb0 + fields.length, kind]), ...fields.map(pack)]);
    const length = Buffer.from([message.length >> 8, message.length & 255]);
    socket.write(Buffer.concat([length, message, Buffer.from([0, 0])]));
  };
  const answer = async () => {
    const parts: Buffer[] = [];
    for (let size = (await read(2)).readUInt16BE(); size > 0; size = (await read(2)).readUInt16BE()) {
      parts.push(await read(size));
    }
    const [kind, ...fields] = new Reader(Buffer.concat(parts)).value() as [number, ...Value[]];
    if (kind === kinds.failure) throw new Error(JSON.stringify(fields[0]));
    return { kind, fields };
  };
  try {
    socket.write(Buffer.from([0x60, 0x60, 0xb0, 0x17, 0, 0, 4, 4, ...Array<number>(12).fill(0)]));
    const version = await read(4);
    if (version[3] !== 4) throw new Error(`The server offers no Bolt 4.4: ${version.toString("hex")}`);
    send(0x01, { user_agent: "arcadedb-lab/1", scheme: "basic", principal: "root", credentials: password });
    await answer();
    send(0x10, statement, parameters, { db: database });
    await answer();
    send(0x3f, { n: 1000 });
    const rows: Value[][] = [];
    for (;;) {
      const { kind, fields } = await answer();
      if (kind !== kinds.record) return rows;
      rows.push(fields[0] as Value[]);
    }
  } finally {
    socket.destroy();
  }
}
