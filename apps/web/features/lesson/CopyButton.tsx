"use client";

import { useState } from "react";
import styles from "./Code.module.css";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const words = { idle: "Copy", copied: "Copied", failed: "Select the text to copy it" };
  return (
    <>
      <button
        type="button"
        className={styles.copy}
        aria-label={state === "idle" ? "Copy code" : words[state]}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("copied");
          } catch {
            setState("failed");
          }
          setTimeout(() => setState("idle"), 2000);
        }}
      >
        {words[state]}
      </button>
      <span role="status" className="visually-hidden">
        {state === "idle" ? "" : words[state]}
      </span>
    </>
  );
}
