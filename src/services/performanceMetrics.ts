import { trackEvent, type AnalyticsProperties } from './analytics';

const PREFIX = 'matchboxd:';

export function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function markRuntime(label: string): void {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') {
    return;
  }

  try {
    performance.mark(`${PREFIX}${label}`);
  } catch {
    // Performance marks are advisory only.
  }
}

export function measureDuration(startedAt: number): number {
  return Math.max(0, Math.round(nowMs() - startedAt));
}

export function trackPerformanceMetric(
  metricName: string,
  properties: AnalyticsProperties = {},
): void {
  trackEvent('performance_metric', {
    metric_name: metricName,
    ...properties,
  });
}
