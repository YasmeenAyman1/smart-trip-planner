// fetch client wrappers. Requests are intercepted by Mock Service Worker (src/mocks).

export class NetworkError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * Sends one sync operation.
 * Resolves with { ok, status, data } for ANY HTTP response (200, 409, 500 ...)
 * and throws NetworkError when no response arrives at all (offline).
 */
export async function syncOp(op, { force = false } = {}) {
  let response;
  try {
    response = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...op, force }),
    });
  } catch (error) {
    throw new NetworkError(error.message);
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    /* empty body */
  }
  return { ok: response.ok, status: response.status, data };
}
