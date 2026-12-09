export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('sw_csrf='));
  return match ? decodeURIComponent(match.slice('sw_csrf='.length)) : null;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { csrfToken?: string | null } = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const token = options.csrfToken ?? readCsrfCookie();
    if (token) {
      headers.set('X-CSRF-Token', token);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;

  if (!response.ok) {
    const errMsg =
      typeof payload?.message === 'string'
        ? payload.message
        : `HTTP ${response.status}`;
    const errCode =
      typeof payload?.code === 'string' ? payload.code : 'HTTP_ERROR';
    throw new ApiError(response.status, errCode, errMsg, payload?.details);
  }

  return payload as T;
}
