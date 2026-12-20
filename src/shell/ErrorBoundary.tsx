import React from 'react';
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react';
import { attemptStaleChunkReload, isStaleChunkError } from '../core/chunkRecovery';

interface ErrorBoundaryProps {
  appName?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isStaleChunk: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isStaleChunk: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const msg = error?.message || 'An unexpected rendering error occurred.';
    return {
      hasError: true,
      errorMessage: msg,
      isStaleChunk: isStaleChunkError(msg),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Orbit ErrorBoundary]', error, info.componentStack);
    if (isStaleChunkError(error)) {
      attemptStaleChunkReload();
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (prevProps.appName !== this.props.appName && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '', isStaleChunk: false });
    }
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      const stale = this.state.isStaleChunk;
      return (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full p-6 rounded-3xl bg-orbit-card border border-rose-500/30 text-center space-y-3 shadow-xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
              {stale ? (
                <RefreshCw className="w-6 h-6 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-rose-400" />
              )}
            </div>
            <h2 className="text-base font-extrabold text-white">
              {stale
                ? 'New Orbit Hub update ready'
                : this.props.appName
                ? `${this.props.appName} encountered an error`
                : 'Module encountered an error'}
            </h2>
            <p className="text-xs text-slate-400 break-words">
              {stale
                ? 'This tab was still running an older build when a new version deployed. Refresh once to load the updated module.'
                : this.state.errorMessage}
            </p>
            <p className="text-[11px] text-slate-500">
              Your local &amp; cloud data are safe. Other Orbit Hub tabs continue to work normally.
            </p>
            <button
              type="button"
              onClick={() =>
                stale
                  ? window.location.reload()
                  : this.setState({ hasError: false, errorMessage: '', isStaleChunk: false })
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {stale ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh App
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" /> Reload Module
                </>
              )}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
