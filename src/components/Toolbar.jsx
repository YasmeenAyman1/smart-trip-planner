import { useState } from 'react';
import { MOCK_MODES, mockControls, setMockLatency, setMockMode } from '../mocks/controls.js';
import { hasActiveFilters } from '../utils/helpers.js';

const btn =
  'rounded-lg border border-slate-400 px-3 py-1.5 text-sm text-slate-800 hover:bg-slate-200 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-700';
const field =
  'rounded border border-slate-400 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100';

/**
 * Search, tag filters, add buttons and developer tools (MSW switches + seed data).
 * @param {{ filters: {q: string, tags: string[]}, onFiltersChange: Function, allTags: string[],
 *   matchCount: number, totalCount: number, onAddDay: () => void, onAddActivity: () => void,
 *   archivedDays: object[], onRestoreDay: (id: string) => void, onSeed: () => void, onReset: () => void }} props
 */
export default function Toolbar({
  filters,
  onFiltersChange,
  allTags,
  matchCount,
  totalCount,
  onAddDay,
  onAddActivity,
  archivedDays,
  onRestoreDay,
  onSeed,
  onReset,
}) {
  const [mode, setMode] = useState(mockControls.mode);
  const [latency, setLatency] = useState(mockControls.latency);
  const active = hasActiveFilters(filters);

  const toggleTag = (tag) => {
    const tags = filters.tags.includes(tag)
      ? filters.tags.filter((t) => t !== tag)
      : [...filters.tags, tag];
    onFiltersChange({ ...filters, tags });
  };

  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium">Search</span>
          <input
            type="search"
            value={filters.q}
            onChange={(event) => onFiltersChange({ ...filters, q: event.target.value })}
            placeholder="Title, notes or tag"
            className={`${field} w-56`}
          />
        </label>
        <button
          type="button"
          className="rounded-lg bg-indigo-700 px-3 py-1.5 text-sm text-white hover:bg-indigo-800"
          onClick={onAddActivity}
          aria-keyshortcuts="Control+N Meta+N Alt+N"
        >
          + Add activity <span className="text-xs opacity-90">(Ctrl/Cmd+N)</span>
        </button>
        <button type="button" className={btn} onClick={onAddDay}>
          Add day
        </button>
        {archivedDays.length > 0 && (
          <select
            aria-label="Restore an archived day"
            value=""
            onChange={(event) => event.target.value && onRestoreDay(event.target.value)}
            className={field}
          >
            <option value="">Restore archived day…</option>
            {archivedDays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        )}
        <p className="ml-auto text-sm text-slate-700 dark:text-slate-300">
          {active ? `${matchCount} of ${totalCount} activities match` : `${totalCount} activities`}
        </p>
      </div>

      <fieldset className="mt-3">
        <legend className="mb-1 text-sm font-medium">Filter by category</legend>
        <div className="flex flex-wrap gap-2">
          {allTags.map((tag) => {
            const on = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTag(tag)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  on
                    ? 'border-indigo-700 bg-indigo-700 text-white'
                    : 'border-slate-400 bg-white text-slate-800 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {tag}
              </button>
            );
          })}
          {active && (
            <button
              type="button"
              className="px-2 text-sm text-indigo-800 underline dark:text-indigo-300"
              onClick={() => onFiltersChange({ q: '', tags: [] })}
            >
              Clear filters
            </button>
          )}
        </div>
      </fieldset>

      <details className="mt-3 rounded-lg border border-slate-300 p-2 dark:border-slate-600">
        <summary className="cursor-pointer text-sm font-medium">
          Developer tools (mock server &amp; seed data)
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span>Mock server</span>
            <select
              value={mode}
              onChange={(event) => {
                setMode(event.target.value);
                setMockMode(event.target.value);
              }}
              className={field}
            >
              {MOCK_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span>Latency</span>
            <select
              value={latency}
              onChange={(event) => {
                const ms = Number(event.target.value);
                setLatency(ms);
                setMockLatency(ms);
              }}
              className={field}
            >
              {[0, 300, 700, 1500, 3000].map((ms) => (
                <option key={ms} value={ms}>
                  {ms} ms
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={btn} onClick={onSeed}>
            Seed 500+ activities
          </button>
          <button type="button" className={btn} onClick={onReset}>
            Reset to sample trip
          </button>
        </div>
      </details>
    </div>
  );
}
