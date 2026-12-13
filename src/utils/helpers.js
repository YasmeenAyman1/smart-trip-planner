// Pure helpers: ids, formatting, rollups, filters, diffing and seed data.

export const DEFAULT_TAGS = ['Transit', 'Food', 'Sightseeing', 'Hotel', 'Shopping', 'Activity'];
export const OVERPACKED_MINUTES = 720; // 12 hours
export const VIRTUALIZE_AFTER = 30;

// Static demo exchange rates relative to the base currency (L.E.).
export const CURRENCIES = {
  LE: { label: 'L.E.', rate: 1 },
  USD: { label: 'USD', rate: 0.02 },
  EUR: { label: 'EUR', rate: 0.018 },
};

/** RFC 4122 version 4 UUID without any external library. */
export function uuidv4() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0'));
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h
    .slice(8, 10)
    .join('')}-${h.slice(10).join('')}`;
}

const numberFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Amounts are stored in L.E.; convert and format for the active display currency. */
export function formatMoney(amountLE, currency = 'LE') {
  const info = CURRENCIES[currency] ?? CURRENCIES.LE;
  const value = numberFormat.format((Number(amountLE) || 0) * info.rate);
  if (currency === 'USD') return `$${value}`;
  if (currency === 'EUR') return `€${value}`;
  return `${value} L.E.`;
}

export function formatDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatDateTime(ms) {
  return new Date(ms).toLocaleString();
}

/** Budget / time rollup for a list of activities. */
export function sumActivities(list) {
  let duration = 0;
  let cost = 0;
  for (const a of list) {
    duration += Number(a.duration) || 0;
    cost += Number(a.cost) || 0;
  }
  return { duration, cost, count: list.length };
}

export function isOverpacked(minutes) {
  return minutes > OVERPACKED_MINUTES;
}

// ---------- filters (URL <-> state) ----------

export function parseFilters(search) {
  const params = new URLSearchParams(search);
  const tags = params
    .getAll('tag')
    .flatMap((t) => t.split(','))
    .map((t) => t.trim())
    .filter(Boolean);
  return { q: params.get('q') ?? '', tags: [...new Set(tags)] };
}

export function buildSearch(filters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  filters.tags.forEach((t) => params.append('tag', t));
  const s = params.toString();
  return s ? `?${s}` : '';
}

export function hasActiveFilters(filters) {
  return filters.q.trim() !== '' || filters.tags.length > 0;
}

/** Builds a predicate: text matches title/notes/tags AND (any selected tag). */
export function makeMatcher(filters) {
  const needle = filters.q.trim().toLowerCase();
  const wanted = new Set(filters.tags);
  return (a) => {
    const textOk =
      !needle ||
      a.title.toLowerCase().includes(needle) ||
      a.notes.toLowerCase().includes(needle) ||
      a.tags.some((t) => t.toLowerCase().includes(needle));
    const tagOk = wanted.size === 0 || a.tags.some((t) => wanted.has(t));
    return textOk && tagOk;
  };
}

export function collectTags(activities) {
  const used = new Set();
  Object.values(activities).forEach((a) => a.tags.forEach((t) => used.add(t)));
  const extra = [...used].filter((t) => !DEFAULT_TAGS.includes(t)).sort();
  return [...DEFAULT_TAGS, ...extra];
}

export function shallowEqualArrays(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

// ---------- sync diffing ----------

function makeOp(entityType, prevEntity, nextEntity) {
  const entity = nextEntity ?? null;
  return {
    opId: uuidv4(),
    entityType,
    entityId: (nextEntity ?? prevEntity).id,
    op: nextEntity ? 'upsert' : 'delete',
    entity,
    baseVersion: prevEntity ? prevEntity.version : 0,
    queuedAt: Date.now(),
  };
}

/** Compares two `present` snapshots and returns one sync operation per changed entity. */
export function diffPresent(prev, next) {
  const ops = [];
  if (prev.trip !== next.trip) ops.push(makeOp('trip', prev.trip, next.trip));

  const prevDays = new Map(prev.days.map((d) => [d.id, d]));
  const nextDays = new Map(next.days.map((d) => [d.id, d]));
  for (const [id, d] of nextDays)
    if (prevDays.get(id) !== d) ops.push(makeOp('day', prevDays.get(id), d));
  for (const [id, d] of prevDays) if (!nextDays.has(id)) ops.push(makeOp('day', d, null));

  for (const id of Object.keys(next.activities)) {
    if (prev.activities[id] !== next.activities[id])
      ops.push(makeOp('activity', prev.activities[id], next.activities[id]));
  }
  for (const id of Object.keys(prev.activities)) {
    if (!next.activities[id]) ops.push(makeOp('activity', prev.activities[id], null));
  }
  return ops;
}

// ---------- initial + seed data ----------

function makeDay(title, now, backlog = false) {
  return {
    id: uuidv4(),
    title,
    archived: false,
    backlog,
    version: 1,
    lastModifiedAt: now,
    activityIds: [],
  };
}

function makeActivity(dayId, fields, now) {
  return {
    id: uuidv4(),
    dayId,
    title: fields.title,
    notes: fields.notes ?? '',
    duration: fields.duration,
    cost: fields.cost,
    tags: fields.tags,
    version: 1,
    lastModifiedAt: now,
  };
}

function fill(days, activities, day, items, now) {
  items.forEach((fields) => {
    const a = makeActivity(day.id, fields, now);
    activities[a.id] = a;
    day.activityIds.push(a.id);
  });
}

export function createInitialData() {
  const now = Date.now();
  const trip = {
    id: uuidv4(),
    name: 'Egypt Adventure',
    budget: 25000,
    version: 1,
    lastModifiedAt: now,
  };
  const ideas = makeDay('Unscheduled Ideas', now, true);
  const day1 = makeDay('Day 1: Arrival', now);
  const day2 = makeDay('Day 2: Cairo Highlights', now);
  const activities = {};
  fill(
    null,
    activities,
    ideas,
    [
      {
        title: 'Sunset felucca ride',
        duration: 90,
        cost: 350,
        tags: ['Activity'],
        notes: 'Ask for a fixed price first.',
      },
      { title: 'Fayoum day trip', duration: 480, cost: 1800, tags: ['Sightseeing', 'Transit'] },
    ],
    now,
  );
  fill(
    null,
    activities,
    day1,
    [
      { title: 'Airport transfer', duration: 60, cost: 450, tags: ['Transit'] },
      {
        title: 'Hotel check-in',
        duration: 30,
        cost: 0,
        tags: ['Hotel'],
        notes: 'Zamalek, 2 nights.',
      },
      { title: 'Dinner at Abou El Sid', duration: 90, cost: 900, tags: ['Food'] },
    ],
    now,
  );
  fill(
    null,
    activities,
    day2,
    [
      {
        title: 'Giza Pyramids & Sphinx',
        duration: 240,
        cost: 1500,
        tags: ['Sightseeing'],
        notes: 'Go early to avoid heat.',
      },
      { title: 'Koshary lunch', duration: 45, cost: 120, tags: ['Food'] },
      {
        title: 'Khan el-Khalili walk',
        duration: 120,
        cost: 600,
        tags: ['Shopping', 'Sightseeing'],
      },
    ],
    now,
  );
  return { trip, days: [ideas, day1, day2], activities };
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLACES = [
  'Khan el-Khalili',
  'Giza Pyramids',
  'Grand Egyptian Museum',
  'Citadel of Saladin',
  'Al-Azhar Park',
  'Karnak Temple',
  'Luxor Temple',
  'Valley of the Kings',
  'Philae Temple',
  'Abu Simbel',
  'Bibliotheca Alexandrina',
  'Qaitbay Citadel',
  'Montaza Gardens',
  'Siwa Oasis',
  'Ras Mohammed',
  'Blue Hole Dahab',
  'Saint Catherine Monastery',
  'Hurghada Marina',
  'Nile Corniche',
  'Zamalek',
  'Coptic Cairo',
  'Saqqara',
  'Dahshur',
  'Lake Qarun',
  'White Desert',
  'Marsa Alam Reef',
  'Tanta Old Market',
  'Port Said Lighthouse',
  'Ain Sokhna Beach',
  'Wadi El Rayan',
];
const TEMPLATES = {
  Transit: [
    ['Taxi to', 30, 120],
    ['Train to', 150, 400],
    ['Metro ride to', 25, 15],
    ['Airport transfer to', 60, 450],
  ],
  Food: [
    ['Dinner at', 90, 700],
    ['Breakfast near', 45, 180],
    ['Street food at', 40, 90],
    ['Coffee stop at', 30, 70],
  ],
  Sightseeing: [
    ['Visit', 120, 250],
    ['Guided tour of', 180, 600],
    ['Sunset at', 60, 0],
    ['Photo walk around', 75, 0],
  ],
  Hotel: [
    ['Check in near', 30, 0],
    ['Rest at hotel near', 90, 0],
  ],
  Shopping: [
    ['Browse souvenirs at', 60, 400],
    ['Spice market at', 45, 250],
  ],
  Activity: [
    ['Felucca ride at', 90, 350],
    ['Camel ride at', 60, 500],
    ['Snorkeling at', 120, 800],
  ],
};

/** Deterministic generator: ~540 realistic activities across 8 columns (several have > 30 cards). */
export function generateSeedData(total = 540) {
  const rand = mulberry32(2026);
  const now = Date.now();
  const trip = {
    id: uuidv4(),
    name: 'Egypt Grand Tour (seeded)',
    budget: 250000,
    version: 1,
    lastModifiedAt: now,
  };
  const weights = [60, 40, 110, 90, 70, 80, 50, 40];
  const titles = [
    'Unscheduled Ideas',
    'Day 1: Arrival',
    'Day 2: Cairo',
    'Day 3: Giza & Saqqara',
    'Day 4: Alexandria',
    'Day 5: Luxor',
    'Day 6: Aswan',
    'Day 7: Departure',
  ];
  const sum = weights.reduce((x, y) => x + y, 0);
  const days = titles.map((t, i) => makeDay(t, now, i === 0));
  const activities = {};
  const tagNames = Object.keys(TEMPLATES);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  days.forEach((day, i) => {
    const count = Math.round((weights[i] / sum) * total);
    for (let n = 0; n < count; n += 1) {
      const tag = pick(tagNames);
      const [verb, duration, cost] = pick(TEMPLATES[tag]);
      const place = pick(PLACES);
      const a = makeActivity(
        day.id,
        {
          title: `${verb} ${place}`,
          notes: `Planned ${tag.toLowerCase()} stop #${n + 1}. Check opening hours before going.`,
          duration: Math.max(15, Math.round((duration * (0.75 + rand() * 0.75)) / 15) * 15),
          cost: Math.round(cost * (0.8 + rand() * 0.6)),
          tags:
            rand() > 0.85
              ? [tag, pick(tagNames)].filter((t, k, arr) => arr.indexOf(t) === k)
              : [tag],
        },
        now,
      );
      activities[a.id] = a;
      day.activityIds.push(a.id);
    }
  });
  return { trip, days, activities };
}

// MIME type used to recognise our own cards during HTML5 drag & drop.
export const DND_TYPE = 'application/x-trip-activity';
