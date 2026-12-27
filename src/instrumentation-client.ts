import { reportBrowserError } from './lib/monitoring.client';

if (typeof window !== 'undefined') {
  const state = window as Window & { __portfolioMonitoring?: boolean };
  if (!state.__portfolioMonitoring) {
    state.__portfolioMonitoring = true;
    window.addEventListener('error', (event) => {
      reportBrowserError(event.error ?? event.message ?? 'Browser error', 'browser_error');
    });
    window.addEventListener('unhandledrejection', (event) => {
      reportBrowserError(event.reason ?? 'Unhandled promise rejection', 'unhandled_rejection');
    });
  }
}
