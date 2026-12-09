import { Component, type ReactNode } from 'react';
import { Copy, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchIllustration } from './illustrations';

interface State {
  error: Error | null;
  copied: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  state: State = { error: null, copied: false };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    const { error, copied } = this.state;
    if (!error) return this.props.children;
    const details = `${error.name}: ${error.message}\n${error.stack ?? ''}\n\nURL: ${location.href}\nUA: ${navigator.userAgent}`;
    return (
      <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
        <SearchIllustration className="mb-4 w-36" />
        <h2 className="font-display text-xl font-semibold">Something went sideways</h2>
        <p className="mt-2 text-sm text-fg-muted">
          This page hit an unexpected error. Your data is safe — nothing was lost. Try again, or copy the
          details if you'd like to report it.
        </p>
        <div className="mt-5 flex gap-2">
          <Button onClick={() => this.setState({ error: null })}>
            <RotateCcw /> Try again
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(details);
                this.setState({ copied: true });
              } catch {
                /* clipboard unavailable */
              }
            }}
          >
            <Copy /> {copied ? 'Copied!' : 'Copy error details'}
          </Button>
        </div>
      </div>
    );
  }
}
