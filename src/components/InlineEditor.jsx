import { useEffect, useId, useRef, useState } from 'react';

/**
 * Click-to-edit text. Enter saves, Escape cancels, blur saves when valid.
 * `value` is the raw editable string; `display` is what is shown while not editing.
 * @param {{ value: string|number, display?: import('react').ReactNode, onSave: (v: string) => void,
 *   ariaLabel: string, type?: string, validate?: (v: string) => string, className?: string }} props
 */
export default function InlineEditor({
  value,
  display,
  onSave,
  ariaLabel,
  type = 'text',
  validate,
  className = '',
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const buttonRef = useRef(null);
  const finished = useRef(false);
  const returnFocus = useRef(false);
  const errorId = useId();

  useEffect(() => {
    if (editing) inputRef.current?.select();
    else if (returnFocus.current) {
      buttonRef.current?.focus();
      returnFocus.current = false;
    }
  }, [editing]);

  const start = () => {
    finished.current = false;
    setDraft(String(value));
    setError('');
    setEditing(true);
  };

  const commit = () => {
    const message = validate ? validate(draft) : '';
    if (message) {
      setError(message);
      return false;
    }
    finished.current = true;
    if (draft.trim() !== String(value).trim()) onSave(draft.trim());
    setEditing(false);
    return true;
  };

  const cancel = () => {
    finished.current = true;
    setEditing(false);
  };

  if (!editing) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={start}
        aria-label={`${ariaLabel}: ${value}. Activate to edit.`}
        className={`rounded px-1 text-left hover:bg-slate-200 dark:hover:bg-slate-700 ${className}`}
      >
        {display ?? value}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col">
      <input
        ref={inputRef}
        type={type}
        value={draft}
        min={type === 'number' ? 0 : undefined}
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            returnFocus.current = true;
            if (!commit()) returnFocus.current = false;
          } else if (event.key === 'Escape') {
            event.stopPropagation();
            returnFocus.current = true;
            cancel();
          }
        }}
        onBlur={() => {
          if (finished.current) return;
          if (!commit()) cancel();
        }}
        className={`w-full min-w-32 rounded border border-indigo-600 bg-white px-1 text-slate-900 dark:bg-slate-900 dark:text-slate-100 ${className}`}
      />
      {error && (
        <span id={errorId} role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </span>
  );
}
