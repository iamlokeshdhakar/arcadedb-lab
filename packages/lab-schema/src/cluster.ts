import { z } from "zod";

/**
 * A simulation of three servers that keep the same database. No ArcadeDB takes part. `rules` says in words what the
 * functions below do. A script plays the scenarios on three real servers and compares the answers, see
 * services/lab-runner/src/cluster.ts.
 */
export const serverNames = ["A", "B", "C"] as const;
export type ServerName = (typeof serverNames)[number];
export type Quorum = "majority" | "all";
/** How sure a read must be. `after` hands back the number that the last write was answered with. */
export type Level = "plain" | "after" | "linearizable";

const server = z.enum(serverNames);

export const eventSchema = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("write"), at: server }),
  /** The leader copies the write, and stops before it can answer. */
  z.strictObject({ do: z.literal("write-and-die") }),
  z.strictObject({
    do: z.literal("read"),
    at: server,
    level: z.enum(["plain", "after", "linearizable"]).default("plain"),
  }),
  z.strictObject({ do: z.literal("stop"), at: server }),
  z.strictObject({ do: z.literal("start"), at: server }),
  /** Takes away its network. It still runs, and a client beside it can still ask it. */
  z.strictObject({ do: z.literal("cut"), at: server }),
  z.strictObject({ do: z.literal("join"), at: server }),
]);
export type ClusterEvent = z.infer<typeof eventSchema>;

export interface Entry {
  /** The place in the log. */
  index: number;
  /** Each election begins a new term. */
  term: number;
  order: number;
}

export interface Server {
  name: ServerName;
  up: boolean;
  cut: boolean;
  leads: boolean;
  log: Entry[];
  /** So many entries of its log are in its database. A read sees only these. */
  applied: number;
}

export interface Reply {
  /** What HTTP says, or null when no answer comes. */
  status: 200 | 409 | 503 | 504 | null;
  /** Seconds until then with the settings that ArcadeDB has by itself, about. */
  seconds: number;
  /** The server that gave it, or was asked in vain. */
  from: ServerName;
  /** The orders that a read found. */
  orders?: number[];
  /** A read that misses an order which the cluster had confirmed. */
  old?: boolean;
  /** Is the order of this write stored? Nobody can tell while it is open. */
  order?: number;
}

export interface Cluster {
  quorum: Quorum;
  servers: Server[];
  term: number;
  /** The leader stopped a moment ago, and nobody has noticed it yet. */
  gone: boolean;
  /** Orders are numbered, so that each can be followed. */
  orders: number;
  /** Orders that a majority holds. They are never lost. */
  confirmed: number[];
  /** What the client got with its last confirmed write. */
  bookmark: number;
}

const first: Entry = { index: 1, term: 1, order: 1 };

export const newCluster = (quorum: Quorum = "majority"): Cluster => ({
  quorum,
  servers: serverNames.map((name) => ({
    ...{ name, up: true, cut: false, leads: name === "A" },
    ...{ log: [first], applied: 1 },
  })),
  term: 1,
  gone: false,
  orders: 1,
  confirmed: [1],
  bookmark: 1,
});

export const majority = 2;

const of = (cluster: Cluster, name: ServerName) =>
  cluster.servers.find((each) => each.name === name) as Server;

/** The servers that this one can talk to, and itself. */
const near = (cluster: Cluster, { name }: Server) =>
  cluster.servers.filter((each) => each.up && (each.name === name || (!each.cut && !of(cluster, name).cut)));

const last = ({ log }: Server) => log.at(-1) ?? first;
/** A log is newer when its last entry has a later term, or the same term and a later place. */
const newer = (one: Server, two: Server) =>
  last(one).term - last(two).term || last(one).index - last(two).index;

const leaderFor = (cluster: Cluster, server: Server) => near(cluster, server).find(({ leads }) => leads);

/** The followers take over the log of their leader. What it doesn't have is thrown away. */
function copy(cluster: Cluster, leader: Server) {
  const reached = near(cluster, leader);
  for (const each of reached) each.log = [...leader.log];
  if (reached.length < majority) return false;
  for (const { order } of leader.log) if (!cluster.confirmed.includes(order)) cluster.confirmed.push(order);
  leader.applied = leader.log.length;
  return true;
}

