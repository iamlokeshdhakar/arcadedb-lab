import type { Scenario } from "@lab/lab-schema";
import type { Driver } from "./driver.ts";
import { image } from "./content.ts";
import { limits } from "./limits.ts";
import { Problem } from "./problem.ts";
import { Session } from "./session.ts";

/** Knows every session, who it belongs to and when it must end. */
export class Registry {
  private readonly driver: Driver;
  private readonly sessions = new Map<string, Session>();
  private readonly statements = new Map<string, number[]>();
  private cleaning: Promise<number> | null = null;
  private ending = false;

  constructor(driver: Driver) {
    this.driver = driver;
  }

  get size() {
    return this.sessions.size;
  }

  of(owner: string): Session[] {
    return [...this.sessions.values()].filter((session) => session.owner === owner && !session.over);
  }

  /** The session with this id, if it belongs to this learner. Someone else's looks like none. */
  find(owner: string, id: string): Session {
    const session = this.sessions.get(id);
    if (!session || session.owner !== owner || session.over) {
      throw new Problem("session-over", "This session has ended.");
    }
    return session;
  }

  /** A learner has one session. It is used again, or a new one starts. */
  async start(owner: string, scenario: Scenario): Promise<Session> {
    const again = () => this.of(owner)[0];
    if (!again()) {
      const missing = await this.driver.problem(image.name);
      if (missing) throw new Problem("engine-missing", missing);
      await this.clean();
    }
    if (this.ending) throw new Problem("engine-missing", "The lab runner is ending.");
    // From here to the new entry nothing may wait, or two requests at once would both start one.
    const same = again();
    if (same) {
      await same.opened;
      await same.reset(scenario);
      return same;
    }
    if (this.sessions.size >= limits.sessionsPerHost) {
      throw new Problem(
        "no-capacity",
        "All databases of this computer are in use. Try again in a few minutes.",
      );
    }
    const session = new Session(this.driver, owner, scenario);
    this.sessions.set(session.id, session);
    try {
      await session.open();
      return session;
    } catch (error) {
      await this.end(session);
      throw error;
    }
  }

  async end(session: Session) {
    this.sessions.delete(session.id);
    await session.close();
  }

  /** Counts a statement and refuses it above the limit for one minute. */
  count(owner: string) {
    const from = Date.now() - 60_000;
    const recent = (this.statements.get(owner) ?? []).filter((time) => time > from);
    if (recent.length >= limits.statementsPerMinute) {
      throw new Problem(
        "too-many",
        `The lab runs ${limits.statementsPerMinute} statements a minute. Wait a moment.`,
      );
    }
    this.statements.set(owner, [...recent, Date.now()]);
  }

  /** Ends what is over, and removes containers that nobody owns, such as those of a runner that crashed. */
  clean(): Promise<number> {
    this.cleaning ??= this.cleanNow().finally(() => {
      this.cleaning = null;
    });
    return this.cleaning;
  }

  private async cleanNow(): Promise<number> {
    const over = [...this.sessions.values()].filter((session) => session.over);
    await Promise.all(over.map((session) => this.end(session)));
    for (const [owner, times] of this.statements) {
      if ((times.at(-1) ?? 0) < Date.now() - 60_000) this.statements.delete(owner);
    }
    return this.driver.sweep((id) => this.sessions.has(id));
  }

  /** For the end of the runner. No session starts after this. */
  async endAll() {
    this.ending = true;
    await Promise.all([...this.sessions.values()].map((session) => this.end(session)));
  }
}
