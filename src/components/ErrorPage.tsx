import React from 'react';
import { ArrowLeft, Home, RefreshCw } from 'lucide-react';

interface ErrorPageProps {
  mode: '404' | '500';
  onGoHome?: () => void;
  onRetry?: () => void;
}

export const ErrorPage: React.FC<ErrorPageProps> = ({ mode, onGoHome, onRetry }) => {
  const is404 = mode === '404';

  const handleHome = () => {
    if (onGoHome) {
      onGoHome();
      return;
    }
    window.location.assign('/');
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    handleHome();
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    window.location.reload();
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] w-full flex items-center justify-center p-6 bg-[var(--nl-bg-app)]">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--nl-border)] bg-[var(--nl-bg-surface)] p-8 sm:p-10 text-center shadow-xl">
        <div className="inline-flex items-center gap-2.5 mb-6">
          <img
            src="/assets/aistudio/logo_fafb7d08.png"
            alt="PrasaTek NetLab"
            className="w-8 h-8 object-contain"
          />
          <span className="font-display font-bold text-base tracking-tight text-[var(--nl-text-primary)]">
            PrasaTek NetLab
          </span>
        </div>

        <div
          className={`font-mono text-6xl sm:text-7xl font-bold tracking-tight leading-none mb-3 ${
            is404 ? 'text-sky-500 dark:text-sky-400' : 'text-red-500 dark:text-red-400'
          }`}
        >
          {mode}
        </div>

        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--nl-text-muted)] mb-4">
          {is404 ? 'Route Unreachable · HTTP 404' : 'Service Interrupted · HTTP 500'}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--nl-text-primary)] mb-3">
          {is404 ? 'Page Not Found' : 'Something Went Wrong'}
        </h1>

        <p className="text-sm sm:text-base text-[var(--nl-text-secondary)] leading-relaxed mb-7">
          {is404
            ? 'The page or lab route you requested does not exist or may have moved. Check the address or return to the PrasaTek NetLab workspace.'
            : 'An unexpected error interrupted this screen. Your saved projects and account data remain safe. Please retry or return to the homepage.'}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {is404 ? (
            <>
              <button
                type="button"
                onClick={handleHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-colors"
              >
                <Home className="w-4 h-4" />
                Return to Homepage
              </button>
              <button
                type="button"
                onClick={handleBack}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[var(--nl-text-primary)] text-sm font-semibold transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Go Back
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleRetry}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
              <button
                type="button"
                onClick={handleHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--nl-border)] bg-[var(--nl-bg-app)] hover:border-sky-500 text-[var(--nl-text-primary)] text-sm font-semibold transition-colors"
              >
                <Home className="w-4 h-4" />
                Return Home
              </button>
            </>
          )}
        </div>

        <div className="mt-8 pt-5 border-t border-[var(--nl-border)] text-xs text-[var(--nl-text-muted)]">
          PrasaTek System Solutions · Networking &amp; CCTV Learning Platform
        </div>
      </div>
    </div>
  );
};
