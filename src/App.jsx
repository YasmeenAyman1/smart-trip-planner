import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { TripProvider, useTripActions, useTripState } from './context/TripProvider.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Header from './components/Header.jsx';
import ItineraryBoard from './components/ItineraryBoard.jsx';
import Toast from './components/Toast.jsx';
import Toolbar from './components/Toolbar.jsx';
import { loadPrefs, savePrefs } from './services/storage.js';
import {
  buildSearch,
  collectTags,
  hasActiveFilters,
  makeMatcher,
  parseFilters,
  uuidv4,
} from './utils/helpers.js';

// Code splitting: these two modals are only downloaded when first opened.
const ActivityDetailModal = lazy(() => import('./components/ActivityDetailModal.jsx'));
const ConflictModal = lazy(() => import('./components/ConflictModal.jsx'));

function ModalFallback({ label }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60">
      <p
        role="status"
        className="rounded-lg bg-white px-6 py-4 text-slate-900 shadow-lg dark:bg-slate-800 dark:text-slate-100"
      >
        {label}
      </p>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-busy="true" className="p-4">
      <span className="sr-only">Loading your trip…</span>
      <div className="mb-6 h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-80 shrink-0 space-y-3 rounded-xl bg-slate-200 p-3 dark:bg-slate-800"
          >
            <div className="h-6 w-2/3 animate-pulse rounded bg-slate-300 dark:bg-slate-700" />
            {[0, 1, 2].map((j) => (
              <div
                key={j}
                className="h-[116px] animate-pulse rounded-lg bg-slate-300 dark:bg-slate-700"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Everything that needs the trip store lives here, inside <TripProvider>. */
function Workspace({
  theme,
  onToggleTheme,
  currency,
  onCurrencyChange,
  announcement,
  announce,
  notify,
}) {
  const state = useTripState();
  const actions = useTripActions();
  const { present, status, queue, conflict, inflight, past, future } = state;

  // ---- local transient UI state (useState) ----
  const [filters, setFilters] = useState(() => parseFilters(window.location.search));
  const [online, setOnline] = useState(() => navigator.onLine);
  const [modal, setModal] = useState(null); // { mode, activityId?, dayId? }
  const [confirm, setConfirm] = useState(null); // { kind, id? }
  const [conflictOpen, setConflictOpen] = useState(true);

  // Typing stays responsive: the board filters with a deferred copy of the query.
  const deferredQ = useDeferredValue(filters.q);
  const boardFilters = useMemo(
    () => ({ q: deferredQ, tags: filters.tags }),
    [deferredQ, filters.tags],
  );

  // ---- URL <-> filters (bidirectional, never touches stored trip state) ----
  useEffect(() => {
    const url = `${window.location.pathname}${buildSearch(filters)}${window.location.hash}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, '', url);
    }
  }, [filters]);

  useEffect(() => {
    const onPopState = () => setFilters(parseFilters(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // ---- background sync: reconnect listener + 30 s timer ----
  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      actions.flush();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    const timer = setInterval(() => actions.flush({ silent: true }), 30_000);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(timer);
    };
  }, [actions]);

  useEffect(() => {
    if (status === 'ready') actions.flush({ silent: true }); // pending changes from a previous session
  }, [status, actions]);

  useEffect(() => {
    if (conflict) setConflictOpen(true);
  }, [conflict]);

  // ---- derived data (useMemo) ----
  const activeDays = useMemo(() => present.days.filter((d) => !d.archived), [present.days]);
  const archivedDays = useMemo(() => present.days.filter((d) => d.archived), [present.days]);
  const allTags = useMemo(() => collectTags(present.activities), [present.activities]);

  const totals = useMemo(() => {
    let spent = 0;
    let scheduled = 0;
    let total = 0;
    let matches = 0;
    const match = makeMatcher(boardFilters);
    for (const day of activeDays) {
      for (const id of day.activityIds) {
        const a = present.activities[id];
        if (!a) continue;
        spent += Number(a.cost) || 0;
        total += 1;
        if (!day.backlog) scheduled += 1;
        if (match(a)) matches += 1;
      }
    }
    return { spent, scheduled, total, matches };
  }, [activeDays, present.activities, boardFilters]);

  const overBudget = totals.spent > present.trip.budget;

  // ---- screen-reader announcements (aria-live) ----
  useEffect(() => {
    if (status !== 'ready') return;
    announce(
      overBudget ? 'Warning: trip spending is over budget.' : 'Trip spending is within budget.',
    );
  }, [overBudget, status, announce]);

  useEffect(() => {
    if (hasActiveFilters(boardFilters))
      announce(`${totals.matches} activities match the current filters.`);
  }, [boardFilters, totals.matches, announce]);

  // ---- dialogs ----
  const openCreate = useCallback(
    (dayId) => {
      if (activeDays.length === 0) {
        notify('Add a day column before adding activities.', 'warning');
        return;
      }
      const fallback = (activeDays.find((d) => !d.backlog) ?? activeDays[0]).id;
      setModal({ mode: 'create', dayId: dayId ?? fallback });
    },
    [activeDays, notify],
  );

  const openActivity = useCallback((id) => setModal({ mode: 'view', activityId: id }), []);
  const editActivity = useCallback((id) => setModal({ mode: 'edit', activityId: id }), []);
  const requestDeleteActivity = useCallback((id) => setConfirm({ kind: 'activity', id }), []);
  const requestArchiveDay = useCallback((day) => setConfirm({ kind: 'day', id: day.id }), []);
  const closeModal = useCallback(() => setModal(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);

  useEffect(() => {
    if (modal?.activityId && !present.activities[modal.activityId]) setModal(null); // deleted or undone
  }, [modal, present.activities]);

  // ---- global shortcuts: Ctrl/Cmd+Z, Ctrl/Cmd+Y, Ctrl/Cmd+N (ignored while typing) ----
  useEffect(() => {
    const onKeyDown = (event) => {
      const mod = event.ctrlKey || event.metaKey;
      const altN = event.altKey && !mod && event.code === 'KeyN'; // fallback: browsers reserve Ctrl+N
      if (!mod && !altN) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      )
        return;
      if (modal || confirm) return;
      const key = event.key.toLowerCase();
      if (mod && !event.altKey && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        actions.undo();
      } else if (mod && !event.altKey && (key === 'y' || (key === 'z' && event.shiftKey))) {
        event.preventDefault();
        actions.redo();
      } else if (altN || (mod && !event.altKey && key === 'n')) {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [actions, modal, confirm, openCreate]);

  const addDay = () =>
    actions.addDay(`Day ${activeDays.filter((d) => !d.backlog).length + 1}: New day`);

  if (status === 'loading') return <LoadingSkeleton />;

  const modalActivity = modal?.activityId ? present.activities[modal.activityId] : null;
  const dayOptions = activeDays.map((d) => ({ id: d.id, title: d.title }));

  let confirmProps = null;
  if (confirm?.kind === 'activity') {
    const a = present.activities[confirm.id];
    confirmProps = {
      title: 'Delete activity?',
      message: `“${a?.title ?? 'This activity'}” will be removed. You can undo this with Ctrl/Cmd+Z.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        actions.deleteActivity(confirm.id);
        setConfirm(null);
        setModal(null);
      },
    };
  } else if (confirm?.kind === 'day') {
    const d = present.days.find((x) => x.id === confirm.id);
    confirmProps = {
      title: 'Archive day column?',
      message: `“${d?.title ?? 'This day'}” and its ${d?.activityIds.length ?? 0} activities will be hidden and excluded from totals. You can restore it from the toolbar.`,
      confirmLabel: 'Archive',
      onConfirm: () => {
        actions.archiveDay(confirm.id);
        setConfirm(null);
      },
    };
  } else if (confirm?.kind === 'seed') {
    confirmProps = {
      title: 'Replace trip with 500+ seeded activities?',
      message:
        'This replaces the current trip and clears undo history. Use it to test virtualization and performance.',
      confirmLabel: 'Seed data',
      onConfirm: () => {
        actions.seedData();
        setConfirm(null);
      },
    };
  } else if (confirm?.kind === 'reset') {
    confirmProps = {
      title: 'Reset to the sample trip?',
      message: 'All current days and activities will be replaced by the small sample trip.',
      confirmLabel: 'Reset',
      onConfirm: () => {
        actions.resetData();
        setConfirm(null);
      },
    };
  }

  return (
    <div className="min-h-screen">
      <a
        href="#board"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-2 focus:text-slate-900"
      >
        Skip to itinerary board
      </a>
      <Header
        trip={present.trip}
        spent={totals.spent}
        scheduledCount={totals.scheduled}
        currency={currency}
        onCurrencyChange={onCurrencyChange}
        theme={theme}
        onToggleTheme={onToggleTheme}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={actions.undo}
        onRedo={actions.redo}
        sync={{ online, pending: queue.length, inflight }}
        hasConflict={Boolean(conflict) && !conflictOpen}
        onOpenConflict={() => setConflictOpen(true)}
        onSyncNow={() => actions.flush()}
        onUpdateTrip={actions.updateTrip}
      />
      <main id="board" tabIndex={-1}>
        <h2 className="sr-only">Itinerary</h2>
        <Toolbar
          filters={filters}
          onFiltersChange={setFilters}
          allTags={allTags}
          matchCount={totals.matches}
          totalCount={totals.total}
          onAddDay={addDay}
          onAddActivity={() => openCreate()}
          archivedDays={archivedDays}
          onRestoreDay={actions.restoreDay}
          onSeed={() => setConfirm({ kind: 'seed' })}
          onReset={() => setConfirm({ kind: 'reset' })}
        />
        <ItineraryBoard
          days={activeDays}
          activities={present.activities}
          filters={boardFilters}
          currency={currency}
          actions={actions}
          onOpenActivity={openActivity}
          onAddActivity={openCreate}
          onEditActivity={editActivity}
          onDeleteActivity={requestDeleteActivity}
          onArchiveDay={requestArchiveDay}
          announce={announce}
        />
        <div aria-live="polite" role="status" className="sr-only">
          {announcement}
        </div>
      </main>

      {modal && (modal.mode === 'create' || modalActivity) && (
        <Suspense fallback={<ModalFallback label="Loading activity editor…" />}>
          <ActivityDetailModal
            key={`${modal.mode}-${modal.activityId ?? 'new'}`}
            activity={modalActivity}
            mode={modal.mode}
            defaultDayId={modal.dayId}
            days={dayOptions}
            currency={currency}
            onClose={closeModal}
            onDelete={(activity) => requestDeleteActivity(activity.id)}
            onSave={(values) => {
              if (modal.mode === 'create') actions.addActivity(values);
              else actions.updateActivity(modal.activityId, values);
              setModal(null);
            }}
          />
        </Suspense>
      )}

      {conflict && conflictOpen && (
        <Suspense fallback={<ModalFallback label="Loading conflict details…" />}>
          <ConflictModal
            conflict={conflict}
            days={present.days}
            onClose={() => setConflictOpen(false)}
            onResolve={actions.resolveConflict}
          />
        </Suspense>
      )}

      {confirmProps && <ConfirmDialog {...confirmProps} onCancel={closeConfirm} />}
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState(
    () =>
      loadPrefs().theme ??
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  const [currency, setCurrency] = useState(() => loadPrefs().currency ?? 'LE');
  const [toasts, setToasts] = useState([]);
  const [announcement, setAnnouncement] = useState('');

  // Apply the theme class to <html> and remember both preferences.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    return () => document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    savePrefs({ theme, currency });
  }, [theme, currency]);

  const notify = useCallback((message, type = 'info') => {
    setToasts((list) => [...list.slice(-3), { id: uuidv4(), message, type }]);
  }, []);
  const dismissToast = useCallback(
    (id) => setToasts((list) => list.filter((t) => t.id !== id)),
    [],
  );
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  return (
    <>
      <TripProvider notify={notify}>
        <ErrorBoundary>
          <Workspace
            theme={theme}
            onToggleTheme={toggleTheme}
            currency={currency}
            onCurrencyChange={setCurrency}
            announcement={announcement}
            announce={setAnnouncement}
            notify={notify}
          />
        </ErrorBoundary>
      </TripProvider>
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
