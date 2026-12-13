import Modal from './Modal.jsx';

/**
 * Confirms a destructive action. Focus starts on "Cancel" so Enter never deletes by accident.
 * @param {{ title: string, message: string, confirmLabel?: string, onConfirm: () => void, onCancel: () => void }} props
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}) {
  return (
    <Modal title={title} onClose={onCancel} widthClass="max-w-md">
      <p className="mb-6 text-slate-700 dark:text-slate-200">{message}</p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          data-autofocus
          onClick={onCancel}
          className="rounded-lg border border-slate-400 px-4 py-2 text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-lg bg-red-700 px-4 py-2 font-medium text-white hover:bg-red-800"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
