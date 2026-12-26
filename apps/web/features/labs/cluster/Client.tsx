import type { Cluster, ClusterEvent, Compared, Reply } from "@lab/lab-schema";
import { Meta } from "@/components/ui/Text";
import frame from "../frame/Frame.module.css";
import { after, meaningOf, verbOf } from "./words";

interface ClientProps {
  event: ClusterEvent;
  reply: Reply | null;
  cluster: Cluster;
  real: Compared["answers"][number];
}

/** What the client got, what it means, and what real servers did at this step. */
export function Client({ event, reply, cluster, real }: ClientProps) {
  if (!reply) {
    return (
      <section className={frame.answer} aria-label="What happened">
        <p role="status">
          <strong>{verbOf(event)}: done.</strong> No client asked anything.
        </p>
        {real?.back ? (
          <p className={frame.hint}>A real server had caught up after {real.seconds} seconds.</p>
        ) : null}
      </section>
    );
  }
  const { title, meaning, advice } = meaningOf(event, reply, cluster);
  return (
    <section className={frame.answer} aria-label="What the client gets">
      <div className={frame.answerHead} role="status">
        <h3>{title}</h3>
        <Meta>{reply.status === null ? "Simulated" : `Simulated, ${after(reply.seconds)}`}</Meta>
      </div>
      <p>
        {meaning} {advice ? <strong>{advice}</strong> : null}
      </p>
      {real ? <p className={frame.hint}>{realWords(real)}</p> : null}
    </section>
  );
}

function realWords({ status, seconds, missed }: NonNullable<ClientProps["real"]>) {
  if (missed !== undefined)
    return `Real servers: ${missed} of 100 such reads missed the write that came right before them.`;
  if (status === null) return "Real servers: no answer either.";
  return `Real servers: ${status}, ${seconds < 1 ? "in less than a second" : `after ${seconds} seconds`}.`;
}
