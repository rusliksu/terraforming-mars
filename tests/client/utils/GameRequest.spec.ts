import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {GameRequest} from '@/client/utils/GameRequest';
import {FAILURE_HEADER, MAX_FAILURES, parseFailures, TRACE_HEADER} from '@/common/http/NetworkFailure';

describe('GameRequest', () => {
  const url = 'player/input?id=private-seat';
  const ack = () => new Response('{}', {headers: {[FAILURE_HEADER]: 'ok'}});

  beforeEach(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await new GameRequest('player').send('api/player', undefined, async () => ack());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('aborts a stalled player GET after five seconds and reports it on the next attempt', async () => {
    vi.useFakeTimers();
    const get = vi.fn<typeof fetch>()
      .mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      }))
      .mockResolvedValueOnce(ack());
    const playerUrl = 'api/player?id=p-test&serverId=test';
    const request = new GameRequest('player');
    const result = request.send(playerUrl, {method: 'GET', headers: {Accept: 'application/json'}}, get);

    await vi.advanceTimersByTimeAsync(4999);
    expect(get.mock.calls[0][1]?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(get.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(999);
    expect(get).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(get).toHaveBeenCalledTimes(2);
    const [url, options] = get.mock.calls[1];
    expect(url).toBe(playerUrl);
    expect(options?.method).toBe('GET');
    expect(options?.signal?.aborted).toBe(false);
    const headers = new Headers(options?.headers);
    expect(headers.get('Accept')).toBe('application/json');
    expect(parseFailures(headers.get(FAILURE_HEADER))).toMatchObject([{operation: 'player', reason: 'timeout'}]);
    expect(await request.json(await result)).toEqual({});
  });

  it('also times out when the player response stalls after the headers', async () => {
    vi.useFakeTimers();
    const get = vi.fn<typeof fetch>()
      .mockImplementationOnce(async (_url, init) => new Response(new ReadableStream({
        start(controller) {
          init?.signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
        },
      })))
      .mockResolvedValueOnce(ack());
    const result = new GameRequest('player').send('api/player', undefined, get);
    await vi.advanceTimersByTimeAsync(6000);
    expect(get).toHaveBeenCalledTimes(2);
    expect((await result).ok).toBe(true);
  });

  it('skips the scheduled retry when the caller cancels a player refresh', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const get = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('network offline'));
    const result = new GameRequest('player').send('api/player', {signal: controller.signal}, get);
    const rejection = expect(result).rejects.toMatchObject({name: 'AbortError'});
    await vi.advanceTimersByTimeAsync(500);
    controller.abort();
    await vi.advanceTimersByTimeAsync(500);
    await rejection;
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('gives up after one retry of a disconnected player GET', async () => {
    vi.useFakeTimers();
    const failure = new TypeError('network offline');
    const get = vi.fn<typeof fetch>().mockRejectedValue(failure);
    const result = new GameRequest('player').send('api/player', undefined, get);
    const rejection = expect(result).rejects.toBe(failure);
    await vi.advanceTimersByTimeAsync(12000);
    await rejection;
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('sends a failed move once and reports only diagnostics until acknowledged', async () => {
    const body = '{"cards":["private-card"]}';
    const failure = new TypeError('private-error');
    const post = vi.fn<typeof fetch>().mockRejectedValue(failure);
    await expect(new GameRequest('input').send(url, {method: 'POST', body}, post)).rejects.toBe(failure);
    expect(post).toHaveBeenCalledTimes(1);
    const init = post.mock.calls[0][1];
    expect(init?.body).toBe(body);
    const trace = new Headers(init?.headers).get(TRACE_HEADER);
    expect(trace).toMatch(/^[a-f0-9]{32}$/);
    const get = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('{}')).mockResolvedValue(ack());
    for (let i = 0; i < 3; i++) {
      await new GameRequest('player').send('api/player', undefined, get);
    }
    const reports = get.mock.calls.map(([, options]) => new Headers(options?.headers).get(FAILURE_HEADER));
    expect(reports[0]).not.toContain('private');
    expect(parseFailures(reports[0])).toMatchObject([{operation: 'input', reason: 'network', id: trace, status: 0}]);
    expect(reports[1]).toBe(reports[0]);
    expect(reports[2]).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('preserves a lost response during a long polling outage and bounds the queue', async () => {
    const request = new GameRequest('input-v2');
    const response = await request.send(url, {method: 'POST'}, async () => new Response('{'));
    await expect(request.json(response)).rejects.toThrow();
    for (let i = 0; i < MAX_FAILURES + 2; i++) {
      await new GameRequest('player').send('api/player', undefined, async () => new Response('', {status: 503}));
    }
    const get = vi.fn<typeof fetch>().mockResolvedValue(ack());
    await new GameRequest('player').send('api/player', undefined, get);
    const entries = parseFailures(new Headers(get.mock.calls[0][1]?.headers).get(FAILURE_HEADER));
    expect(entries).toHaveLength(MAX_FAILURES);
    expect(entries[0]).toMatchObject({operation: 'input-v2', reason: 'body', status: 200});
    expect(entries[1]).toMatchObject({operation: 'player', reason: 'http', status: 503});
  });

  it('reports an XHR timeout on the next poll and clears it after acknowledgement', () => {
    const headers = new Headers();
    const xhr = Object.assign(new EventTarget(), {
      setRequestHeader: (name: string, value: string) => headers.set(name, value),
      getResponseHeader: () => 'ok',
      status: 200,
      response: {},
    }) as unknown as XMLHttpRequest;
    new GameRequest('poll').observePoll(xhr);
    xhr.dispatchEvent(new Event('timeout'));
    const next = Object.assign(new EventTarget(), {
      setRequestHeader: xhr.setRequestHeader,
      getResponseHeader: xhr.getResponseHeader,
      status: 200,
      response: {},
    }) as unknown as XMLHttpRequest;
    new GameRequest('poll').observePoll(next);
    expect(parseFailures(headers.get(FAILURE_HEADER))).toMatchObject([{operation: 'poll', reason: 'timeout'}]);
    next.dispatchEvent(new Event('load'));
    headers.delete(FAILURE_HEADER);
    new GameRequest('poll').observePoll(xhr);
    expect(headers.has(FAILURE_HEADER)).toBe(false);
  });

  it('records an interrupted move on navigation without sending the payload again', async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => {
      window.dispatchEvent(new Event('pagehide'));
      return new Response('{}');
    });
    await new GameRequest('input').send(url, {method: 'POST'}, send);
    const get = vi.fn<typeof fetch>().mockResolvedValue(ack());
    await new GameRequest('player').send('api/player', undefined, get);
    const entries = parseFailures(new Headers(get.mock.calls[0][1]?.headers).get(FAILURE_HEADER));
    expect(entries).toMatchObject([{operation: 'input', reason: 'interrupted'}]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps new failures when an older poll acknowledges its batch', async () => {
    const send = async () => new Response('', {status: 502});
    await new GameRequest('player').send('api/player', undefined, send);
    const poll = new GameRequest('poll');
    await new GameRequest('reset').send('reset', undefined, send);
    await poll.send('api/waitingfor', undefined, async () => ack());
    const get = vi.fn<typeof fetch>().mockResolvedValue(ack());
    await new GameRequest('player').send('api/player', undefined, get);
    expect(parseFailures(new Headers(get.mock.calls[0][1]?.headers).get(FAILURE_HEADER))).toMatchObject([{operation: 'reset'}]);
  });
});
