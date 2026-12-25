/**
 * A simulation of what happens to a change right after its commit was answered, when the process is killed or the
 * power fails. No database takes part. It follows the order in the code (TransactionManager and WALFile, ST-6 to ST-8
 * of docs/phase-0/05): the log goes to the operating system before the commit is answered, and with `txWalFlush` at
 * 1 or 2 also to the disk. The page follows later.
 */
export type Flush = 0 | 1 | 2;
export type Cut = "kill" | "power";
export type Place = "memory" | "system" | "disk";

/** What stands where when the client has its answer. */
export const placesOf = (flush: Flush): { page: Place; log: Place } => ({
  page: "memory",
  log: flush === 0 ? "system" : "disk",
});

/** A killed process loses its own memory. Without power, the memory of the operating system is lost too. */
export const lostIn = (cut: Cut): Place[] => (cut === "kill" ? ["memory"] : ["memory", "system"]);

/**
 * Is the change there after the next start? What only the operating system had can be on the disk by chance, because
 * it writes by itself from time to time. So nobody can say.
 */
export const fateOf = (cut: Cut, flush: Flush): "there" | "unsure" =>
  lostIn(cut).includes(placesOf(flush).log) ? "unsure" : "there";
