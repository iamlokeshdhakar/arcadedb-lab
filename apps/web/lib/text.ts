/** Text without code marks, for titles, search and page metadata. */
export function plain(text: string): string {
  return text.replaceAll("`", "");
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "openjdk version "21.0.13" 2026-…, …" becomes "Java 21.0.13". */
export function javaName(line: string): string {
  const number = /version "([^"]+)"/.exec(line)?.[1];
  return number ? `Java ${number}` : line;
}

const dates = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(isoDate: string): string {
  return dates.format(new Date(`${isoDate}T00:00:00Z`));
}

/** Two digits for labels: 1 becomes "01". The letter of a track stays as it is. */
export function twoDigits(value: number | string): string {
  return /^\d$/.test(String(value)) ? `0${value}` : String(value);
}
