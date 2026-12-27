import type { Instrumentation } from 'next';

export function register() {
  // Error monitoring is initialized through onRequestError.
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { captureServerError } = await import('./lib/monitoring.server');
  await captureServerError(
    {
      event: 'server_request_error',
      error,
      path: context.routePath || request.path,
      stage: context.routeType,
    },
    { wait: true },
  );
};
