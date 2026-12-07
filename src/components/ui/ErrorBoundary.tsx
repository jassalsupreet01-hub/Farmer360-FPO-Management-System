import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8E5] rounded-xl p-6 space-y-4">
            <h1 className="text-base font-bold text-[#111C17]">Something went wrong</h1>
            <p className="text-xs text-[#5B6E65] leading-relaxed">
              Farmer360 encountered an unexpected problem while loading this view. You can reload
              to continue safely.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B3224] hover:bg-[#114734] rounded-lg transition-colors"
            >
              Reload Farmer360
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
