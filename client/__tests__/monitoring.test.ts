import { describe, it, expect, afterEach, jest } from '@jest/globals';
import { isSentryEnabled, MonitoringService, parseSentryDsn } from '../src/services/MonitoringService';

describe('MonitoringService', () => {
  const originalFetch = globalThis.fetch;
  const originalDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalDsn === undefined) {
      delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    } else {
      process.env.EXPO_PUBLIC_SENTRY_DSN = originalDsn;
    }
    jest.restoreAllMocks();
  });

  it('parses valid Sentry DSN and rejects invalid ones', () => {
    const parsed = parseSentryDsn('https://abc123@o12345.ingest.sentry.io/67890');
    expect(parsed).not.toBeNull();
    expect(parsed?.publicKey).toBe('abc123');
    expect(parsed?.host).toBe('o12345.ingest.sentry.io');
    expect(parsed?.projectId).toBe('67890');
    expect(parsed?.storeUrl).toContain('/api/67890/store/');
    expect(parsed?.storeUrl).toContain('sentry_key=abc123');

    expect(parseSentryDsn('')).toBeNull();
    expect(parseSentryDsn('https://invalid-dsn')).toBeNull();
    expect(parseSentryDsn('ftp://key@host/123')).toBeNull();
  });

  it('sends sanitized telemetry event and ignores base64 strings', async () => {
    const mockFetch = jest.fn(async () => ({ ok: true }));
    globalThis.fetch = mockFetch as any;

    await MonitoringService.trackEvent(
      'image_process_success',
      { category: 'Áo', img: 'data:image/png;base64,AAAA' },
      3120.4,
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const call = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(call[0])).toContain('/telemetry/events');
    const body = JSON.parse(String(call[1].body));
    expect(body.event).toBe('image_process_success');
    expect(body.duration_ms).toBe(3120);
    expect(body.meta).toEqual({ category: 'Áo' });
  });

  it('dispatches captureError to both backend telemetry and Sentry Store when DSN is set', async () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key99@o1.ingest.sentry.io/42';
    expect(isSentryEnabled()).toBe(true);
    const mockFetch = jest.fn(async () => ({ ok: true }));
    globalThis.fetch = mockFetch as any;

    await MonitoringService.captureError(new Error('Test crash'), { isBoundary: true });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const urls = (mockFetch.mock.calls as unknown as [string, RequestInit][]).map((c) => String(c[0]));
    expect(urls.some((u) => u.includes('/telemetry/events'))).toBe(true);
    expect(urls.some((u) => u.includes('https://o1.ingest.sentry.io/api/42/store/'))).toBe(true);
  });

  it('fails silently when offline', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('Network down');
    }) as any;
    await expect(MonitoringService.trackEvent('app_open')).resolves.toBeUndefined();
    await expect(MonitoringService.captureError(new Error('Oops'))).resolves.toBeUndefined();
  });
});
