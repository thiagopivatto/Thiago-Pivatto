export type RetryOptions = {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

const transient = new Set([408, 425, 429, 500, 502, 503, 504]);

export async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let failed = false;
  const count = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length));
  const run = async () => {
    while (!failed && next < items.length) {
      const index = next++;
      try {
        results[index] = await worker(items[index]!, index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: count }, run));
  return results;
}

export async function fetchWithRetry(
  request: typeof fetch,
  url: string,
  init: () => RequestInit,
  options: RetryOptions = {},
): Promise<Response> {
  const retries = options.retries ?? 3;
  const base = options.baseDelayMs ?? 1000;
  const maxDelay = options.maxDelayMs ?? 60000;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? Date.now;

  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await request(url, init());
    } catch (error) {
      if (attempt >= retries) throw error;
      await sleep(Math.min(maxDelay, base * 2 ** attempt));
      continue;
    }

    let rateLimited = response.status === 429;
    if (response.status === 403) {
      if (
        response.headers.get('x-ratelimit-remaining') === '0' ||
        response.headers.has('retry-after')
      ) {
        rateLimited = true;
      } else {
        const body = await response.clone().text().catch(() => '');
        rateLimited = /rate limit|abuse detection/i.test(body);
      }
    }
    if (!rateLimited && !transient.has(response.status)) return response;
    if (attempt >= retries) return response;

    let delay = base * 2 ** attempt;
    const retryAfter = response.headers.get('retry-after');
    let serverDelay: number | undefined;
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds)) serverDelay = Math.max(0, seconds * 1000);
      else {
        const date = Date.parse(retryAfter);
        if (Number.isFinite(date)) serverDelay = Math.max(0, date - now());
      }
    } else if (rateLimited && response.headers.get('x-ratelimit-remaining') === '0') {
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      if (reset > 0) serverDelay = Math.max(0, reset * 1000 - now()) + 1000;
    } else if (rateLimited) {
      serverDelay = Math.max(delay, Math.min(maxDelay, 60000));
    }
    if (serverDelay !== undefined) {
      // Do not retry earlier than the server allows or block the workflow for an entire rate-limit window.
      if (serverDelay > maxDelay) return response;
      delay = serverDelay;
    }
    await response.body?.cancel().catch(() => undefined);
    await sleep(Math.min(delay, maxDelay));
  }
}
