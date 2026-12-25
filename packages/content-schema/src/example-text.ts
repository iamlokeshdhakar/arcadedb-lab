import type { Example } from "./schemas.ts";

export interface ExampleText {
  setup: string | undefined;
  statement: string;
  expected: string | undefined;
}

/** The text of an example as a reader sees it, and as the harness runs it. */
export function exampleText(example: Example, version: string): ExampleText {
  const fill = (value: string) => value.replaceAll("{{version}}", version);
  return {
    setup: example.setup && fill(example.setup),
    statement: fill(example.statement),
    expected: example.expected && fill(example.expected),
  };
}
