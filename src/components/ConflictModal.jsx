import Modal from './Modal.jsx';
import { formatDateTime } from '../utils/helpers.js';

const FIELDS = {
  activity: [
    ['title', 'Title'],
    ['notes', 'Notes'],
    ['duration', 'Duration (minutes)'],
    ['cost', 'Cost (L.E.)'],
    ['tags', 'Tags'],
    ['dayId', 'Day assignment'],
  ],
  day: [
    ['title', 'Day name'],
    ['archived', 'Archived'],
  ],
  trip: [
    ['name', 'Trip name'],
    ['budget', 'Budget (L.E.)'],
  ],
};

/**
 * Compares the local draft with the server version and lets the user pick one.
 * Lazy-loaded from App via React.lazy.
 * @param {{ conflict: {op: object, serverEntity: object}, days: object[],
 *   onResolve: (choice: 'mine'|'server') => void, onClose: () => void }} props
 */
export default function ConflictModal({ conflict, days, onResolve, onClose }) {
  const { op, serverEntity } = conflict;
  const local = op.entity;
  const fields = FIELDS[op.entityType];

  const show = (key, entity) => {
    const value = entity[key];
    if (key === 'dayId') return days.find((d) => d.id === value)?.title ?? String(value);
    if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return value === '' || value === null || value === undefined ? '—' : String(value);
  };

  return (
    <Modal title="Sync conflict" onClose={onClose} widthClass="max-w-2xl">
      <p className="mb-3 text-slate-700 dark:text-slate-200">
        This {op.entityType} was changed on the server (version {serverEntity.version}) while you
        edited it (your version {local.version}). Fields that differ are highlighted.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Comparison of your version and the server version</caption>
          <thead>
            <tr className="border-b border-slate-400">
              <th scope="col" className="p-2">
                Field
              </th>
              <th scope="col" className="p-2">
                My version
              </th>
              <th scope="col" className="p-2">
                Server version
              </th>
            </tr>
          </thead>
          <tbody>
            {fields.map(([key, label]) => {
              const differs = JSON.stringify(local[key]) !== JSON.stringify(serverEntity[key]);
              return (
                <tr
                  key={key}
                  className={
                    differs
                      ? 'bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-50'
                      : ''
                  }
                >
                  <th scope="row" className="p-2 font-medium">
                    {label}
                    {differs && <span className="ml-1 text-xs font-semibold">(differs)</span>}
                  </th>
                  <td className="p-2">{show(key, local)}</td>
                  <td className="p-2">{show(key, serverEntity)}</td>
                </tr>
              );
            })}
            <tr>
              <th scope="row" className="p-2 font-medium">
                Last modified
              </th>
              <td className="p-2">{formatDateTime(local.lastModifiedAt)}</td>
              <td className="p-2">{formatDateTime(serverEntity.lastModifiedAt)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-400 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          Decide later
        </button>
        <button
          type="button"
          data-autofocus
          onClick={() => onResolve('server')}
          className="rounded-lg border border-indigo-700 px-4 py-2 text-indigo-900 hover:bg-indigo-50 dark:text-indigo-200 dark:hover:bg-indigo-950"
        >
          Use Server Version
        </button>
        <button
          type="button"
          onClick={() => onResolve('mine')}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-white hover:bg-indigo-800"
        >
          Keep My Version
        </button>
      </div>
    </Modal>
  );
}
