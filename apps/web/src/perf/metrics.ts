export interface PerfReport {
  /** Events delivered by the storm. */
  events: number;
  durationMs: number;
  /** Frames the browser painted per second. */
  fps: number;
  p95FrameMs: number;
  maxFrameMs: number;
  /** Frames longer than 50 ms: visible stutter. */
  slowFrames: number;
  longTasks: number;
  longTaskTotalMs: number;
  maxLongTaskMs: number;
  /** How long a task (a keypress, a click) waits in the queue: p95 and max, sampled every 50 ms. */
  queueDelayP95Ms: number;
  queueDelayMaxMs: number;
  /** Times the chat list's DOM changed: one per Vue render that touched it. */
  domCommits: number;
  domNodes: number;
}

const percentile = (values: number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
};

const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Collects what a user feels during a storm (ADR-006): frame times (smoothness), long tasks
 * and queue delay (responsiveness to input), DOM commits (how often Vue re-rendered).
 */
export function startMetrics(list: Element) {
  const start = performance.now();
  const frames: number[] = [];
  let lastFrame = start;
  let raf = 0;
  const onFrame = (t: number): void => {
    frames.push(t - lastFrame);
    lastFrame = t;
    raf = requestAnimationFrame(onFrame);
  };
  raf = requestAnimationFrame(onFrame);

  const longTasks: number[] = [];
  const observer = new PerformanceObserver((entries) =>
    entries.getEntries().forEach((e) => longTasks.push(e.duration)),
  );
  try {
    observer.observe({ type: 'longtask' });
  } catch {
    // Not supported outside Chromium; the other metrics still work.
  }

  let commits = 0;
  const mutations = new MutationObserver(() => commits++);
  mutations.observe(list, { childList: true, subtree: true, characterData: true });

  const delays: number[] = [];
  const probe = new MessageChannel();
  let posted = 0;
  probe.port1.onmessage = () => delays.push(performance.now() - posted);
  const probeTimer = setInterval(() => {
    posted = performance.now();
    probe.port2.postMessage(null);
  }, 50);

  return {
    stop(events: number): PerfReport {
      const durationMs = performance.now() - start;
      cancelAnimationFrame(raf);
      observer.disconnect();
      mutations.disconnect();
      clearInterval(probeTimer);
      probe.port1.close();
      return {
        events,
        durationMs: Math.round(durationMs),
        fps: round(frames.length / (durationMs / 1000)),
        p95FrameMs: round(percentile(frames, 95)),
        maxFrameMs: round(Math.max(0, ...frames)),
        slowFrames: frames.filter((f) => f > 50).length,
        longTasks: longTasks.length,
        longTaskTotalMs: Math.round(longTasks.reduce((a, b) => a + b, 0)),
        maxLongTaskMs: Math.round(Math.max(0, ...longTasks)),
        queueDelayP95Ms: round(percentile(delays, 95)),
        queueDelayMaxMs: round(Math.max(0, ...delays)),
        domCommits: commits,
        domNodes: document.getElementsByTagName('*').length,
      };
    },
  };
}
