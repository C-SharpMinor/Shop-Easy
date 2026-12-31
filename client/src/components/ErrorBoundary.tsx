import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level React error boundary so unexpected runtime crashes show a clean,
 * mobile-friendly recovery card instead of a blank white screen.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ShopEasy UI Error]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.assign('/');
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center bg-stone-50 px-5 py-12 text-stone-900">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-xs">
          <p className="text-xs font-semibold tracking-widest text-rose-700 uppercase">
            Unexpected Error
          </p>
          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-stone-950">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            This screen ran into an unexpected problem. Reload the page to continue — your saved
            cart items are safe.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              id="error-boundary-reload"
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Reload Page
            </button>
            <button
              id="error-boundary-home"
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
            >
              Back to ShopEasy Home
            </button>
          </div>
        </div>
      </main>
    );
  }
}
