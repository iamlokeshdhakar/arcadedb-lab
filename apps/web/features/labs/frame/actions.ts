import type { Action } from "@lab/lab-schema";

interface Words {
  /** On the button. */
  verb: string;
  /** Beside it, in one sentence. */
  text: string;
  /** Over the answer, once it worked. */
  done: string;
}

/** What a step says that is not a statement. */
export function wordsFor(action: Action): Words {
  switch (action.do) {
    case "begin":
      return {
        verb: "Begin",
        text: `Opens a transaction with \`${action.isolation}\`.`,
        done: "The transaction is open",
      };
    case "commit":
      return { verb: "Commit", text: "Asks ArcadeDB to keep the changes.", done: "ArcadeDB says: committed" };
    case "rollback":
      return { verb: "Roll back", text: "Throws the changes away.", done: "Rolled back" };
    case "kill":
      return { verb: "End the process", text: "In your own container only.", done: "The process is gone" };
    case "measure":
      return { verb: "Measure", text: "Measures it.", done: "Measured" };
    case "start":
      return { verb: "Start ArcadeDB", text: "On the same files.", done: "ArcadeDB runs again" };
  }
}
