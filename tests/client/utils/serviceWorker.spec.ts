import {expect} from 'chai';
import {vi} from 'vitest';
import {registerServiceWorker} from '@/client/utils/serviceWorker';

describe('registerServiceWorker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('handles a failed script fetch and can register on the next load', async () => {
    const failure = new TypeError('Failed to fetch sw.js');
    const register = vi.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce({});
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('navigator', {serviceWorker: {register}});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await registerServiceWorker();
    await registerServiceWorker();

    expect(register.mock.calls).deep.eq([['sw.js'], ['sw.js']]);
    expect(warn.mock.calls).has.length(1);
    expect(warn.mock.calls[0]).to.include(failure);
  });

  it('skips registration outside a secure context', async () => {
    const register = vi.fn();
    vi.stubGlobal('isSecureContext', false);
    vi.stubGlobal('navigator', {serviceWorker: {register}});

    await registerServiceWorker();

    expect(register.mock.calls).to.be.empty;
  });
});
