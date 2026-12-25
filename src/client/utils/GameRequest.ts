/* global RequestInit */
import {FAILURE_HEADER, MAX_FAILURES, NetworkFailure, parseFailures, TRACE_HEADER} from '@/common/http/NetworkFailure';

const STORAGE_KEY = 'tm.networkFailures.v1';
const MAX_AGE = 86400000;

function loadFailures() {
  try {
    return parseFailures(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

let pending = loadFailures();

function saveFailures(entries: Array<NetworkFailure>) {
  pending = entries.slice(-MAX_FAILURES);
  try {
    if (pending.length === 0) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
    }
  } catch {
    // Private browsing may allow only the in-memory queue.
  }
}

/** Sends diagnostics with normal game traffic. No request URL or input is stored for retry. */
export class GameRequest {
  private readonly startedAt = Date.now();
  private readonly start = performance.now();
  private readonly id = window.crypto?.randomUUID?.().replaceAll('-', '');
  private readonly batch = pending.filter((entry) => this.startedAt - entry.startedAt < MAX_AGE);
  private readonly headers: Record<string, string> = {};
  private readonly move: boolean;

  constructor(private readonly operation: NetworkFailure['operation']) {
    this.move = operation === 'input' || operation === 'input-v2';
    if (this.move && this.id) {
      this.headers[TRACE_HEADER] = this.id;
    }
    if (this.batch.length) {
      this.headers[FAILURE_HEADER] = JSON.stringify(this.batch);
    }
  }

  private failed(reason: NetworkFailure['reason'], status = 0) {
    if (!this.id) {
      return;
    }
    const failure = {
      id: this.id, operation: this.operation, reason, status, startedAt: this.startedAt,
      durationMs: Math.min(MAX_AGE, Math.round(performance.now() - this.start)),
      offline: navigator.onLine === false,
    };
    console.warn('Game request failed', failure);
    const entries = pending.filter((entry) => entry.id !== this.id && this.startedAt - entry.startedAt < MAX_AGE);
    entries.push(failure);
    // Repeated failed polls during an outage should not evict the last move.
    if (entries.length > MAX_FAILURES) {
      const oldestRead = entries.findIndex((entry) => entry.operation !== 'input' && entry.operation !== 'input-v2');
      if (oldestRead >= 0) {
        entries.splice(oldestRead, 1);
      }
    }
    saveFailures(entries);
  }

  private received(status: number, acknowledged?: string | null) {
    if (this.batch.length && acknowledged === 'ok') {
      saveFailures(pending.filter((entry) => !this.batch.includes(entry)));
    }
    if (status >= 400 && !(this.operation === 'bootstrap' && status === 404)) {
      this.failed('http', status);
    }
  }

  public async send(url: string, init?: RequestInit, fetchImpl: typeof fetch = fetch): Promise<Response> {
    const interrupted = () => this.failed('interrupted');
    if (this.move) {
      window.addEventListener('pagehide', interrupted, {once: true});
    }
    try {
      if (Object.keys(this.headers).length) {
        const headers = new Headers(init?.headers);
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, value);
        }
        init = {...init, headers};
      }
      const response = await fetchImpl(url, init);
      this.received(response.status, response.headers?.get?.(FAILURE_HEADER));
      return response;
    } catch (error) {
      this.failed(error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network');
      throw error;
    } finally {
      if (this.move) {
        window.removeEventListener('pagehide', interrupted);
      }
    }
  }

  public async json(response: Response) {
    try {
      return await response.json();
    } catch (error) {
      if (response.ok) {
        this.failed('body', response.status);
      }
      throw error;
    }
  }

  public observePoll(xhr: XMLHttpRequest) {
    if (this.batch.length) {
      xhr.setRequestHeader?.(FAILURE_HEADER, this.headers[FAILURE_HEADER]);
    }
    xhr.addEventListener?.('error', () => this.failed('network'));
    xhr.addEventListener?.('timeout', () => this.failed('timeout'));
    xhr.addEventListener?.('load', () => {
      this.received(xhr.status, xhr.getResponseHeader(FAILURE_HEADER));
      if (xhr.status === 200 && xhr.response === null) {
        this.failed('body', xhr.status);
      }
    });
  }
}
