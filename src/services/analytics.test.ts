import { describe, expect, it, vi } from 'vitest';
import {
  createAnalyticsPayload,
  getPostHogCaptureUrl,
  sanitizeAnalyticsProperties,
  trackEvent,
} from './analytics';

describe('analytics payloads', () => {
  it('normalizes PostHog capture URLs', () => {
    expect(getPostHogCaptureUrl('https://eu.i.posthog.com/')).toBe(
      'https://eu.i.posthog.com/capture/',
    );
  });

  it('drops undefined properties but keeps valid falsy values', () => {
    expect(sanitizeAnalyticsProperties({
      route: 'pair-results',
      position: 0,
      enabled: false,
      country: null,
      omitted: undefined,
    })).toEqual({
      route: 'pair-results',
      position: 0,
      enabled: false,
      country: null,
    });
  });

  it('creates anonymous PostHog payloads with common properties', () => {
    const payload = createAnalyticsPayload(
      'justwatch_click',
      {
        route: 'pair-results',
        country: 'tr',
        item_source: 'both',
        has_year: true,
        position: 3,
      },
      'anon-123',
      'ph-test-key',
    );

    expect(payload).toEqual({
      api_key: 'ph-test-key',
      event: 'justwatch_click',
      distinct_id: 'anon-123',
      properties: {
        source: 'app',
        session_id: 'anon-123',
        route: 'pair-results',
        country: 'tr',
        item_source: 'both',
        has_year: true,
        position: 3,
      },
    });
  });

  it('does not send anything when PostHog is not configured', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    trackEvent('landing_view', { route: 'landing' });

    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