/** The next message of the leader tells its followers what is confirmed. */
function moment(cluster: Cluster) {
  for (const leader of cluster.servers.filter(({ up, leads }) => up && leads)) {
    if (near(cluster, leader).length < majority) continue;
    copy(cluster, leader);
    for (const each of near(cluster, leader)) each.applied = each.log.length;
  }
}

/** About ten seconds: long enough to notice that a leader is gone, and to elect another one. */
function while10(cluster: Cluster) {
  cluster.gone = false;
  for (const each of cluster.servers)
    if (each.leads && (!each.up || near(cluster, each).length < majority)) each.leads = false;
  const group = cluster.servers
    .map((each) => (each.up ? near(cluster, each) : []))
    .find((all) => all.length >= majority);
  if (group && !group.some(({ leads }) => leads)) {
    const next = group.toSorted((one, two) => newer(two, one))[0];
    if (next) {
      next.leads = true;
      cluster.term += 1;
    }
  }
  moment(cluster);
}

function stop(cluster: Cluster, server: Server) {
  cluster.gone ||= server.leads;
  Object.assign(server, { up: false, leads: false });
}

function write(cluster: Cluster, at: Server): Reply {
  const from = at.name;
  const leader = leaderFor(cluster, at);
  if (!leader) {
    // Right after a leader is gone, the others still try to hand a write on to it. Later they wait for a new one.
    const believed = cluster.gone || cluster.servers.some(({ leads }) => leads);
    while10(cluster);
    return { status: 503, seconds: believed ? 15 : 20, from };
  }
  const order = (cluster.orders += 1);
  leader.log = [...leader.log, { index: last(leader).index + 1, term: cluster.term, order }];
  if (!copy(cluster, leader)) {
    while10(cluster);
    return { status: 504, seconds: 10, from, order };
  }
  if (cluster.quorum === "all" && near(cluster, leader).length < cluster.servers.length) {
    while10(cluster);
    return { status: 409, seconds: 10, from, order };
  }
  cluster.bookmark = last(leader).index;
  return { status: 200, seconds: 0, from, order };
}

function read(cluster: Cluster, at: Server, level: Level): Reply {
  const from = at.name;
  const enough = () => (at.log[at.applied - 1]?.index ?? 0) >= cluster.bookmark;
  let seconds = 0;
  if (level === "linearizable" || (level === "after" && !enough())) {
    if (leaderFor(cluster, at) && near(cluster, at).length >= majority) moment(cluster);
    else {
      // It gives up before a new leader is there. The next one finds it.
      while10(cluster);
      seconds = 10;
      if (level === "linearizable") return { status: 503, seconds, from };
    }
  }
  const orders = at.log.slice(0, at.applied).map(({ order }) => order);
  const old = cluster.confirmed.some((order) => !orders.includes(order));
  return { status: 200, seconds, from, orders, old };
}

/** What an event does. The state before it stays as it is. */
export function happen(before: Cluster, event: ClusterEvent): { cluster: Cluster; reply: Reply | null } {
  const cluster = structuredClone(before);
  // Whoever stops, starts or loses the network: the last message of the leader had come before.
  if (event.do !== "read") moment(cluster);
  if (event.do === "write-and-die") {
    const leader = cluster.servers.find(({ up, leads }) => up && leads);
    if (!leader) return { cluster, reply: null };
    const { order } = write(cluster, leader);
    stop(cluster, leader);
    // Nobody told the client, so it has no number to hand back.
    cluster.bookmark = before.bookmark;
    return { cluster, reply: { status: null, seconds: 0, from: leader.name, ...(order && { order }) } };
  }
  const at = of(cluster, event.at);
  switch (event.do) {
    case "write":
    case "read":
      if (!at.up) return { cluster, reply: { status: null, seconds: 0, from: at.name } };
      return { cluster, reply: event.do === "write" ? write(cluster, at) : read(cluster, at, event.level) };
    case "stop":
      stop(cluster, at);
      return { cluster, reply: null };
    case "cut":
      at.cut = true;
      return { cluster, reply: null };
    case "start":
    case "join":
      Object.assign(at, event.do === "start" ? { up: true } : { cut: false });
      while10(cluster);
      return { cluster, reply: null };
  }
}
