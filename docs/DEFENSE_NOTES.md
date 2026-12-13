# Defense cheat-sheet (where each rubric item lives)

You must be able to explain these. Open the file while you read.

| Rubric item                       | Where                                                       | One-sentence explanation                                                                                  |
| --------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Reducer state, no direct mutation | `src/context/tripReducer.js`                                | One pure `tripReducer`; ids and timestamps arrive inside the action so it is deterministic.               |
| Context split                     | `src/context/TripProvider.jsx`                              | State context changes often; actions context never changes, so dispatch-only components do not re-render. |
| Persistence                       | `TripProvider` effects + `services/storage.js`              | Hydrate once, then save (debounced, with cleanup) after each change; works offline.                       |
| Optimistic UI + rollback          | `TripProvider.commit` / `pushOps`                           | Dispatch first, then diff old/new state into sync ops; HTTP 500 → `ROLLBACK` snapshot + toast.            |
| MSW                               | `src/mocks/*`, `src/main.jsx`                               | Handler simulates latency and 500/409/network errors; the worker starts before React renders.             |
| Conflicts                         | `ConflictModal.jsx`, `resolveConflict`                      | 409 returns the server entity; "Keep mine" bumps the version above the server's and force-writes.         |
| Background sync                   | `Workspace` effect in `App.jsx`, `flush`                    | `online` event + 30 s `setInterval`, both cleaned up; ops are coalesced per entity.                       |
| Undo / redo                       | `tripReducer` (`past`, `future`, `restamp`)                 | Snapshots with structural sharing; restored entities get a new version so versions only go up.            |
| useMemo / rollups                 | `ItineraryBoard`, `DayColumn`, `Workspace`                  | Totals derive from state; nothing is stored twice.                                                        |
| URL filters                       | `Workspace` effects                                         | State → `replaceState`; `popstate` → state; filters never touch the reducer.                              |
| Drag and drop                     | `DayColumn`, `ActivityCard`                                 | HTML5 DnD; drop slot from pointer position; reducer move uses `beforeId`, so it works with filters.       |
| Shortcuts                         | `Workspace` keydown effect                                  | Ignored in inputs and while dialogs are open.                                                             |
| Memoisation                       | `ActivityCard`, `DayColumn`, `ItineraryBoard` stable arrays | Unchanged columns keep the same array reference, so memo skips them.                                      |
| Virtualisation                    | `DayColumn`                                                 | Fixed row height; render only rows in `scrollTop … scrollTop + 560px` plus overscan.                      |
| Code splitting                    | `App.jsx` `React.lazy`                                      | Modal chunks load on first open; see the build output.                                                    |
| Accessibility                     | `Modal.jsx`, `Header`, `DayColumn`                          | Focus trap + ESC + focus restore, aria-live announcements, progressbar, labelled controls.                |

Run through each flow once in the browser before the defense: add, edit, delete, drag, undo, filter via URL, switch the mock
server to 500 and 409, go offline in DevTools, and open the production build with `npm run preview`.
