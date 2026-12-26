/** Choices of the reader that live on <html>, where the styles read them. No React here. */
export const settings = {
  theme: { key: "arcadedb-lab.theme", values: ["light", "dark"] },
  /** How a written lesson opens: one step at a time, or as one page. */
  reading: { key: "arcadedb-lab.reading", values: ["steps", "page"] },
} as const;

export type SettingName = keyof typeof settings;
export type SettingValue<Name extends SettingName> = (typeof settings)[Name]["values"][number];

/** The first value is the one a new reader gets. */
export function readSetting<Name extends SettingName>(name: Name, stored: string | null | undefined) {
  const values: readonly string[] = settings[name].values;
  return (stored && values.includes(stored) ? stored : values[0]) as SettingValue<Name>;
}
