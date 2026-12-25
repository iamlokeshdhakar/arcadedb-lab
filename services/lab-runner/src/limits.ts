/** Every limit of a lab session in one place. docs/phase-3/measurements.md says where the values come from. */
export const limits = {
  /** Container */
  memoryMb: 768,
  heapMb: 320,
  cpus: 2,
  processes: 256,
  /** Databases, settings and logs live in memory, so this also counts toward memoryMb. */
  storageMb: 192,
  logMb: 8,
  temporaryMb: 16,

  /** Session */
  startMs: 60_000,
  idleMs: 15 * 60_000,
  maximumAgeMs: 60 * 60_000,
  sessionsPerHost: 4,
  databases: 3,

  /** Statement */
  /** How long a request waits for the one before it, and how many may wait. */
  waitMs: 1000,
  waiting: 4,
  statementMs: 10_000,
  /** ArcadeDB should stop a statement itself. If it has not by then, the session is started again. */
  hardStopMs: 15_000,
  statementBytes: 20_000,
  parameterBytes: 20_000,
  rows: 500,
  answerBytes: 4_000_000,
  drawnVertices: 60,
  drawnEdges: 400,
  /** Most bytes of one file that the lab reads to show it, and of the end of a log file. */
  readBytes: 8_000_000,
  readLogBytes: 2_000_000,
  /** How long a page may take from the log to its file before the lab shows it anyway. */
  settleMs: 2000,
  /** An open transaction ends by itself after this time without a statement. ArcadeDB's own value is 5 seconds. */
  transactionSeconds: 15 * 60,
  /** The most that ArcadeDB itself lets one answer have. */
  serverRows: 10_000,
  statementsPerMinute: 120,

  /** Measurement. packages/lab-schema/src/measure.ts caps the data and the clients. */
  measure: {
    rounds: 3,
    sliceMs: 700,
    warmMs: 1000,
    /** Most readings that one round stores for one value. */
    readings: 20_000,
    /** The whole measurement, with its data. */
    allMs: 60_000,
    /** Connections of its own, one for each client. */
    connections: 16,
  },
} as const;
