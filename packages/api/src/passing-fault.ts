/**
 * A fault that passes: the database too busy, two writes waiting on each other, a connection lost or never given. It
 * says nothing of what was asked — the same thing asked again a moment later is taken — so it must never be answered as
 * though the farm had looked at somebody's work and refused it.
 *
 * Named one by one, and never "anything unknown": a fault that comes back every time, met as passing, would hold a
 * phone's outbox behind one entry for ever.
 */
const PASSING_STATES = new Set([
  // Two transactions could not both have gone first.
  "40001",
  // A deadlock, which this one lost.
  "40P01",
  // A lock not given in time.
  "55P03",
  // A statement stopped at the time the farm allows one.
  "57014",
  // The database going down, or coming up.
  "57P01",
  "57P02",
  "57P03",
  // A transaction stopped for standing idle.
  "25P03",
]);

/** Whole classes of them: the connection's own faults, and a database out of room or connections. */
const PASSING_CLASSES = ["08", "53"];

/** What the socket says when the database is not there to answer. */
const PASSING_SOCKETS = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
]);

/** The pool's and the driver's own, which carry no code. */
const PASSING_WORDS =
  /timeout exceeded when trying to connect|connection terminated|client has encountered a connection error/iu;

/** How deep a fault is looked for: the query builder wraps the driver's, which may wrap the socket's. */
const DEEPEST = 5;

const saysItPasses = (fault: { code?: unknown; message?: unknown }) => {
  const { code, message } = fault;
  if (typeof code === "string") {
    return (
      PASSING_STATES.has(code) ||
      PASSING_SOCKETS.has(code) ||
      (code.length === 5 &&
        PASSING_CLASSES.some((kind) => code.startsWith(kind)))
    );
  }
  return typeof message === "string" && PASSING_WORDS.test(message);
};

/** Whether the database, rather than the farm, would not take it — and would a moment later. */
export const isPassingFault = (error: unknown): boolean => {
  let fault = error;
  for (let depth = 0; depth < DEEPEST; depth += 1) {
    if (typeof fault !== "object" || fault === null) {
      return false;
    }
    if (saysItPasses(fault)) {
      return true;
    }
    fault = (fault as { cause?: unknown }).cause;
  }
  return false;
};
