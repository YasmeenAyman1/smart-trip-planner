import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { DEFAULT_TAGS, formatDateTime, formatDuration, formatMoney } from '../utils/helpers.js';
import { parseTagInput, validateActivity } from '../utils/validators.js';

const inputClass =
  'mt-1 w-full rounded border border-slate-400 bg-white px-2 py-1.5 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100';

function initialValues(activity, defaultDayId) {
  if (!activity) {
    return {
      title: '',
      notes: '',
      duration: '60',
      cost: '0',
      dayId: defaultDayId,
      tags: [],
      extra: '',
    };
  }
  return {
    title: activity.title,
    notes: activity.notes,
    duration: String(activity.duration),
    cost: String(activity.cost),
    dayId: activity.dayId,
    tags: activity.tags,
    extra: '',
  };
}

/**
 * View, create or edit an activity. Lazy-loaded from App via React.lazy.
 * @param {{ activity: object|null, mode: 'view'|'edit'|'create', defaultDayId: string,
 *   days: Array<{id: string, title: string}>, currency: string, onSave: (values: object) => void,
 *   onDelete: (activity: object) => void, onClose: () => void }} props
 */
export default function ActivityDetailModal({
  activity,
  mode,
  defaultDayId,
  days,
  currency,
  onSave,
  onDelete,
  onClose,
}) {
  const [editing, setEditing] = useState(mode !== 'view');
  const [values, setValues] = useState(() => initialValues(activity, defaultDayId));
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);

  useEffect(() => {
    if (Object.keys(errors).length)
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.value }));
  const toggleTag = (tag) =>
    setValues((v) => ({
      ...v,
      tags: v.tags.includes(tag) ? v.tags.filter((t) => t !== tag) : [...v.tags, tag],
    }));

  const submit = (event) => {
    event.preventDefault();
    const found = validateActivity(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    const tags = [...new Set([...values.tags, ...parseTagInput(values.extra)])];
    onSave({
      title: values.title.trim(),
      notes: values.notes.trim(),
      duration: Number(values.duration),
      cost: Number(values.cost),
      dayId: values.dayId,
      tags,
    });
  };

  const dayTitle = (id) => days.find((d) => d.id === id)?.title ?? 'Unknown day';

  if (!editing && activity) {
    return (
      <Modal title={activity.title} onClose={onClose}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="font-medium">Day</dt>
          <dd>{dayTitle(activity.dayId)}</dd>
          <dt className="font-medium">Duration</dt>
          <dd>{formatDuration(activity.duration)}</dd>
          <dt className="font-medium">Estimated cost</dt>
          <dd>{formatMoney(activity.cost, currency)}</dd>
          <dt className="font-medium">Tags</dt>
          <dd>{activity.tags.length ? activity.tags.join(', ') : 'None'}</dd>
          <dt className="font-medium">Notes</dt>
          <dd className="whitespace-pre-wrap">{activity.notes || 'No notes.'}</dd>
          <dt className="font-medium">Version</dt>
          <dd className="text-sm text-slate-700 dark:text-slate-300">
            v{activity.version}, last modified {formatDateTime(activity.lastModifiedAt)}
          </dd>
        </dl>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onDelete(activity)}
            className="rounded-lg border border-red-700 px-4 py-2 text-red-800 hover:bg-red-50 dark:text-red-200 dark:hover:bg-red-950"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-white hover:bg-indigo-800"
          >
            Edit
          </button>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="rounded-lg border border-slate-400 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </Modal>
    );
  }

  const tagChoices = [...DEFAULT_TAGS, ...values.tags.filter((t) => !DEFAULT_TAGS.includes(t))];
  const errorFor = (key) =>
    errors[key] ? { 'aria-invalid': true, 'aria-describedby': `err-${key}` } : {};
  const errorText = (key) =>
    errors[key] && (
      <span
        id={`err-${key}`}
        role="alert"
        className="mt-1 block text-sm text-red-700 dark:text-red-300"
      >
        {errors[key]}
      </span>
    );

  return (
    <Modal title={activity ? 'Edit activity' : 'New activity'} onClose={onClose}>
      <form ref={formRef} onSubmit={submit} noValidate className="space-y-3">
        <label className="block">
          <span className="font-medium">Title</span>
          <input
            data-autofocus
            type="text"
            value={values.title}
            onChange={set('title')}
            className={inputClass}
            {...errorFor('title')}
          />
          {errorText('title')}
        </label>
        <label className="block">
          <span className="font-medium">Notes</span>
          <textarea
            rows={3}
            value={values.notes}
            onChange={set('notes')}
            className={inputClass}
            {...errorFor('notes')}
          />
          {errorText('notes')}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="font-medium">Duration (minutes)</span>
            <input
              type="number"
              min="0"
              max="1440"
              value={values.duration}
              onChange={set('duration')}
              className={inputClass}
              {...errorFor('duration')}
            />
            {errorText('duration')}
          </label>
          <label className="block">
            <span className="font-medium">Estimated cost (L.E.)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={values.cost}
              onChange={set('cost')}
              className={inputClass}
              {...errorFor('cost')}
            />
            {errorText('cost')}
          </label>
        </div>
        <label className="block">
          <span className="font-medium">Day</span>
          <select value={values.dayId} onChange={set('dayId')} className={inputClass}>
            {days.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="font-medium">Category tags</legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {tagChoices.map((tag) => (
              <label key={tag} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={values.tags.includes(tag)}
                  onChange={() => toggleTag(tag)}
                />
                <span>{tag}</span>
              </label>
            ))}
          </div>
          <label className="mt-2 block">
            <span className="text-sm">Other tags (comma separated)</span>
            <input
              type="text"
              value={values.extra}
              onChange={set('extra')}
              className={inputClass}
            />
          </label>
        </fieldset>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={activity && mode === 'view' ? () => setEditing(false) : onClose}
            className="rounded-lg border border-slate-400 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-700 px-4 py-2 text-white hover:bg-indigo-800"
          >
            {activity ? 'Save changes' : 'Add activity'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
