import InlineEditor from './InlineEditor.jsx';
import { CURRENCIES, formatMoney } from '../utils/helpers.js';
import { validateBudget, validateTitle } from '../utils/validators.js';

const btn =
  'rounded-lg border border-slate-400 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-200 disabled:opacity-40 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-700';

/**
 * Trip title, budget rollup, undo/redo, sync status, theme and currency controls.
 * @param {{ trip: object, spent: number, scheduledCount: number, currency: string,
 *   onCurrencyChange: (c: string) => void, theme: string, onToggleTheme: () => void,
 *   canUndo: boolean, canRedo: boolean, onUndo: () => void, onRedo: () => void,
 *   sync: {online: boolean, pending: number, inflight: number}, hasConflict: boolean,
 *   onOpenConflict: () => void, onSyncNow: () => void, onUpdateTrip: (changes: object) => void }} props
 */
export default function Header({
  trip,
  spent,
  scheduledCount,
  currency,
  onCurrencyChange,
  theme,
  onToggleTheme,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  sync,
  hasConflict,
  onOpenConflict,
  onSyncNow,
  onUpdateTrip,
}) {
  const over = spent > trip.budget;
  const percent =
    trip.budget > 0 ? Math.min(100, Math.round((spent / trip.budget) * 100)) : over ? 100 : 0;

  let syncLabel = 'All changes synced';
  if (!sync.online) syncLabel = `Offline${sync.pending ? `, ${sync.pending} pending` : ''}`;
  else if (sync.inflight > 0) syncLabel = 'Syncing…';
  else if (sync.pending > 0) syncLabel = `${sync.pending} pending`;

  return (
    <header className="border-b border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">
          <InlineEditor
            value={trip.name}
            ariaLabel="Trip name"
            validate={(v) => validateTitle(v, 'Trip name')}
            onSave={(name) => onUpdateTrip({ name })}
          />
        </h1>
        <p
          aria-live="polite"
          className={`rounded-full px-3 py-0.5 text-sm font-medium ${
            sync.online
              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-50'
              : 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-50'
          }`}
        >
          {syncLabel}
        </p>
        {sync.pending > 0 && sync.online && (
          <button type="button" className={btn} onClick={onSyncNow}>
            Sync now
          </button>
        )}
        {hasConflict && (
          <button
            type="button"
            onClick={onOpenConflict}
            className="rounded-lg bg-amber-200 px-3 py-1.5 text-sm font-medium text-amber-950 hover:bg-amber-300"
          >
            Resolve sync conflict
          </button>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btn}
            onClick={onUndo}
            disabled={!canUndo}
            aria-keyshortcuts="Control+Z Meta+Z"
          >
            Undo
          </button>
          <button
            type="button"
            className={btn}
            onClick={onRedo}
            disabled={!canRedo}
            aria-keyshortcuts="Control+Y Meta+Y"
          >
            Redo
          </button>
          <label className="flex items-center gap-1 text-sm">
            <span>Currency</span>
            <select
              value={currency}
              onChange={(event) => onCurrencyChange(event.target.value)}
              className="rounded border border-slate-400 bg-white px-2 py-1 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100"
            >
              {Object.entries(CURRENCIES).map(([code, info]) => (
                <option key={code} value={code}>
                  {info.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={btn}
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
          >
            {theme === 'dark' ? 'Dark theme: on' : 'Dark theme: off'}
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span>
              Spent{' '}
              <strong className={over ? 'text-red-700 dark:text-red-300' : ''}>
                {formatMoney(spent, currency)}
              </strong>
            </span>
            <span>of budget</span>
            <InlineEditor
              type="number"
              value={trip.budget}
              display={<strong>{formatMoney(trip.budget, currency)}</strong>}
              ariaLabel="Trip budget in L.E."
              validate={validateBudget}
              onSave={(v) => onUpdateTrip({ budget: Number(v) })}
            />
            <span>
              {over
                ? `(${formatMoney(spent - trip.budget, currency)} over budget)`
                : `(${formatMoney(trip.budget - spent, currency)} left)`}
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Budget used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${percent}% of budget used`}
            className="mt-1 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div
              className={`h-full ${over ? 'bg-red-700' : 'bg-emerald-700'}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          {over && (
            <p className="mt-1 text-sm font-medium text-red-700 dark:text-red-300">
              <span aria-hidden="true">⚠ </span>Over budget
            </p>
          )}
        </div>
        <p className="text-sm">
          Scheduled activities: <strong>{scheduledCount}</strong>
        </p>
      </div>
    </header>
  );
}
