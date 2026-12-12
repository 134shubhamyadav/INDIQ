import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
  isFirestorePermission: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isFirestorePermission: false };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected application error occurred.';
    let isFirestorePermission = false;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.operationType && parsed?.error) {
        isFirestorePermission = String(parsed.error).toLowerCase().includes('permission');
        message = `${parsed.operationType.toUpperCase()} on ${parsed.path ?? 'database'}: ${parsed.error}`;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message, isFirestorePermission };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('INDIQ ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h1 className="text-lg font-bold tracking-tight">
              {this.state.isFirestorePermission
                ? 'Workspace Access Restricted'
                : 'INDIQ Encountered an Unexpected Error'}
            </h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {this.state.isFirestorePermission
              ? 'This action was blocked by Firestore security rules. Ensure you are signed in with the right account role before retrying.'
              : 'The current view could not render safely. Your saved records remain intact.'}
          </p>
          <div className="text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-700 dark:text-slate-300 break-words">
            {this.state.message}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '', isFirestorePermission: false })}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reload View
          </button>
        </div>
      </div>
    );
  }
}
