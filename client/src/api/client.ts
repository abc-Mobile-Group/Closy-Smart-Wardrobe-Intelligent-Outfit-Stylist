const DEFAULT_API_URL = 'https://18-140-163-157.sslip.io';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Opts = { timeoutMs?: number };

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  { timeoutMs = 15000 }: Opts = {},
): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'Chưa cấu hình EXPO_PUBLIC_API_URL');

  // Kiểm tra FormData an toàn cho cả Web và React Native
  const isFormData =
    Boolean(init.body) &&
    (init.body instanceof FormData ||
      typeof (init.body as any)?.getParts === 'function' ||
      Boolean((init.body as any)?._parts) ||
      Object.prototype.toString.call(init.body) === '[object FormData]');

  const headers: Record<string, string> = {
    ...((init.headers as Record<string, string>) ?? {}),
  };

  if (!isFormData && typeof init.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (isFormData) {
    delete headers['Content-Type'];
  }

  const fullUrl = API_URL + path;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(fullUrl, { ...init, headers, signal: ctrl.signal });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      console.warn(`[API ERROR] ${res.status} from ${path}:`, body);
      let detailMsg = `Lỗi server (${res.status})`;
      if (typeof body?.detail === 'string') {
        detailMsg = body.detail;
      } else if (Array.isArray(body?.detail)) {
        detailMsg = body.detail.map((d: any) => d.msg || JSON.stringify(d)).join('; ');
      }
      throw new ApiError(res.status, detailMsg);
    }
    return (await res.json()) as T;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    console.warn(`[API FAILED] ${init.method || 'GET'} ${fullUrl}:`, e?.name, e?.message);
    if (e?.name === 'AbortError') {
      throw new ApiError(0, 'Máy chủ phản hồi quá chậm. Hãy thử lại.');
    }
    throw new ApiError(0, 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  } finally {
    clearTimeout(timer);
  }
}