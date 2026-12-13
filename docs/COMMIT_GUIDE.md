# Suggested atomic commit order

Create the commits yourself, in this order, so that history matches the work (the repo is not initialised for you).

```bash
git init
git add package.json package-lock.json vite.config.js index.html .gitignore && git commit -m "chore: scaffold Vite React project with Tailwind"
git add eslint.config.js .prettierrc .prettierignore && git commit -m "chore: configure ESLint (react, hooks, jsx-a11y) and Prettier"
git add src/utils && git commit -m "feat(utils): uuid v4, formatting, rollups, filters, validators, seed generator"
git add src/context/tripReducer.js && git commit -m "feat(state): pure reducer with undo/redo history and version metadata"
git add src/services && git commit -m "feat(services): localStorage persistence and fetch client"
git add public src/mocks src/main.jsx && git commit -m "feat(mocks): MSW handlers with latency and 500/409/offline modes"
git add src/context/TripProvider.jsx && git commit -m "feat(state): provider with optimistic updates, rollback, queue and background sync"
git add src/components/Modal.jsx src/components/ConfirmDialog.jsx src/components/Toast.jsx src/components/ErrorBoundary.jsx src/components/InlineEditor.jsx && git commit -m "feat(ui): accessible dialog shell, confirm dialog, toasts, error boundary, inline editor"
git add src/components/ActivityCard.jsx src/components/DayColumn.jsx src/components/ItineraryBoard.jsx && git commit -m "feat(board): day columns, memoised cards, drag and drop, windowed lists"
git add src/components/ActivityDetailModal.jsx src/components/ConflictModal.jsx && git commit -m "feat(modals): lazy activity detail and conflict resolution modals"
git add src/components/Header.jsx src/components/Toolbar.jsx src/App.jsx src/index.css && git commit -m "feat(app): header, toolbar, URL-synced filters, shortcuts, theme and currency"
git add README.md docs && git commit -m "docs: README, architecture notes and audit artifacts"
```
