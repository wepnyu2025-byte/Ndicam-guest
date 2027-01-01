import {Component} from 'react';
import type {ErrorInfo, ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh items-center justify-center bg-[#FFF7F2] px-5 text-[#3A0F05]">
          <div className="w-full max-w-[380px] rounded-[20px] bg-white p-6 text-center space-y-4">
            <h1 className="text-2xl font-extrabold text-[#3A0F05]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#7A5A50]">
              Please reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-[48px] w-full rounded-[14px] bg-[#C8400F] text-[16px] font-semibold text-white transition-opacity hover:opacity-95"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
