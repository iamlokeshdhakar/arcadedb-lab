"use client";

import { useState } from "react";
import type { IndexEntry } from "@lab/lab-schema";
import { OutlineButton } from "@/components/ui/Actions";
import styles from "./Indexes.module.css";
import type { Search } from "./useIndex";

interface SearchFormProps {
  indexes: IndexEntry[];
  search: Search;
  onSearch: (search: Search) => void;
}

/** Opens an index, and looks for a key of the learner's own. */
export function SearchForm({ indexes, search, onSearch }: SearchFormProps) {
  const [key, setKey] = useState(search.key);
  const index = indexes.find(({ name }) => name === search.index);
  const one = index?.properties.length === 1;
  return (
    <form
      className={styles.search}
      onSubmit={(event) => {
        event.preventDefault();
        onSearch({ index: search.index, key: key.trim() });
      }}
    >
      <label>
        Index
        <select value={search.index} onChange={(event) => onSearch({ index: event.target.value, key: "" })}>
          {indexes.map(({ name }) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {one ? (
        <>
          <label>
            Look for
            <input
              type="text"
              value={key}
              maxLength={200}
              spellCheck={false}
              autoCapitalize="off"
              onChange={(event) => setKey(event.target.value)}
            />
          </label>
          <OutlineButton type="submit" disabled={key.trim() === ""}>
            Find
          </OutlineButton>
        </>
      ) : null}
    </form>
  );
}
