export class ApiError extends Error {
  constructor(public readonly code: 'HTTP_ERROR' | 'INVALID_RESPONSE' | 'NETWORK_ERROR', public readonly status?: number, public readonly serverCode?: string, public readonly fields: string[] = []) {
    super(code);
  }
}

export type Decoder<T> = (data: unknown) => T;

// Every endpoint supplies a decoder: a generic cast alone cannot validate JSON.
export async function apiRequest<T>(path: `/${string}`, decode: Decoder<T>, options: RequestInit = {}, timeoutMs = 5000): Promise<T> {
  try {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    if (options.body && !headers.has('Content-Type') && typeof options.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(`/api${path}`, { credentials: 'include', ...options, headers, signal });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      const detail = body && typeof body === 'object' && 'error' in body ? body.error : null;
      const serverCode = detail && typeof detail === 'object' && 'code' in detail && typeof detail.code === 'string' ? detail.code : undefined;
      const fields = detail && typeof detail === 'object' && 'fields' in detail && Array.isArray(detail.fields) ? detail.fields.filter((field): field is string => typeof field === 'string') : [];
      throw new ApiError('HTTP_ERROR', response.status, serverCode, fields);
    }
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE');
    }
    return decode(data);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('NETWORK_ERROR');
  }
}
