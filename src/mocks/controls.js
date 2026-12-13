// Tiny module (no msw import) so the Toolbar can flip the fake server's behaviour
// without pulling the whole MSW library into the main bundle.

export const MOCK_MODES = [
  { value: 'normal', label: 'Normal (200 OK)' },
  { value: '500', label: 'Fail with HTTP 500' },
  { value: '409', label: 'Fail with HTTP 409 (version conflict)' },
  { value: 'offline', label: 'Network error (offline)' },
];

export const mockControls = { mode: 'normal', latency: 700 };

export function setMockMode(mode) {
  mockControls.mode = mode;
}

export function setMockLatency(ms) {
  mockControls.latency = ms;
}
