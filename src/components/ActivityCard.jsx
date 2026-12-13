import { memo, useState } from 'react';
import { DND_TYPE, formatDuration, formatMoney } from '../utils/helpers.js';

const iconBtn =
  'rounded border border-slate-400 px-2 py-0.5 text-sm text-slate-800 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-700';

/**
 * One draggable activity. Wrapped in React.memo: it only re-renders when its own
 * activity object, the currency, or the (memoised) callbacks / day options change.
 * @param {{ activity: object, currency: string, dayOptions: Array<{id: string, title: string}>,
 *   isFirst: boolean, isLast: boolean, onOpen: (id: string) => void, onEdit: (id: string) => void,
 *   onDelete: (id: string) => void, onMove: (id: string, dayId: string, beforeId: string|null) => void,
 *   onShift: (id: string, direction: -1|1) => void }} props
 */
function ActivityCard({
  activity,
  currency,
  dayOptions,
  isFirst,
  isLast,
  onOpen,
  onEdit,
  onDelete,
  onMove,
  onShift,
}) {
  const [dragging, setDragging] = useState(false);
  const { id, title, duration, cost, tags } = activity;

  return (
    // Drag events only add mouse drag & drop; the same moves are available to keyboard users
    // through the Edit/Move buttons and the "Move to day" select below.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <article
      draggable
      aria-label={`Activity: ${title}`}
      onDragStart={(event) => {
        event.dataTransfer.setData(DND_TYPE, id);
        event.dataTransfer.setData('text/plain', title);
        event.dataTransfer.effectAllowed = 'move';
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={`flex h-[116px] cursor-grab flex-col justify-between rounded-lg border border-slate-300 bg-white p-2 shadow-sm active:cursor-grabbing dark:border-slate-600 dark:bg-slate-800 ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      <div>
        <button
          type="button"
          onClick={() => onOpen(id)}
          className="block w-full truncate text-left font-medium text-indigo-800 hover:underline dark:text-indigo-300"
        >
          {title}
        </button>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-700 dark:text-slate-300">
          <span>{formatDuration(duration)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatMoney(cost, currency)}</span>
        </p>
        <ul className="mt-1 flex flex-wrap gap-1" aria-label="Tags">
          {tags.slice(0, 3).map((tag) => (
            <li
              key={tag}
              className="rounded bg-slate-200 px-1.5 text-xs text-slate-800 dark:bg-slate-700 dark:text-slate-100"
            >
              {tag}
            </li>
          ))}
          {tags.length > 3 && (
            <li className="text-xs text-slate-700 dark:text-slate-300">+{tags.length - 3}</li>
          )}
        </ul>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={iconBtn}
          onClick={() => onEdit(id)}
          aria-label={`Edit ${title}`}
        >
          Edit
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={() => onDelete(id)}
          aria-label={`Delete ${title}`}
        >
          Delete
        </button>
        <button
          type="button"
          className={iconBtn}
          disabled={isFirst}
          onClick={() => onShift(id, -1)}
          aria-label={`Move ${title} up`}
        >
          <span aria-hidden="true">↑</span>
        </button>
        <button
          type="button"
          className={iconBtn}
          disabled={isLast}
          onClick={() => onShift(id, 1)}
          aria-label={`Move ${title} down`}
        >
          <span aria-hidden="true">↓</span>
        </button>
        <select
          aria-label={`Move ${title} to another day`}
          value={activity.dayId}
          onChange={(event) => onMove(id, event.target.value, null)}
          className="ml-auto max-w-24 rounded border border-slate-400 bg-white px-1 py-0.5 text-sm text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100"
        >
          {dayOptions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

export default memo(ActivityCard);
