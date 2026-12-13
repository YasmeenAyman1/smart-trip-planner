// Offline persistence (localStorage). All functions are async so swapping in IndexedDB
// later would not change any caller.

const TRIP_KEY = 'smart-trip-planner:v1';
const PREFS_KEY = 'smart-trip-planner:prefs';

export async function loadTrip() {
  // A short artificial delay makes the hydration skeletons visible on fast devices.
  await new Promise((resolve) => setTimeout(resolve, 300));
  try {
    const raw = localStorage.getItem(TRIP_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.present?.trip || !Array.isArray(data.present.days) || !data.present.activities)
      return null;
    return { present: data.present, queue: Array.isArray(data.queue) ? data.queue : [] };
  } catch {
    return null;
  }
}

export async function saveTrip(data) {
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false; // quota exceeded / storage blocked: the app keeps working in memory
  }
}

export async function clearTrip() {
  try {
    localStorage.removeItem(TRIP_KEY);
  } catch {
    /* ignore */
  }
}

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}
