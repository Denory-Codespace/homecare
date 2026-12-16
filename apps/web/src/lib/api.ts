function resolveApiBaseUrl(): string {
  // Server-side calls inside Vercel Services use the injected API_URL binding
  if (typeof window === 'undefined') {
    if (process.env.API_URL) {
      return new URL('/api/v1', process.env.API_URL).toString().replace(/\/$/, '');
    }
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  }

  // Client-side browser calls
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  // In local two-terminal dev (web on :3000, api on :4000), route directly to :4000
  if (window.location.hostname === 'localhost' && window.location.port === '3000') {
    return 'http://localhost:4000/api/v1';
  }

  // On Vercel (or vercel dev), /api/* rewrites to the api service on the same origin
  return '/api/v1';
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  const baseUrl = resolveApiBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message || msg;
    } catch {
      // ignore parse errors
    }
    throw new ApiError(res.status, msg);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function formatKes(amount: number): string {
  return `KES ${Number(amount || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | Date): string {
  return new Date(iso).toLocaleString('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
