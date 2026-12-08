import type { ClientSocket } from '@encore/client';
import { startMetrics, type PerfReport } from './metrics';
import { runStorm } from './storm';

export type { PerfReport };

export interface PerfRun {
  /** Events per second. */
  rate: number;
  durationMs: number;
  giftShare?: number;
}

declare global {
  interface Window {
    /** Present on a stream page opened with `?perf` (ADR-006). */
    __encorePerf?: { run(options: PerfRun): Promise<PerfReport> };
  }
}

/**
 * Performance tools for the stream page, loaded only with `?perf` in the URL (ADR-006).
 * They ship as a separate lazy chunk, so the perf test measures the same production bundle
 * users get, and nobody else downloads them.
 */
export function installPerfTools(context: { socket: ClientSocket; streamId: string }): void {
  window.__encorePerf = {
    async run({ rate, durationMs, giftShare }) {
      const list = document.querySelector('[data-testid="chat-list"]');
      if (!list) throw new Error('The chat list is not on the page.');
      const metrics = startMetrics(list);
      const events = await runStorm({ ...context, rate, durationMs, giftShare });
      // One more frame so the last batch is painted and counted.
      await new Promise((resolve) => setTimeout(resolve, 100));
      return metrics.stop(events);
    },
  };
}
