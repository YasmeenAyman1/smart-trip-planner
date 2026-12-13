// Pure reducer for the whole app. Every state mutation goes through `tripReducer`.
// It never calls Date.now() / random: timestamps and ids arrive inside the action,
// which keeps it deterministic (the provider runs it twice: once to diff, once in React).

const HISTORY_LIMIT = 100;

// Actions that create an undo step. Sync bookkeeping and server overrides do not.
const UNDOABLE = new Set([
  'TRIP_UPDATE',
  'DAY_ADD',
  'DAY_RENAME',
  'DAY_ARCHIVE',
  'DAY_RESTORE',
  'ACTIVITY_ADD',
  'ACTIVITY_UPDATE',
  'ACTIVITY_DELETE',
  'ACTIVITY_MOVE',
]);

export const emptyPresent = () => ({
  trip: { id: 'pending', name: '', budget: 0, version: 1, lastModifiedAt: 0 },
  days: [],
  activities: {},
});

export const initialState = {
  status: 'loading', // 'loading' | 'ready'
  past: [],
  present: emptyPresent(),
  future: [],
  queue: [], // pending offline mutations (persisted)
  conflict: null, // { op, serverEntity }
  inflight: 0, // number of requests currently awaiting MSW
};

/** Bumps version + lastModifiedAt on every change (needed for conflict detection). */
const touch = (entity, now, changes = {}) => ({
  ...entity,
  ...changes,
  version: entity.version + 1,
  lastModifiedAt: now,
});

const sameArray = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function mapDay(present, id, fn) {
  let changed = false;
  const days = present.days.map((d) => {
    if (d.id !== id) return d;
    changed = true;
    return fn(d);
  });
  return changed ? { ...present, days } : present;
}

/** Inserts `id` into `ids` before `beforeId` (or at the end). */
function placeInList(ids, id, beforeId) {
  const without = ids.filter((x) => x !== id);
  const index = beforeId ? without.indexOf(beforeId) : -1;
  if (index < 0) return [...without, id];
  return [...without.slice(0, index), id, ...without.slice(index)];
}

function moveActivity(present, { id, toDayId, beforeId, now }) {
  const activity = present.activities[id];
  const target = present.days.find((d) => d.id === toDayId);
  if (!activity || !target) return present;

  if (activity.dayId === toDayId) {
    const nextIds = placeInList(target.activityIds, id, beforeId);
    if (sameArray(nextIds, target.activityIds)) return present; // dropped in place
    return mapDay(present, toDayId, (d) => touch(d, now, { activityIds: nextIds }));
  }

  const days = present.days.map((d) => {
    if (d.id === activity.dayId)
      return touch(d, now, { activityIds: d.activityIds.filter((x) => x !== id) });
    if (d.id === toDayId)
      return touch(d, now, { activityIds: placeInList(d.activityIds, id, beforeId) });
    return d;
  });
  return {
    ...present,
    days,
    activities: { ...present.activities, [id]: touch(activity, now, { dayId: toDayId }) },
  };
}

/** Writes an entity coming from the server / conflict resolution without creating undo history. */
function setEntity(present, entityType, entity) {
  if (entityType === 'trip') return { ...present, trip: entity };
  if (entityType === 'day') {
    const exists = present.days.some((d) => d.id === entity.id);
    return {
      ...present,
      days: exists
        ? present.days.map((d) => (d.id === entity.id ? entity : d))
        : [...present.days, entity],
    };
  }
  const old = present.activities[entity.id];
  const days = present.days.map((d) => {
    if (d.id === entity.dayId) {
      return d.activityIds.includes(entity.id)
        ? d
        : { ...d, activityIds: [...d.activityIds, entity.id] };
    }
    if (old && d.id === old.dayId)
      return { ...d, activityIds: d.activityIds.filter((x) => x !== entity.id) };
    return d;
  });
  return { ...present, days, activities: { ...present.activities, [entity.id]: entity } };
}

