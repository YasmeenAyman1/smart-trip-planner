import { useCallback, useEffect, useMemo, useRef } from 'react';
import DayColumn from './DayColumn.jsx';
import { hasActiveFilters, makeMatcher, shallowEqualArrays } from '../utils/helpers.js';

/**
 * Horizontal board of day columns.
 * It builds one *stable* array of cards per column: when a column's cards did not change,
 * the previous array is reused, so memo(DayColumn) skips that column entirely.
 * @param {{ days: object[], activities: Record<string, object>, filters: {q: string, tags: string[]},
 *   currency: string, actions: object, onOpenActivity: Function, onAddActivity: Function,
 *   onEditActivity: Function, onDeleteActivity: Function, onArchiveDay: Function, announce: Function }} props
 */
export default function ItineraryBoard({
  days,
  activities,
  filters,
  currency,
  actions,
  onOpenActivity,
  onAddActivity,
  onEditActivity,
  onDeleteActivity,
  onArchiveDay,
  announce,
}) {
  const previous = useRef({});
  const filtersActive = hasActiveFilters(filters);

  const lists = useMemo(() => {
    const match = makeMatcher(filters);
    const next = {};
    for (const day of days) {
      const prev = previous.current[day.id];
      let all = day.activityIds.map((id) => activities[id]).filter(Boolean);
      let visible = filtersActive ? all.filter(match) : all;
      if (prev && shallowEqualArrays(prev.all, all)) all = prev.all;
      if (prev && shallowEqualArrays(prev.visible, visible)) visible = prev.visible;
      next[day.id] = { all, visible };
    }
    previous.current = next;
    return next;
  }, [days, activities, filters, filtersActive]);

  const dayOptions = useMemo(() => days.map((d) => ({ id: d.id, title: d.title })), [days]);

  // Latest data for stable callbacks (so memoised cards never get new function props).
  const latest = useRef({ days, activities });
  useEffect(() => {
    latest.current = { days, activities };
  }, [days, activities]);

  const { moveActivity, renameDay } = actions;
  const handleMove = useCallback(
    (id, toDayId, beforeId) => {
      const { days: d, activities: a } = latest.current;
      moveActivity(id, toDayId, beforeId);
      const title = a[id]?.title ?? 'Activity';
      const dayTitle = d.find((x) => x.id === toDayId)?.title ?? 'another day';
      announce(`Moved ${title} to ${dayTitle}.`);
    },
    [moveActivity, announce],
  );

  const totalMatches = useMemo(
    () => days.reduce((n, d) => n + lists[d.id].visible.length, 0),
    [days, lists],
  );

  if (days.length === 0) {
    return (
      <p className="mx-4 mt-6 rounded-xl border border-dashed border-slate-400 p-8 text-center text-slate-700 dark:text-slate-300">
        No day columns yet. Use “Add day” in the toolbar to start planning.
      </p>
    );
  }

  return (
    <div className="px-4 pb-8">
      {filtersActive && totalMatches === 0 && (
        <p
          role="status"
          className="mb-3 rounded-lg border border-dashed border-slate-400 p-4 text-center text-slate-700 dark:text-slate-300"
        >
          No activities match your search or tag filters. Clear the filters to see everything.
        </p>
      )}
      <div className="flex items-start gap-4 overflow-x-auto pb-4">
        {days.map((day) => (
          <DayColumn
            key={day.id}
            day={day}
            allCards={lists[day.id].all}
            cards={lists[day.id].visible}
            currency={currency}
            dayOptions={dayOptions}
            filtersActive={filtersActive}
            onOpenActivity={onOpenActivity}
            onAddActivity={onAddActivity}
            onEditActivity={onEditActivity}
            onDeleteActivity={onDeleteActivity}
            onMoveActivity={handleMove}
            onRenameDay={renameDay}
            onArchiveDay={onArchiveDay}
            announce={announce}
          />
        ))}
      </div>
    </div>
  );
}
