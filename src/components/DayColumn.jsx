import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ActivityCard from './ActivityCard.jsx';
import InlineEditor from './InlineEditor.jsx';
import { validateTitle } from '../utils/validators.js';
import {
  DND_TYPE,
  VIRTUALIZE_AFTER,
  formatDuration,
  formatMoney,
  isOverpacked,
  sumActivities,
} from '../utils/helpers.js';

const ITEM_HEIGHT = 124; // fixed row height makes windowing trivial
const VIEW_HEIGHT = 560;
const OVERSCAN = 4;

/**
 * One day column: header rollups, drop zone and (for > 30 cards) a windowed list.
 * `allCards` = every card in the column (used for totals), `cards` = after filters.
 */
function DayColumn({
  day,
  allCards,
  cards,
  currency,
  dayOptions,
  filtersActive,
  onOpenActivity,
  onAddActivity,
  onEditActivity,
  onDeleteActivity,
  onMoveActivity,
  onRenameDay,
  onArchiveDay,
  announce,
}) {
  const [dragOver, setDragOver] = useState(false);
  const [dropIndex, setDropIndex] = useState(null);
  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef(null);

  const totals = useMemo(() => sumActivities(allCards), [allCards]);
  const overpacked = !day.backlog && isOverpacked(totals.duration);
  const virtual = cards.length > VIRTUALIZE_AFTER;

  useEffect(() => {
    if (overpacked)
      announce(
        `Warning: ${day.title} is overpacked, ${formatDuration(totals.duration)} scheduled.`,
      );
  }, [overpacked, day.title, totals.duration, announce]);

  const handleShift = useCallback(
    (id, direction) => {
      const i = cards.findIndex((c) => c.id === id);
      if (i < 0) return;
      if (direction < 0 && i > 0) onMoveActivity(id, day.id, cards[i - 1].id);
      if (direction > 0 && i < cards.length - 1)
        onMoveActivity(id, day.id, cards[i + 2]?.id ?? null);
    },
    [cards, day.id, onMoveActivity],
  );

  /** Index in the *visible* list where a drop at the pointer would land. */
  const indexFromPointer = (event) => {
    if (virtual) {
      const list = listRef.current;
      const y = event.clientY - list.getBoundingClientRect().top + list.scrollTop;
      return Math.max(0, Math.min(cards.length, Math.round(y / ITEM_HEIGHT)));
    }
    const el = event.target instanceof Element ? event.target.closest('[data-card-index]') : null;
    if (!el) return cards.length;
    const rect = el.getBoundingClientRect();
    return Number(el.dataset.cardIndex) + (event.clientY > rect.top + rect.height / 2 ? 1 : 0);
  };

  const resetDrag = () => {
    setDragOver(false);
    setDropIndex(null);
  };

  const onDragOver = (event) => {
    if (!event.dataTransfer.types.includes(DND_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOver(true);
    setDropIndex(indexFromPointer(event));
  };

  const onDrop = (event) => {
    const id = event.dataTransfer.getData(DND_TYPE);
    if (!id) return;
    event.preventDefault();
    const beforeId = cards[indexFromPointer(event)]?.id ?? null;
    resetDrag();
    if (beforeId !== id) onMoveActivity(id, day.id, beforeId);
  };

  const renderCard = (activity, index) => (
    <ActivityCard
      activity={activity}
      currency={currency}
      dayOptions={dayOptions}
      isFirst={index === 0}
      isLast={index === cards.length - 1}
      onOpen={onOpenActivity}
      onEdit={onEditActivity}
      onDelete={onDeleteActivity}
      onMove={onMoveActivity}
      onShift={handleShift}
    />
  );

  const indicator = (top) => (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-0 left-0 z-10 h-1 rounded bg-indigo-600 dark:bg-indigo-300"
      style={{ top }}
    />
  );

  let list;
  if (virtual) {
    const start = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - OVERSCAN);
    const end = Math.min(
      cards.length,
      Math.ceil((scrollTop + VIEW_HEIGHT) / ITEM_HEIGHT) + OVERSCAN,
    );
    /* eslint-disable jsx-a11y/no-noninteractive-tabindex */
    list = (
      // The scroll container must be focusable so keyboard users can scroll it (axe: scrollable-region-focusable).
      <div
        ref={listRef}
        role="list"
        tabIndex={0}
        aria-label={`${day.title} activities, ${cards.length} items, scrollable list`}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        style={{ height: VIEW_HEIGHT }}
        className="overflow-y-auto"
      >
        <div style={{ height: cards.length * ITEM_HEIGHT, position: 'relative' }}>
          {dropIndex !== null && indicator(dropIndex * ITEM_HEIGHT - 2)}
          {cards.slice(start, end).map((activity, i) => (
            <div
              key={activity.id}
              role="listitem"
              aria-posinset={start + i + 1}
              aria-setsize={cards.length}
              style={{
                position: 'absolute',
                top: (start + i) * ITEM_HEIGHT,
                left: 0,
                right: 0,
                height: ITEM_HEIGHT,
              }}
            >
              {renderCard(activity, start + i)}
            </div>
          ))}
        </div>
      </div>
    );
    /* eslint-enable jsx-a11y/no-noninteractive-tabindex */
  } else {
    list = (
      <ul aria-label={`${day.title} activities`} className="flex flex-col gap-2">
        {cards.map((activity, index) => (
          <li key={activity.id} data-card-index={index} className="relative">
            {dropIndex === index && indicator(-6)}
            {renderCard(activity, index)}
            {dropIndex === cards.length &&
              index === cards.length - 1 &&
              indicator('calc(100% + 2px)')}
          </li>
        ))}
      </ul>
    );
  }

  return (
    // The column is a drop zone: dropping is a mouse-only enhancement, keyboard users move cards
    // with the per-card buttons and select.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section
      aria-label={`Day column: ${day.title}`}
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) resetDrag();
      }}
      onDrop={onDrop}
      className={`flex w-80 shrink-0 flex-col rounded-xl border p-3 ${
        dragOver
          ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-600 dark:bg-indigo-950'
          : 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60'
      }`}
    >
      <header className="mb-3">
        <InlineEditor
          value={day.title}
          ariaLabel="Day name"
          validate={(v) => validateTitle(v, 'Day name')}
          onSave={(title) => onRenameDay(day.id, title)}
          className="text-lg font-semibold"
        />
        <dl className="mt-1 flex flex-wrap gap-x-4 text-sm text-slate-700 dark:text-slate-300">
          <div className="flex gap-1">
            <dt>Time:</dt>
            <dd className="font-medium">{formatDuration(totals.duration)}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Cost:</dt>
            <dd className="font-medium">{formatMoney(totals.cost, currency)}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Items:</dt>
            <dd className="font-medium">
              {filtersActive ? `${cards.length} of ${allCards.length}` : allCards.length}
            </dd>
          </div>
        </dl>
        {overpacked && (
          <p className="mt-2 inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-50">
            <span aria-hidden="true">⚠</span> Overpacked Day
            <span className="sr-only">: more than 12 hours scheduled</span>
          </p>
        )}
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => onAddActivity(day.id)}
            className="rounded-lg bg-indigo-700 px-3 py-1 text-sm text-white hover:bg-indigo-800"
          >
            + Add activity
          </button>
          <button
            type="button"
            onClick={() => onArchiveDay(day)}
            aria-label={`Archive ${day.title}`}
            className="rounded-lg border border-slate-400 px-3 py-1 text-sm text-slate-800 hover:bg-slate-200 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Archive
          </button>
        </div>
      </header>

      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-400 p-4 text-center text-sm text-slate-700 dark:text-slate-300">
          {allCards.length === 0
            ? 'No activities yet. Add one, or drag a card here.'
            : 'No activities match the current filters.'}
        </p>
      ) : (
        list
      )}
    </section>
  );
}

export default memo(DayColumn);
