import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { Agent, type ClientRequest } from "node:http";
import { Duplex } from "node:stream";

/**
 * A connection that runs through the input and output of a program instead of a network.
 * A session's container has no network, so this is the only way to its HTTP port.
 */
class PipeSocket extends Duplex {
  private readonly child: ChildProcessWithoutNullStreams;

  constructor(child: ChildProcessWithoutNullStreams) {
    super();
    this.child = child;
    child.stdout.on("data", (chunk: Buffer) => {
      if (!this.push(chunk)) child.stdout.pause();
    });
    child.stdout.on("end", () => this.push(null));
    child.stdin.on("error", () => this.destroy());
    child.on("error", (error) => this.destroy(error));
    child.on("close", () => this.destroy());
    child.stderr.resume();
  }

  override _read() {
    this.child.stdout.resume();
  }

  override _write(chunk: Buffer, encoding: BufferEncoding, done: (error?: Error | null) => void) {
    this.child.stdin.write(chunk, encoding, done);
  }

  override _final(done: () => void) {
    this.child.stdin.end(done);
  }

  override _destroy(error: Error | null, done: (error?: Error | null) => void) {
    this.child.kill("SIGKILL");
    done(error);
  }

  // Node's HTTP client calls these on every socket. A pipe has nothing to set.
  setTimeout() {
    return this;
  }
  setNoDelay() {
    return this;
  }
  setKeepAlive() {
    return this;
  }
  ref() {
    return this;
  }
  unref() {
    return this;
  }
}

/** How long a connection may rest before the next request takes a new one. */
const restMs = 15_000;

/** An HTTP agent whose connections are opened by a program, and kept for the next request. */
export class PipeAgent extends Agent {
  private readonly open: () => ChildProcessWithoutNullStreams;
  private readonly waiting = new WeakMap<Duplex, NodeJS.Timeout>();

  constructor(open: () => ChildProcessWithoutNullStreams, most = 3, kept = 1) {
    super({ keepAlive: true, maxSockets: most, maxFreeSockets: kept });
    this.open = open;
  }

  override createConnection() {
    return new PipeSocket(this.open());
  }

  /** ArcadeDB closes a connection after 30 seconds without a request, and a pipe doesn't notice it. */
  override keepSocketAlive(socket: Duplex) {
    super.keepSocketAlive(socket);
    this.waiting.set(
      socket,
      setTimeout(() => socket.destroy(), restMs),
    );
    return true;
  }

  override reuseSocket(socket: Duplex, request: ClientRequest) {
    clearTimeout(this.waiting.get(socket));
    super.reuseSocket(socket, request);
  }
}
