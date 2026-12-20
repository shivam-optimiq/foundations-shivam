/**
 * Process each event once  ·  Hard
 *
 * Message brokers deliver at least once, so the same event can arrive twice, even at the same moment.
 * Processing a payment or a reply twice is a real bug. Make a processor that runs each event id once.
 *
 * Examples
 *
 *   process({ id: "e1" }) twice      ->  handler runs once, both calls get the same result
 *   two calls for e1 at the same time ->  handler still runs once
 *   handler fails for e1             ->  the next process(e1) runs it again
 *
 * Rules
 *
 *   - Remember the result per event id.
 *   - A second call while the first is still running must wait for that same run.
 *   - Failures are not remembered, so the event can be retried.
 *
 * Check your answer:  pnpm learn   or   pnpm test process-once
 * Stuck? Open HINTS.md in this folder, one hint at a time.
 */
// An event: an id plus a payload. T is the payload's type, chosen when you create the processor
export interface Event<T> {
  id: string;
  payload: T;
}

export class OnceProcessor<T> {
  // Notebook: event id -> the Promise of that event's run
  private readonly runs = new Map<string, Promise<string>>();

  // handler does the real work: takes an event, returns a Promise of text
  constructor(private readonly handler: (event: Event<T>) => Promise<string>) {}

  process(_event: Event<T>): Promise<string> {
    // 1. Seen this id before? Return the same Promise, so the handler never runs twice
    const savedRun = this.runs.get(_event.id);
    if (savedRun) return savedRun;

    // 2. Not seen: start the work. We get a pending Promise straight away
    const run = this.handler(_event);

    // 3. Write it down immediately, so a second call arriving now finds it and waits
    this.runs.set(_event.id, run);

    // 4. If it fails, erase the id so it can be retried, and re-throw so the caller knows
    return run.catch((error) => {
      this.runs.delete(_event.id);
      throw error;
    });
  }
}
