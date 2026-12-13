import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { initialState, tripReducer } from './tripReducer.js';
import { loadTrip, saveTrip } from '../services/storage.js';
import { NetworkError, syncOp } from '../services/api.js';
import { createInitialData, diffPresent, generateSeedData, uuidv4 } from '../utils/helpers.js';

// Two contexts: `state` changes often, `actions` never changes identity.
// Components that only need to dispatch (cards, columns) therefore never re-render
// because of unrelated state changes.
const TripStateContext = createContext(null);
const TripActionsContext = createContext(null);

/**
 * Owns the reducer, persistence, optimistic updates (via MSW), conflict handling
 * and background sync.
 * @param {{ children: import('react').ReactNode, notify: (message: string, type?: string) => void }} props
 */
export function TripProvider({ children, notify }) {
  const [state, dispatch] = useReducer(tripReducer, initialState);

  // Latest state for async callbacks, without making the callbacks depend on it.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);
  const flushing = useRef(false);

  // 1. Hydrate from storage once (works fully offline).
  useEffect(() => {
    let cancelled = false;
    loadTrip().then((saved) => {
      if (cancelled) return;
      dispatch({ type: 'HYDRATE', data: saved ?? { present: createInitialData(), queue: [] } });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Persist after every change (debounced; the timer is cleaned up on each change).
  useEffect(() => {
    if (state.status !== 'ready') return undefined;
    const timer = setTimeout(() => saveTrip({ present: state.present, queue: state.queue }), 200);
    return () => clearTimeout(timer);
  }, [state.status, state.present, state.queue]);

  const queueOps = useCallback((ops) => {
    ops.forEach((op) => dispatch({ type: 'QUEUE_ADD', op }));
  }, []);

  /** Sends ops one by one. HTTP 500 -> rollback, 409 -> conflict modal, no network -> queue. */
  const pushOps = useCallback(
    async (ops, snapshot) => {
      dispatch({ type: 'INFLIGHT', delta: 1 });
      let index = 0;
      try {
        for (; index < ops.length; index += 1) {
          const op = ops[index];
          const res = await syncOp(op);
          if (res.status === 409) {
            dispatch({ type: 'SET_CONFLICT', conflict: { op, serverEntity: res.data.server } });
            notifyRef.current('Sync conflict: choose which version to keep.', 'warning');
            return;
          }
          if (!res.ok) {
            // Optimistic update failed: restore the snapshot taken before the change
            // (this also restores the rolled-up day and trip totals, which are derived).
            dispatch({ type: 'ROLLBACK', snapshot });
            notifyRef.current(
              `Server error (HTTP ${res.status}). Your change was reverted.`,
              'error',
            );
            return;
          }
        }
      } catch (error) {
        if (!(error instanceof NetworkError)) throw error;
        queueOps(ops.slice(index));
        notifyRef.current('Network unavailable. Change saved locally and queued for sync.', 'info');
      } finally {
        dispatch({ type: 'INFLIGHT', delta: -1 });
      }
    },
    [queueOps],
  );

  /** Apply an action optimistically, then confirm it with the (mock) server. */
  const commit = useCallback(
    (action) => {
      const prev = stateRef.current;
      if (prev.status !== 'ready') return;
      const stamped = { ...action, now: Date.now() };
      const next = tripReducer(prev, stamped);
      if (next === prev) return;
      stateRef.current = next;
      dispatch(stamped); // UI (and rollups) update immediately, before any network call

      const ops = diffPresent(prev.present, next.present);
      if (!ops.length) return;
      if (!navigator.onLine) {
        queueOps(ops);
        notifyRef.current('You are offline. Change saved locally and queued for sync.', 'info');
        return;
      }
      pushOps(ops, { present: prev.present, past: prev.past, future: prev.future });
    },
    [pushOps, queueOps],
  );

  /** Flush queued offline mutations. Triggered by the `online` event and a 30 s timer. */
  const flush = useCallback(async ({ silent = false } = {}) => {
    const { queue, conflict } = stateRef.current;
    if (flushing.current || !navigator.onLine || !queue.length || conflict) return;
    flushing.current = true;
    dispatch({ type: 'INFLIGHT', delta: 1 });
    let synced = 0;
    try {
      for (const op of queue) {
        const res = await syncOp(op);
        if (res.ok) {
          dispatch({ type: 'QUEUE_REMOVE', opId: op.opId });
          synced += 1;
        } else if (res.status === 409) {
          dispatch({ type: 'SET_CONFLICT', conflict: { op, serverEntity: res.data.server } });
          notifyRef.current('Sync conflict: choose which version to keep.', 'warning');
          break;
        } else {
          if (!silent) notifyRef.current(`Sync failed (HTTP ${res.status}). Will retry.`, 'error');
          break;
        }
      }
      if (synced && stateRef.current.queue.length === 0)
        notifyRef.current('All offline changes are synced.', 'success');
    } catch (error) {
      if (!(error instanceof NetworkError)) throw error;
      if (!silent) notifyRef.current('Still unable to reach the server.', 'error');
    } finally {
      flushing.current = false;
      dispatch({ type: 'INFLIGHT', delta: -1 });
    }
  }, []);

  const resolveConflict = useCallback(
    async (choice) => {
      const conflict = stateRef.current.conflict;
      if (!conflict) return;
      const { op, serverEntity } = conflict;
      dispatch({ type: 'CLEAR_CONFLICT' });
      dispatch({ type: 'QUEUE_REMOVE', opId: op.opId });
      if (choice === 'server') {
        dispatch({ type: 'SET_ENTITY', entityType: op.entityType, entity: serverEntity });
        notifyRef.current('Server version applied.', 'success');
        return;
      }
      // Keep my version: bump above the server's version and force-write it.
      const entity = {
        ...op.entity,
        version: serverEntity.version + 1,
        lastModifiedAt: Date.now(),
      };
      dispatch({ type: 'SET_ENTITY', entityType: op.entityType, entity });
      try {
        const res = await syncOp(
          { ...op, entity, baseVersion: serverEntity.version },
          { force: true },
        );
        if (res.ok) notifyRef.current('Your version was saved.', 'success');
        else {
          queueOps([{ ...op, entity, baseVersion: serverEntity.version }]);
          notifyRef.current(
            `Server error (HTTP ${res.status}). Your version is queued and will retry.`,
            'error',
          );
        }
      } catch (error) {
        if (!(error instanceof NetworkError)) throw error;
        queueOps([{ ...op, entity, baseVersion: serverEntity.version }]);
        notifyRef.current('Offline. Your version is queued.', 'info');
      }
    },
    [queueOps],
  );

  const actions = useMemo(
    () => ({
      updateTrip: (changes) => commit({ type: 'TRIP_UPDATE', changes }),
      addDay: (title) => commit({ type: 'DAY_ADD', id: uuidv4(), title }),
      renameDay: (id, title) => commit({ type: 'DAY_RENAME', id, title }),
      archiveDay: (id) => commit({ type: 'DAY_ARCHIVE', id }),
      restoreDay: (id) => commit({ type: 'DAY_RESTORE', id }),
      addActivity: (fields) =>
        commit({ type: 'ACTIVITY_ADD', activity: { ...fields, id: uuidv4() } }),
      updateActivity: (id, changes) => commit({ type: 'ACTIVITY_UPDATE', id, changes }),
      deleteActivity: (id) => commit({ type: 'ACTIVITY_DELETE', id }),
      moveActivity: (id, toDayId, beforeId = null) =>
        commit({ type: 'ACTIVITY_MOVE', id, toDayId, beforeId }),
      undo: () => commit({ type: 'UNDO' }),
      redo: () => commit({ type: 'REDO' }),
      flush,
      resolveConflict,
      seedData: () => dispatch({ type: 'SEED', data: generateSeedData() }),
      resetData: () => dispatch({ type: 'SEED', data: createInitialData() }),
    }),
    [commit, flush, resolveConflict],
  );

  return (
    <TripStateContext.Provider value={state}>
      <TripActionsContext.Provider value={actions}>{children}</TripActionsContext.Provider>
    </TripStateContext.Provider>
  );
}

export function useTripState() {
  const value = useContext(TripStateContext);
  if (!value) throw new Error('useTripState must be used inside <TripProvider>');
  return value;
}

export function useTripActions() {
  const value = useContext(TripActionsContext);
  if (!value) throw new Error('useTripActions must be used inside <TripProvider>');
  return value;
}
