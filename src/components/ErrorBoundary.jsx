import { Component } from 'react';

/** Catches render errors in the workspace and offers a recovery action. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('Workspace crashed:', error, info.componentStack);
  }

  handleRetry = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div
        role="alert"
        className="mx-auto mt-16 max-w-lg rounded-xl border border-red-300 bg-white p-6 dark:border-red-700 dark:bg-slate-800"
      >
        <h1 className="mb-2 text-xl font-semibold text-red-700 dark:text-red-300">
          Something went wrong
        </h1>
        <p className="mb-4 text-slate-700 dark:text-slate-200">
          The planner hit an unexpected error. Your saved trip data is untouched.
        </p>
        <pre className="mb-4 overflow-x-auto rounded bg-slate-100 p-2 text-sm text-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {String(error.message ?? error)}
        </pre>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={this.handleRetry}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-white hover:bg-indigo-800"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-slate-400 px-4 py-2 text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
