/**
 * Client-side API helper — always sends auth cookies and CSRF headers to the Next.js proxy,
 * which forwards requests to the production backend.
 */

const PRODUCTION_API_URL = 'https://api.techbes.co.in';

export function getPublicApiBaseUrl() {
  const envUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    '';

  const isLocalEnv = !envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1');

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isBrowserLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isBrowserLocal && isLocalEnv) {
      return PRODUCTION_API_URL;
    }
  } else if (process.env.NODE_ENV === 'production' && isLocalEnv) {
    return PRODUCTION_API_URL;
  }

  return envUrl || PRODUCTION_API_URL;
}

export const API_BASE_URL = getPublicApiBaseUrl();

function getClientToken() {
  if (typeof window === 'undefined') return '';
  try {
    const local = localStorage.getItem('auth-token') || localStorage.getItem('token');
    if (local) return local;
  } catch (_) {}
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|;\s*)(?:auth-token|token)=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return '';
}

export async function apiFetch(path, options = {}) {
  const { body, headers = {}, method = 'GET', timeoutMs = 8000, signal: externalSignal, ...rest } = options;

  const clientToken = getClientToken();
  const authHeader = clientToken ? { Authorization: `Bearer ${clientToken}` } : {};

  // Self-heal cookie if present in localStorage but missing from cookies
  if (clientToken && typeof document !== 'undefined' && !document.cookie.includes('auth-token=')) {
    const isHttps = window.location.protocol === 'https:';
    const secureFlag = isHttps ? '; Secure' : '';
    document.cookie = `auth-token=${encodeURIComponent(clientToken)}; path=/; max-age=604800; SameSite=Strict${secureFlag}`;
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRF-Protection': '1',
        ...authHeader,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body:
        body !== undefined
          ? typeof body === 'string'
            ? body
            : JSON.stringify(body)
          : undefined,
      ...rest,
    });
  } catch (netErr) {
    if (netErr.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const msg = isOffline
      ? 'Network offline. Please check your internet connection.'
      : (netErr.message === 'Failed to fetch'
          ? 'Unable to connect to the TechBes admin service. Please check your connection or sign in again.'
          : netErr.message || 'Network request failed');
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = { message: `Request failed (${res.status})` };
  }

  if (!res.ok) {
    const message =
      payload.message ||
      (res.status === 401
        ? 'Authentication required. Please log in again.'
        : res.status === 503
          ? 'Service temporarily unavailable. Please try again.'
          : `Request failed (${res.status})`);
    throw new Error(message);
  }

  return { res, payload, data: payload.data ?? payload };
}

/** Ping backend via the Next.js health proxy. */
export async function wakeBackend() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    await fetch('/api/health', {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
