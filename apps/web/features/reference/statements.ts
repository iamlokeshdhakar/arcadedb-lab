/**
 * The statements a learner comes back for. Each one is an example of a lesson, so it ran on a real server,
 * and a unit test keeps every name here pointing at one.
 */
interface Entry {
  /** The example, and what it is good for in a few words. */
  example: string;
  task: string;
}

export const statementGroups: { id: string; title: string; light: string; entries: Entry[] }[] = [
  {
    id: "set-up",
    title: "Set up",
    light: "Types and indexes",
    entries: [
      { example: "create-the-type-city", task: "Create a type" },
      { example: "create-an-index", task: "Create an index" },
      { example: "the-types-of-a-database", task: "List the types and count their records" },
    ],
  },
  {
    id: "change",
    title: "Store and change",
    light: "One record or several",
    entries: [
      { example: "insert-goa", task: "Store a record" },
      { example: "count-one-more-visit", task: "Change a record" },
      { example: "delete-what-you-saw", task: "Delete the records that fit" },
      { example: "move-money", task: "Change several records, all or nothing" },
    ],
  },
  {
    id: "read",
    title: "Read",
    light: "Filter, sort, count",
    entries: [
      { example: "several-conditions", task: "Filter by several conditions" },
      { example: "the-second-page", task: "Sort, and take one page" },
      { example: "one-row-for-each-city", task: "Group and count" },
      { example: "a-join-by-link", task: "Read through a link, without a join" },
      { example: "reviews-with-a-word", task: "Search for a word, with a full-text index" },
    ],
  },
  {
    id: "graph",
    title: "Walk the graph",
    light: "Vertices, edges, paths",
    entries: [
      { example: "two-people", task: "Create vertices" },
      { example: "connect-two-people", task: "Connect them with an edge" },
      { example: "friends-as-rows", task: "Follow an edge" },
      { example: "friends-of-friends", task: "Follow two edges in a row" },
      { example: "the-fewest-roads", task: "Find a shortest path" },
      { example: "friends-in-cypher", task: "Follow an edge in Cypher" },
    ],
  },
  {
    id: "check",
    title: "Check a query",
    light: "Before it is slow",
    entries: [{ example: "a-plan-with-an-index", task: "See whether a query uses an index" }],
  },
];
