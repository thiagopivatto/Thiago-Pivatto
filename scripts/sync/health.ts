import type { SyncState } from './common';

export function updateHealth(
  state: SyncState,
  source: string,
  failure: string | undefined,
  now: Date,
): void {
  const health = { ...(state.health || {}) };
  if (!failure) {
    delete health[source];
  } else {
    const day = now.toISOString().slice(0, 10);
    const previous = health[source];
    const days = previous ? [...previous.failedDays] : [];
    if (!days.includes(day)) days.push(day);
    health[source] = {
      firstFailure: previous?.firstFailure || day,
      lastFailure: day,
      failedDays: days.slice(-30),
      message: failure.replace(/\s+/g, ' ').slice(0, 500),
    };
  }
  if (Object.keys(health).length) state.health = health;
  else delete state.health;
}

export function alertThreshold(value?: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 3;
}

export function failingSources(state: SyncState, threshold = 3) {
  return Object.entries(state.health || {})
    .filter(([, health]) => health.failedDays.length >= threshold)
    .map(([source, health]) => ({ source, ...health }));
}
