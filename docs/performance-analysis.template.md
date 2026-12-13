# Performance analysis (150–250 words) – fill in with your measurements

Dataset: 540 seeded activities, columns of 40–110 cards. Recorded with: [React Profiler / Chrome Performance].

**Bottlenecks observed (before):** [e.g. typing in search re-rendered every card: N commits, X ms]

**Optimisations applied:**

- `React.memo(ActivityCard)` + stable callbacks (`useCallback`) + a stable card array per column in `ItineraryBoard`
  (columns whose cards did not change are skipped by `memo(DayColumn)`).
- Custom windowing for columns with more than 30 cards (about 12–20 rows mounted instead of 110).
- `useMemo` for rollups and filtered lists; `useDeferredValue` for the search query.
- Lazy-loaded modals and MSW in separate chunks (main bundle [N] kB after the change).

**Result (after):** [e.g. typing a character commits in X ms; N components rendered instead of M]

**Remaining cost / next step:** [your observation]
