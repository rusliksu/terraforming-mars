import {expect} from 'chai';
import {FAILURE_HEADER, TRACE_HEADER} from '@/common/http/NetworkFailure';
import {inputTraceId, receiveNetworkFailures} from '@/server/server/networkDiagnostics';
import {MockRequest, MockResponse} from '@tests/routes/HttpMocks';

describe('network diagnostics', () => {
  const failure = {
    id: 'a'.repeat(32), operation: 'input', reason: 'network', status: 0,
    startedAt: 123, durationMs: 456, offline: true,
  };

  it('only acknowledges sanitized reports on game requests', () => {
    const req = new MockRequest();
    const res = new MockResponse();
    req.headers[FAILURE_HEADER] = JSON.stringify([{...failure, url: 'private-seat', body: 'private-card'}]);
    const original = console.warn;
    const logged: Array<Array<unknown>> = [];
    console.warn = (...args) => logged.push(args);
    try {
      receiveNetworkFailures('api/profile', req, res);
      expect(res.getHeader(FAILURE_HEADER)).is.undefined;
      receiveNetworkFailures('api/waitingfor', req, res);
      expect(res.getHeader(FAILURE_HEADER)).eq('ok');
      expect(logged).deep.eq([['client_network_failures', JSON.stringify([failure])]]);
    } finally {
      console.warn = original;
    }
  });

  it('ignores malformed reports and trace IDs without changing the response', () => {
    const req = new MockRequest();
    const res = new MockResponse();
    for (const value of ['{', 'x'.repeat(1201), '[null]', JSON.stringify([{...failure, operation: 'private-url'}])]) {
      req.headers[FAILURE_HEADER] = value;
      receiveNetworkFailures('api/player', req, res);
      expect(res.getHeader(FAILURE_HEADER)).is.undefined;
    }
    req.headers[TRACE_HEADER] = 'not-a-trace';
    expect(inputTraceId(req)).is.undefined;
  });
});
