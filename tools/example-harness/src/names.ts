/** The names of the files hold long numbers that differ each time. */
export const mask = (name: string) =>
  name.replace(/\d{6,}(?=_|\.\d+\.)/g, "…").replace(/^txlog_\d+/, "txlog_…");

export const unique = (names: string[]) => [...new Set(names)];
