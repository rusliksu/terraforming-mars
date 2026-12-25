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
    vi.restoreAllMocks();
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
