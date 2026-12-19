export function getApiBaseUrl(): string | null {
  try {
    const raw = (import.meta as { env?: Record<string, unknown> }).env
      ?.VITE_API_BASE_URL;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim().replace(/\/+$/, '');
    }
  } catch {
    // Non-Vite test environment
  }
  return null;
}
