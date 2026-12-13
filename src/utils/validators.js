// Small, dependency-free validators. Each returns an error message or '' (valid).

export function validateTitle(value, label = 'Title') {
  const v = String(value ?? '').trim();
  if (!v) return `${label} is required.`;
  if (v.length > 80) return `${label} must be 80 characters or fewer.`;
  return '';
}

export function validateBudget(value) {
  const n = Number(value);
  if (String(value).trim() === '' || Number.isNaN(n)) return 'Enter a number.';
  if (n < 0) return 'Budget cannot be negative.';
  if (n > 1e9) return 'Budget is too large.';
  return '';
}

/** Returns an object of field -> message; empty object means valid. */
export function validateActivity(values) {
  const errors = {};
  const titleError = validateTitle(values.title);
  if (titleError) errors.title = titleError;

  const duration = Number(values.duration);
  if (String(values.duration).trim() === '' || !Number.isFinite(duration)) {
    errors.duration = 'Duration is required (minutes).';
  } else if (!Number.isInteger(duration) || duration < 0 || duration > 1440) {
    errors.duration = 'Use a whole number of minutes between 0 and 1440.';
  }

  const cost = Number(values.cost);
  if (String(values.cost).trim() === '' || !Number.isFinite(cost)) {
    errors.cost = 'Cost is required (L.E.).';
  } else if (cost < 0 || cost > 1e8) {
    errors.cost = 'Cost must be between 0 and 100,000,000.';
  }

  if (String(values.notes ?? '').length > 1000)
    errors.notes = 'Notes must be 1000 characters or fewer.';
  return errors;
}

/** Normalises a comma-separated tag string into unique, trimmed, capitalised tags. */
export function parseTagInput(text) {
  const seen = new Set();
  return String(text)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .filter((t) => (seen.has(t) ? false : seen.add(t)));
}
