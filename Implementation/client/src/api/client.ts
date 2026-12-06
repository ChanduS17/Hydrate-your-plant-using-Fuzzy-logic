const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const API_BASE = rawBase ? rawBase.replace(/\/+$/, '') : '/api';

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('plant_care_token');

  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Ensure POST/PUT/PATCH with Content-Type application/json has a valid JSON body to prevent Flask 400 errors
  let body = options.body;
  if (['POST', 'PUT', 'PATCH'].includes(method) && body === undefined) {
    body = JSON.stringify({});
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    body,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      console.warn('[API] 401 Unauthorized encountered. Cleaning stale credentials.');
      localStorage.removeItem('plant_care_token');
    }
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}
