"use client";

import { Icon } from "@/components/ui/Icon";
import { setSetting, useSetting } from "./useSetting";
import styles from "./Reader.module.css";

const themes = [
  { id: "light", name: "Light", icon: "sun" },
  { id: "dark", name: "Dark", icon: "moon" },
] as const;

/**
 * The switch in the bar: a sun and a moon, and the theme that is on stands out. Large windows name both.
 * The styles read the theme from <html>, so that it shows the right side before React runs.
 */
export function ThemeSwitch() {
  const dark = useSetting("theme") === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? "Switch to the light theme" : "Switch to the dark theme"}
      className={styles.switch}
      onClick={() => setSetting("theme", dark ? "light" : "dark")}
    >
      {themes.map(({ id, name, icon }) => (
        <span key={id} className={styles.side} data-side={id}>
          <Icon name={icon} size={16} />
          <span className={styles.word}>{name}</span>
        </span>
      ))}
    </button>
  );
}

/** The same choice with its words, for the menu. */
export function ThemeChoice() {
  const theme = useSetting("theme");
  return (
    <div role="group" aria-label="Theme" className={styles.choice}>
      {themes.map(({ id, name, icon }) => (
        <button
          key={id}
          type="button"
          className={styles.side}
          data-side={id}
          aria-pressed={theme === id}
          onClick={() => setSetting("theme", id)}
        >
          <Icon name={icon} size={16} />
          {name}
        </button>
      ))}
    </div>
  );
}
