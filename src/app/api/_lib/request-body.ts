export const MAX_CONTACT_BODY_BYTES = 16 * 1024;

export type BodyResult =
  | { ok: true; data: unknown }
  | { ok: false; error: 'payload_too_large' | 'invalid_json' };

export async function readLimitedJson(request: Request, maxBytes = MAX_CONTACT_BODY_BYTES): Promise<BodyResult> {
  const length = request.headers.get('content-length');
  if (length && Number(length) > maxBytes) {
    void request.body?.cancel().catch(() => undefined);
    return { ok: false, error: 'payload_too_large' };
  }
  if (!request.body) return { ok: false, error: 'invalid_json' };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        void reader.cancel().catch(() => undefined);
        return { ok: false, error: 'payload_too_large' };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder().decode(bytes)) as unknown };
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
}
