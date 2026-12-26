"use client";

import { useId } from "react";
import type { Cluster, ClusterEvent, Level, Server } from "@lab/lab-schema";
import { Icon } from "@/components/ui/Icon";
import frame from "../frame/Frame.module.css";
import styles from "./Cluster.module.css";
import { levels, roleOf } from "./words";

interface ServersProps {
  cluster: Cluster;
  level: Level;
  onLevel: (level: Level) => void;
  onEvent: (event: ClusterEvent) => void;
}

/** The three servers with what each one holds. Every button does something to one of them. */
export function Servers({ cluster, level, onLevel, onEvent }: ServersProps) {
  return (
    <section className={frame.picture} aria-label="The three servers">
      <ul className={styles.servers}>
        {cluster.servers.map((server) => (
          <Card key={server.name} {...{ server, cluster, level, onEvent }} />
        ))}
      </ul>
      <div className={styles.own}>
        <label>
          How your own reads ask
          <select value={level} onChange={(event) => onLevel(event.target.value as Level)}>
            {Object.entries(levels).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className={frame.hint}>Try things out with the buttons. A step brings you back to the scenario.</p>
      </div>
    </section>
  );
}

function Card({
  server,
  cluster,
  level,
  onEvent,
}: Omit<ServersProps, "onLevel"> & {
  server: Server;
}) {
  const id = useId();
  const { name, up, cut, leads, log, applied } = server;
  return (
    <li className={styles.server} data-leads={leads || undefined} data-off={!up || cut || undefined}>
      <div className={styles.head}>
        <h3 id={id}>Server {name}</h3>
        <span>
          <Icon name={!up ? "close" : cut ? "minus" : leads ? "asterisk" : "check"} size={14} />{" "}
          {roleOf(server)}
        </span>
      </div>
      <ol className={styles.log} aria-label={`Orders on server ${name}`}>
        {log.map(({ order }, index) => {
          const stored = index < applied;
          const confirmed = cluster.confirmed.includes(order);
          return (
            <li key={order} data-stored={stored || undefined}>
              <strong>Order {order}</strong>
              <span>
                {stored
                  ? "stored"
                  : confirmed
                    ? "in the log, stored in a moment"
                    : "in the log, not confirmed"}
              </span>
            </li>
          );
        })}
      </ol>
      <div className={styles.buttons} role="group" aria-labelledby={id}>
        <button type="button" onClick={() => onEvent({ do: "write", at: name })}>
          Write
        </button>
        <button type="button" onClick={() => onEvent({ do: "read", at: name, level })}>
          Read
        </button>
        <button type="button" onClick={() => onEvent({ do: up ? "stop" : "start", at: name })}>
          {up ? "Stop" : "Start"}
        </button>
        <button type="button" onClick={() => onEvent({ do: cut ? "join" : "cut", at: name })}>
          {cut ? "Join" : "Cut off"}
        </button>
      </div>
    </li>
  );
}
