import type { Cluster, ClusterEvent, Level, Reply, Server } from "@lab/lab-schema";

export const levels: Record<Level, string> = {
  plain: "Plain, the default",
  after: "With the number of my last write",
  linearizable: "Checked with a majority (linearizable)",
};

export function verbOf(event: ClusterEvent): string {
  switch (event.do) {
    case "write":
      return `Write to ${event.at}`;
    case "write-and-die":
      return "Write, and stop the leader";
    case "read":
      return `Read from ${event.at}`;
    case "stop":
      return `Stop ${event.at}`;
    case "start":
      return `Start ${event.at}`;
    case "cut":
      return `Cut off ${event.at}`;
    case "join":
      return `Join ${event.at} again`;
  }
}

export const roleOf = ({ up, cut, leads }: Server) =>
  !up
    ? "Stopped"
    : cut
      ? leads
        ? "Leads, without a network"
        : "Without a network"
      : leads
        ? "Leads"
        : "Follows";

const list = (orders: number[]) =>
  orders.length === 1
    ? `Order ${orders[0]}`
    : `Orders ${orders.slice(0, -1).join(", ")} and ${orders.at(-1)}`;

interface Words {
  title: string;
  meaning: string;
  /** What the client should do now. */
  advice?: string;
}

/** What an answer means for the client. */
export function meaningOf(event: ClusterEvent, reply: Reply, cluster: Cluster): Words {
  const { status, order, orders = [], old } = reply;
  if (event.do === "read") {
    if (status === null)
      return { title: "No connection", meaning: `${reply.from} is stopped.`, advice: "Ask another server." };
    if (status === 503)
      return {
        title: "503, not sure enough",
        meaning: `${reply.from} can’t check with a majority, so it gives no data.`,
        advice: "Ask another server.",
      };
    const missing = cluster.confirmed.filter((each) => !orders.includes(each));
    return {
      title: `200, ${old ? "old data" : "up to date"}`,
      meaning: `${list(orders)}.${old ? ` ${list(missing)} ${missing.length > 1 ? "are" : "is"} missing, and nothing in the answer says so.` : ""}`,
    };
  }
  switch (status) {
    case 200:
      return { title: "200, stored", meaning: `At least two servers have order ${order}.` };
    case 409:
      return {
        title: "409, stored",
        meaning: `Order ${order} is committed. Only not every server has confirmed it.`,
        advice: "Don’t send it again.",
      };
    case 504:
      return {
        title: "504, nobody knows",
        meaning: `Order ${order} may be stored later, or never.`,
        advice: "Look for it before you send it again.",
      };
    case 503:
      return {
        title: "503, not stored",
        meaning: "No leader took the order.",
        advice: "Send it again a little later.",
      };
    default:
      return order
        ? {
            title: "No answer",
            meaning: `The connection ended. Order ${order} may be stored, or not.`,
            advice: "Look for it before you send it again.",
          }
        : { title: "No connection", meaning: `${reply.from} is stopped.`, advice: "Ask another server." };
  }
}

export const after = (seconds: number) => (seconds > 0 ? `after about ${seconds} seconds` : "at once");
