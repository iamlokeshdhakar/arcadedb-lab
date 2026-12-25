import { Bytes } from "./bytes.ts";

/** The names of a dictionary file. The id of a name is its place in the file (engine/Dictionary.java). */
export function readNames(file: Uint8Array, pageBytes: number): string[] {
  const names: string[] = [];
  for (let start = 0; start + pageBytes <= file.length; start += pageBytes) {
    const page = new Bytes(file.subarray(start, start + pageBytes));
    // The first 4 bytes of the content are an old counter that nobody keeps up. The length says where the names end.
    for (let at = pageHeader + 4; at < page.int(4);) {
      const { value, bytes } = page.text(at);
      names.push(value);
      at += bytes;
    }
  }
  return names;
}

/** Every page starts with its version and the length of its content (engine/BasePage.java). */
export const pageHeader = 8;
