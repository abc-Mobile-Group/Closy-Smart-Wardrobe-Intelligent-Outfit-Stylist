import { Platform } from 'react-native';
import { API_URL } from '../api/client';

const APP_VERSION = '1.0.1';
const SEND_TIMEOUT_MS = 5000;

export type SentryDsnParts = {
  publicKey: string;
  host: string;
  projectId: string;
  protocol: 'http' | 'https';
  storeUrl: string;
};

const SESSION_ID = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

function getSentryDsn(): string {
  const raw =
    (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SENTRY_DSN) || '';
  return raw.trim();
}

/**
 * Phân tích Sentry DSN chuẩn: https://<publicKey>@<host>/<projectId>
 */
export function parseSentryDsn(dsn: string): SentryDsnParts | null {
  const trimmed = (dsn || '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(https?):\/\/([^@/\s]+)@([^/\s]+)\/(\d+)$/i);
  if (!match) return null;
  const protocol = match[1].toLowerCase() as 'http' | 'https';
  const publicKey = match[2];
  const host = match[3];
  const projectId = match[4];
  return {
    publicKey,
    host,
    projectId,
    protocol,
    storeUrl: `${protocol}://${host}/api/${projectId}/store/?sentry_version=7&sentry_key=${encodeURIComponent(publicKey)}&sentry_client=closy-mobile/${APP_VERSION}`,
  };
}

export function isSentryEnabled(): boolean {
  return parseSentryDsn(getSentryDsn()) !== null;
}

function makeEventId(): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 32; i++) {
    out += chars[Math.floor(Math.random() * 16)];
  }
  return out;
}

async function postJsonSilent(url: string, body: unknown): Promise<void> {
  if (typeof fetch !== 'function') return;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), SEND_TIMEOUT_MS) : null;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    });
  } catch {
    // Telemetry không bao giờ được làm gián đoạn trải nghiệm offline của người dùng
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sanitizeError(error: unknown): { name: string; message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      name: (error.name || 'Error').slice(0, 64),
      message: (error.message || 'Unknown error').slice(0, 300),
      ...(error.stack ? { stack: error.stack.slice(0, 800) } : {}),
    };
  }
  return {
    name: 'Error',
    message: String(error ?? 'Unknown error').slice(0, 300),
  };
}

function sanitizeMeta(
  meta?: Record<string, unknown>,
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta).slice(0, 12)) {
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) {
      out[k] = v;
    } else if (typeof v === 'string') {
      if (v.startsWith('data:image') || v.length > 200) continue;
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export class MonitoringService {
  /** Gửi sự kiện sử dụng ẩn danh lên endpoint telemetry của backend. */
  static trackEvent(
    event: string,
    meta?: Record<string, string | number | boolean>,
    durationMs?: number,
  ): Promise<void> {
    const payload: Record<string, unknown> = {
      event,
      session_id: SESSION_ID,
      platform: Platform.OS,
      app_version: APP_VERSION,
    };
    if (typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0) {
      payload.duration_ms = Math.round(durationMs);
    }
    const cleanMeta = sanitizeMeta(meta);
    if (cleanMeta) payload.meta = cleanMeta;

    return postJsonSilent(`${API_URL}/telemetry/events`, payload);
  }

  /** Ghi nhận lỗi / crash ẩn danh về backend telemetry và (nếu cấu hình) Sentry Store API. */
  static async captureError(
    error: unknown,
    context?: Record<string, unknown>,
  ): Promise<void> {
    const err = sanitizeError(error);
    const eventName = context?.isBoundary ? 'crash_boundary' : 'app_error';
    const cleanMeta = sanitizeMeta(context);

    const tasks: Promise<void>[] = [
      postJsonSilent(`${API_URL}/telemetry/events`, {
        event: eventName,
        session_id: SESSION_ID,
        platform: Platform.OS,
        app_version: APP_VERSION,
        error: err,
        ...(cleanMeta ? { meta: cleanMeta } : {}),
      }),
    ];

    const sentry = parseSentryDsn(getSentryDsn());
    if (sentry) {
      tasks.push(
        postJsonSilent(sentry.storeUrl, {
          event_id: makeEventId(),
          platform: 'javascript',
          level: eventName === 'crash_boundary' ? 'fatal' : 'error',
          release: `closy-mobile@${APP_VERSION}`,
          timestamp: Math.floor(Date.now() / 1000),
          exception: {
            values: [
              {
                type: err.name,
                value: err.message,
              },
            ],
          },
          tags: {
            app_platform: Platform.OS,
            source: eventName,
          },
          extra: {
            session_id: SESSION_ID,
            ...(cleanMeta ?? {}),
          },
        }),
      );
    }

    await Promise.all(tasks);
  }
}
