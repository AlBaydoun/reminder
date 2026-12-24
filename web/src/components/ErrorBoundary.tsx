import { Component, type ReactNode } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useUi } from '../store/ui';

/**
 * One broken screen should cost one screen.
 *
 * Without this, an error while drawing anything unmounts the whole app and
 * leaves a blank page — for someone who came to silence an alarm. Wrapped
 * around each screen, it keeps the navigation alive; wrapped around the app,
 * it is the last thing standing.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { dict } = useUi.getState();
    return (
      <div className="view crash" role="alert">
        <TriangleAlert size={34} className="crash__icon" />
        <h1 className="crash__title">{dict.crash.title}</h1>
        <p className="muted">{dict.crash.body}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          <RefreshCw size={16} />
          {dict.crash.reload}
        </button>
      </div>
    );
  }
}
