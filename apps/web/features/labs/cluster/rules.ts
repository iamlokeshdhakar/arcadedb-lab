/** A place in the source code or in the docs, at the commits that content/version.yaml names. */
export interface Source {
  title: string;
  in: "code" | "docs";
  path: string;
  line: number;
}

const settings = "engine/src/main/java/com/arcadedb/GlobalConfiguration.java";
const raft = "ha-raft/src/main/java/com/arcadedb/server/ha/raft";
const concepts = "src/main/asciidoc/concepts/high-availability.adoc";
const operations = "src/main/asciidoc/how-to/operations/ha.adoc";

/** What the simulation follows. packages/lab-schema/src/cluster.ts carries it out, in the same order. */
export const rules: { rule: string; source: Source }[] = [
  {
    rule: "One server leads. Every write goes through it, also when you send it to another server.",
    source: { title: "Leader and replicas", in: "docs", path: concepts, line: 16 },
  },
  {
    rule: "A write counts once two of the three servers have it. Then it stays.",
    source: { title: "Write quorum", in: "docs", path: concepts, line: 72 },
  },
  {
    rule: "With `all`, two servers are still enough to store it. If the third doesn’t confirm within 10 seconds, the answer is 409.",
    source: {
      title: "RaftGroupCommitter.java",
      in: "code",
      path: `${raft}/RaftGroupCommitter.java`,
      line: 582,
    },
  },
  {
    rule: "A leader that reaches nobody answers 504 after 10 seconds, and leads no longer. The write stays in its log.",
    source: { title: "Unknown outcome", in: "docs", path: operations, line: 780 },
  },
  {
    rule: "Two servers that miss their leader elect a new one after 5 to 10 seconds. It must have the newest log of the two.",
    source: { title: "Election timeout", in: "code", path: settings, line: 2658 },
  },
  {
    rule: "A write that finds no leader ends with 503. That takes 15 seconds while the server still believes in the old leader, and 20 once it knows that there is none.",
    source: { title: "Waiting for a leader", in: "code", path: settings, line: 3260 },
  },
  {
    rule: "A server that comes back takes over the log of the leader. What only it had is thrown away.",
    source: { title: "Split-brain protection", in: "docs", path: concepts, line: 119 },
  },
  {
    rule: "A plain read asks nobody else. With the number of a write, the server waits up to 10 seconds for that write, and then answers with what it has.",
    source: {
      title: "AppliedIndexWaits.java",
      in: "code",
      path: `${raft}/AppliedIndexWaits.java`,
      line: 197,
    },
  },
  {
    rule: "A `linearizable` read checks with a majority first. Without one, or right after the leader is gone, it ends with 503.",
    source: { title: "Reads that can’t be confirmed", in: "docs", path: operations, line: 594 },
  },
];

export const leftOut = [
  "Times are rounded. With real servers they change from run to run, and a new leader can be there sooner or later.",
  "If both servers could lead, the simulation takes the first one.",
  "A server that comes back has caught up at once. The real ones needed a second or two, and at times half a minute or more.",
  "“Stop” means that the whole computer is gone. Nothing here shows a full disk, a slow network or a lost disk.",
];
