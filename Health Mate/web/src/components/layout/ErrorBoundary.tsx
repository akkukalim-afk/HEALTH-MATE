import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Health Mate UI ErrorBoundary caught:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="hm-lavender-backdrop min-h-screen flex items-center justify-center p-6">
          <div className="hm-glass-card rounded-card-lg max-w-md w-full p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-primary-dark">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-600">
              Please reload the page to continue with AIRA. If this is a medical emergency, call 112
              or 108.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reload Health Mate</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
