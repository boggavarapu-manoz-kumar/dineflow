import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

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
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[var(--df-bg-ivory)] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-8 text-center shadow-[var(--df-shadow-sm)]">
            <div className="h-12 w-12 rounded-full bg-[var(--df-accent-soft)] text-[var(--df-accent)] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="df-type-subheading text-[var(--df-ink-primary)]">
              Unable to display this view
            </h1>
            <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-2">
              {this.state.message}
            </p>
            <div className="mt-6 flex justify-center">
              <Button variant="charcoal" size="md" onClick={() => window.location.reload()}>
                <RotateCcw className="h-4 w-4" /> Reload Application
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
