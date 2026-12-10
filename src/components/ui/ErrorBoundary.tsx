import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Surface } from './Primitives.tsx';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected interface error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ForgePilot UI ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B0F17]">
          <Surface className="max-w-md w-full p-6 space-y-4">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Interface Recovery
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <div className="flex items-center gap-3">
              <Button
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
              >
                Return to Overview
              </Button>
            </div>
          </Surface>
        </div>
      );
    }

    return this.props.children;
  }
}