function presentReducer(present, action) {
  const { now } = action;
  switch (action.type) {
    case 'TRIP_UPDATE': {
      const same = Object.keys(action.changes).every((k) => present.trip[k] === action.changes[k]);
      return same ? present : { ...present, trip: touch(present.trip, now, action.changes) };
    }
    case 'DAY_ADD':
      return {
        ...present,
        days: [
          ...present.days,
          {
            id: action.id,
            title: action.title,
            archived: false,
            backlog: false,
            version: 1,
            lastModifiedAt: now,
            activityIds: [],
          },
        ],
      };
    case 'DAY_RENAME':
      return mapDay(present, action.id, (d) =>
        d.title === action.title ? d : touch(d, now, { title: action.title }),
      );
    case 'DAY_ARCHIVE':
      return mapDay(present, action.id, (d) =>
        d.archived ? d : touch(d, now, { archived: true }),
      );
    case 'DAY_RESTORE':
      return mapDay(present, action.id, (d) =>
        d.archived ? touch(d, now, { archived: false }) : d,
      );
    case 'ACTIVITY_ADD': {
      const { activity } = action;
      if (!present.days.some((d) => d.id === activity.dayId)) return present;
      const created = { ...activity, version: 1, lastModifiedAt: now };
      const next = mapDay(present, activity.dayId, (d) =>
        touch(d, now, { activityIds: [...d.activityIds, activity.id] }),
      );
      return { ...next, activities: { ...next.activities, [activity.id]: created } };
    }
    case 'ACTIVITY_UPDATE': {
      const activity = present.activities[action.id];
      if (!activity) return present;
      const { dayId, ...fields } = action.changes;
      const moving = Boolean(dayId) && dayId !== activity.dayId;
      const fieldsChanged = Object.keys(fields).some(
        (k) => JSON.stringify(fields[k]) !== JSON.stringify(activity[k]),
      );
      if (!fieldsChanged && !moving) return present;
      let next = present;
      if (fieldsChanged) {
        const updated = moving ? { ...activity, ...fields } : touch(activity, now, fields);
        next = { ...next, activities: { ...next.activities, [action.id]: updated } };
      }
      if (moving) next = moveActivity(next, { id: action.id, toDayId: dayId, beforeId: null, now });
      return next;
    }
    case 'ACTIVITY_DELETE': {
      const activity = present.activities[action.id];
      if (!activity) return present;
      const rest = { ...present.activities };
      delete rest[action.id];
      const next = mapDay(present, activity.dayId, (d) =>
        touch(d, now, { activityIds: d.activityIds.filter((x) => x !== action.id) }),
      );
      return { ...next, activities: rest };
    }
    case 'ACTIVITY_MOVE':
      return moveActivity(present, {
        id: action.id,
        toDayId: action.toDayId,
        beforeId: action.beforeId ?? null,
        now,
      });
    case 'SET_ENTITY':
      return setEntity(present, action.entityType, action.entity);
    default:
      return present;
  }
}

/**
 * After undo/redo the restored entities get a fresh version + timestamp,
 * so versions only ever increase (important for conflict detection).
 */
function restamp(current, target, now) {
  const stamp = (cur, tgt) => {
    if (cur === tgt) return tgt;
    // Entity exists now: continue from its current version. Entity was deleted: continue from its old one.
    const base = cur ? cur.version : tgt.version;
    return { ...tgt, version: base + 1, lastModifiedAt: now };
  };
  const curDays = new Map(current.days.map((d) => [d.id, d]));
  const activities = {};
  for (const [id, a] of Object.entries(target.activities))
    activities[id] = stamp(current.activities[id], a);
  return {
    trip: stamp(current.trip, target.trip),
    days: target.days.map((d) => stamp(curDays.get(d.id), d)),
    activities,
  };
}

export function tripReducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return {
        ...state,
        status: 'ready',
        present: action.data.present,
        queue: action.data.queue ?? [],
        past: [],
        future: [],
      };
    case 'SEED':
      return { ...state, present: action.data, past: [], future: [], queue: [], conflict: null };
    case 'UNDO': {
      if (!state.past.length) return state;
      const target = state.past[state.past.length - 1];
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: restamp(state.present, target, action.now),
        future: [state.present, ...state.future],
      };
    }
    case 'REDO': {
      if (!state.future.length) return state;
      const [target, ...rest] = state.future;
      return {
        ...state,
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present: restamp(state.present, target, action.now),
        future: rest,
      };
    }
    case 'ROLLBACK': // optimistic update failed with HTTP 500: restore the pre-change snapshot
      return { ...state, ...action.snapshot };
    case 'QUEUE_ADD': {
      const { op } = action;
      const queue = state.queue.filter(
        (o) => !(o.entityType === op.entityType && o.entityId === op.entityId),
      );
      return { ...state, queue: [...queue, op] };
    }
    case 'QUEUE_REMOVE':
      return { ...state, queue: state.queue.filter((o) => o.opId !== action.opId) };
    case 'SET_CONFLICT':
      return { ...state, conflict: action.conflict };
    case 'CLEAR_CONFLICT':
      return { ...state, conflict: null };
    case 'INFLIGHT':
      return { ...state, inflight: Math.max(0, state.inflight + action.delta) };
    default: {
      const present = presentReducer(state.present, action);
      if (present === state.present) return state;
      if (!UNDOABLE.has(action.type)) return { ...state, present };
      return {
        ...state,
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present,
        future: [],
      };
    }
  }
}
