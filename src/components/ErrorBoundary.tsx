import React from 'react';
import { ErrorPage } from './ErrorPage';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally omit stack traces or sensitive runtime details from UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090D16] flex items-center justify-center">
          <ErrorPage
            mode="500"
            onRetry={() => this.setState({ hasError: false })}
            onGoHome={() => window.location.assign('/')}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
