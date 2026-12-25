export const TRACE_HEADER = 'x-tm-request-id';
export const FAILURE_HEADER = 'x-tm-network-failures';
export const MAX_FAILURES = 5;

const operations = ['input', 'input-v2', 'reset', 'player', 'spectator', 'poll', 'bootstrap'] as const;
const reasons = ['network', 'timeout', 'http', 'body', 'interrupted'] as const;

export type NetworkFailure = {
  id: string;
  operation: typeof operations[number];
  reason: typeof reasons[number];
  status: number;
  startedAt: number;
  durationMs: number;
  offline: boolean;
};

export function isTraceId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
}

// Both browser storage and request headers are untrusted. Never forward arbitrary properties.
export function parseFailures(value: unknown): Array<NetworkFailure> {
  if (typeof value !== 'string' || value.length > 1200) {
    return [];
  }
  try {
    const entries = JSON.parse(value);
    if (!Array.isArray(entries) || entries.length > MAX_FAILURES) {
      return [];
    }
    return entries.map(({id, operation, reason, status, startedAt, durationMs, offline}) => {
      if (!isTraceId(id) || !operations.includes(operation) || !reasons.includes(reason) ||
          !Number.isInteger(status) || !(status === 0 || (status >= 100 && status <= 599)) ||
          !Number.isSafeInteger(startedAt) || startedAt < 0 ||
          !Number.isInteger(durationMs) || durationMs < 0 || durationMs > 86400000 ||
          typeof offline !== 'boolean') {
        throw new Error('Invalid network failure');
      }
      return {id, operation, reason, status, startedAt, durationMs, offline};
    });
  } catch {
    return [];
  }
}
