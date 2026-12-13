import { http, HttpResponse, delay } from 'msw';
import { mockControls } from './controls.js';

/** In-memory "server database", keyed by entityType:id. */
const serverStore = new Map();

/** Pretends someone else edited the entity on another device. */
function makeServerVersion(entity, entityType) {
  const server = { ...entity, version: entity.version + 1, lastModifiedAt: Date.now() - 60_000 };
  if (entityType === 'activity') {
    server.title = `${entity.title} (server edit)`;
    server.cost = Number(entity.cost) + 50;
    server.duration = Number(entity.duration) + 30;
  } else if (entityType === 'day') {
    server.title = `${entity.title} (server edit)`;
  } else {
    server.name = `${entity.name} (server edit)`;
    server.budget = Number(entity.budget) + 1000;
  }
  return server;
}

export const handlers = [
  http.post('/api/sync', async ({ request }) => {
    const body = await request.json();
    await delay(mockControls.latency); // simulated network latency

    if (mockControls.mode === 'offline') return HttpResponse.error();
    if (mockControls.mode === '500') {
      return HttpResponse.json({ error: 'Internal Server Error (simulated)' }, { status: 500 });
    }
    if (mockControls.mode === '409' && body.op === 'upsert' && !body.force) {
      return HttpResponse.json(
        {
          error: 'Version conflict (simulated)',
          server: makeServerVersion(body.entity, body.entityType),
        },
        { status: 409 },
      );
    }

    const key = `${body.entityType}:${body.entityId}`;
    if (body.op === 'delete') serverStore.delete(key);
    else serverStore.set(key, body.entity);
    return HttpResponse.json({ ok: true, syncedAt: Date.now() });
  }),
];
