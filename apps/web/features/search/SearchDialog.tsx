"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { Pill } from "@/components/ui/Pill";
import { searchLimit } from "./limit";
import type { Search, SearchEntry } from "./search";
import styles from "./Search.module.css";

const openSearch = "lab:open-search";

export function SearchButton() {
  return (
    <button
      type="button"
      className={styles.iconButton}
      aria-label="Search"
      aria-keyshortcuts="/"
      title="Search ( / )"
      onClick={() => window.dispatchEvent(new Event(openSearch))}
    >
      <Icon name="search" size={18} />
    </button>
  );
}

type Loading = "idle" | "loading" | "ready" | "failed";

export function SearchDialog() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<Search | null>(null);
  const [loading, setLoading] = useState<Loading>("idle");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchEntry[]>([]);

  useEffect(() => {
    const load = async () => {
      if (search.current) return;
      setLoading("loading");
      try {
        const [{ createSearch }, response] = await Promise.all([
          import("./search"),
          fetch("/search-index.json"),
        ]);
        if (!response.ok) throw new Error(String(response.status));
        search.current = createSearch((await response.json()) as SearchEntry[]);
        setResults(search.current(input.current?.value ?? ""));
        setLoading("ready");
      } catch {
        setLoading("failed");
      }
    };
    const open = () => {
      if (!dialog.current || dialog.current.open) return;
      dialog.current.showModal();
      input.current?.select();
      void load();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = target.closest("input, select, textarea, [contenteditable]");
      const slash = event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (slash) {
        event.preventDefault();
        open();
      }
    };
    window.addEventListener(openSearch, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(openSearch, open);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const close = () => dialog.current?.close();

  /** Arrow keys walk from the field through the results and back. */
  const onArrow = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...(list.current?.querySelectorAll("a") ?? [])];
    if (links.length === 0) return;
    event.preventDefault();
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next = event.key === "ArrowDown" ? Math.min(at + 1, links.length - 1) : at - 1;
    (links[next] ?? input.current)?.focus();
  };

  const count = results.length;
  let message: string;
  if (loading === "failed") message = "The search didn't load. Close it and try again.";
  else if (query.trim() && loading !== "ready") message = "Getting things ready.";
  else if (query.trim() && count === 0) message = "Nothing found. Try a shorter word or a lesson number.";
  else if (query.trim() && count === searchLimit)
    message = `The first ${count} results. Add a word to narrow them.`;
  else if (query.trim()) message = `${count} ${count === 1 ? "result" : "results"}`;
  else message = "Search titles and outcomes, or type a number such as 4.3.";

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label="Search the curriculum"
      onKeyDown={onArrow}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <div className={styles.panel}>
        <form
          className={styles.form}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const first = results[0];
            if (!first) return;
            close();
            router.push(first.href);
          }}
        >
          <Icon name="search" size={20} />
          <input
            ref={input}
            type="search"
            aria-label="Search lessons, levels, labs and parts"
            aria-describedby="search-message"
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setResults(search.current?.(event.target.value) ?? []);
            }}
          />
          <button type="button" className={styles.iconButton} aria-label="Close search" onClick={close}>
            <Icon name="close" size={20} />
          </button>
        </form>
        <p id="search-message" role="status" className={styles.message}>
          {message}
        </p>
        {count > 0 ? (
          <ul ref={list} className={styles.results}>
            {results.map((entry) => (
              <li key={entry.id}>
                <Link href={entry.href} onClick={close}>
                  <span className={styles.number}>{entry.number}</span>
                  <span>
                    <span className={styles.title}>{entry.title}</span>
                    <span className={styles.outcome}>{entry.outcome}</span>
                  </span>
                  <span className={styles.kind}>
                    {entry.kind}
                    {entry.planned ? <Pill open>Planned</Pill> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </dialog>
  );
}
