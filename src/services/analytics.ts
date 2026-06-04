import {
  APP_VERSION,
  POSTHOG_API_KEY,
  POSTHOG_HOST,
} from '../utils/env';

export type AnalyticsEventName =
  | 'landing_view'
  | 'pair_start'
  | 'pair_success'
  | 'pair_failure'
  | 'results_filter_changed'
  | 'justwatch_click'
  | 'restart_clicked'
  | 'performance_metric';

export type AnalyticsPropertyValue = string | number | boolean | null | undefined;
export type AnalyticsProperties = Record<string, AnalyticsPropertyValue>;

export interface AnalyticsPayload {
  api_key: string;
  event: AnalyticsEventName;
  distinct_id: string;
  properties: Record<string, string | number | boolean | null>;
}

const ANONYMOUS_ID_KEY = 'matchboxd:anonymous-id:v1';

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

export function getAnonymousId(): string {
  const s = storage();
  const existing = s?.getItem(ANONYMOUS_ID_KEY);
  if (existing) return existing;

  const nextId = randomId();
  s?.setItem(ANONYMOUS_ID_KEY, nextId);
  return nextId;
}

export function sanitizeAnalyticsProperties(
  properties: AnalyticsProperties = {},
): Record<string, string | number | boolean | null> {
  return Object.fromEntries(
    Object.entries(properties).filter(([, value]) => value !== undefined),
  ) as Record<string, string | number | boolean | null>;
}

export function normalizePostHogHost(host: string): string {
  return (host.trim() || 'https://us.i.posthog.com').replace(/\/+$/, '');
}

export function getPostHogCaptureUrl(host = POSTHOG_HOST): string {
  return `${normalizePostHogHost(host)}/capture/`;
}

export function createAnalyticsPayload(
  event: AnalyticsEventName,
  properties: AnalyticsProperties,
  distinctId: string,
  apiKey = POSTHOG_API_KEY,
): AnalyticsPayload {
  const baseProperties: AnalyticsProperties = {
    source: 'app',
    session_id: distinctId,
    app_version: APP_VERSION || undefined,
  };

  return {
    api_key: apiKey,
    event,
    distinct_id: distinctId,
    properties: sanitizeAnalyticsProperties({
      ...baseProperties,
      ...properties,
    }),
  };
}

export function trackEvent(
  event: AnalyticsEventName,
  properties: AnalyticsProperties = {},
): void {
  if (!POSTHOG_API_KEY) return;

  const distinctId = getAnonymousId();
  const payload = createAnalyticsPayload(event, properties, distinctId);
  const body = JSON.stringify(payload);
  const url = getPostHogCaptureUrl();

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.sendBeacon === 'function' &&
    typeof Blob !== 'undefined'
  ) {
    const sent = navigator.sendBeacon(
      url,
      new Blob([body], { type: 'application/json' }),
    );
    if (sent) return;
  }

  if (typeof fetch !== 'function') return;

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
