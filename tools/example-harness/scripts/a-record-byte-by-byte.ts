import { readFileSync } from "node:fs";
import { filesOf, pagesOf, readNumber } from "../src/pages.ts";
import type { Script } from "../src/script.ts";

/** The mark of a text in front of a value. */
const text = 1;

/** Numbers without a sign: 7 bits in each byte. */
function plain(bytes: Buffer, at: number) {
  const byte = bytes[at];
  if (byte === undefined || byte > 0x7f) throw new Error("This script reads small numbers only");
  return byte;
}

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Bytes");
  await server.rows("Bytes", "CREATE DOCUMENT TYPE City");
  await server.rows("Bytes", "INSERT INTO City SET city = 'Goa', visits = 5");
  await server.stop();

  const file = filesOf(server.home, "Bytes").find(({ name }) => name.endsWith(".dict"));
  if (!file) throw new Error("No dictionary");
  const page = readFileSync(file.path);
  const dictionary = page.subarray(8, page.readInt32BE(4));
  const names: string[] = [];
  for (let at = 4; at < dictionary.length;) {
    const length = plain(dictionary, at);
    names.push(dictionary.toString("utf8", at + 1, at + 1 + length));
    at += 1 + length;
  }

  const record = pagesOf(server.home, "Bytes", "City_0")[0]?.slots[0]?.bytes;
  if (!record) throw new Error("No record");
  const lines: string[] = [];
  const show = (from: number, to: number, text: string) =>
    lines.push(
      `${[...record.subarray(from, to)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join(" ")
        .padEnd(14)}  ${text}`,
    );
  if (record[0] !== 0) throw new Error("Not a document");
  show(0, 1, "a document");
  const values = record.readInt32BE(1);
  show(1, 5, `the values begin at byte ${values}`);
  const count = plain(record, 5);
  show(5, 6, `${count} properties`);
  for (let i = 0; i < count; i++) {
    const at = 6 + i * 2;
    show(
      at,
      at + 2,
      `name ${plain(record, at)} in the dictionary, ${names[plain(record, at)]}: value at ${plain(record, at + 1)}`,
    );
  }
  let at = values;
  for (let i = 0; i < count; i++) {
    const kind = plain(record, at);
    const next = i + 1 < count ? values + plain(record, 6 + (i + 1) * 2 + 1) : undefined;
    if (kind === text) {
      const length = plain(record, at + 1);
      show(
        at,
        at + 2 + length,
        `kind ${kind}, a text of ${length} bytes: ${record.toString("utf8", at + 2, at + 2 + length)}`,
      );
      at += 2 + length;
    } else {
      const number = readNumber(record, at + 1);
      show(at, number.next, `kind ${kind}, a whole number: ${number.value}`);
      at = number.next;
    }
    if (next !== undefined && next !== at) throw new Error(`Value ${i} ends at ${at}, not at ${next}`);
  }
  return lines.join("\n");
};

export default script;
