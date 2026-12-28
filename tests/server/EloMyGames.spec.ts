import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

type BrowserWindow = Window & Pick<typeof window, 'Event' | 'StorageEvent' | 'Storage' | 'DOMException'>;
const {JSDOM} = require('jsdom') as {
  JSDOM: new (html: string, options: Record<string, unknown>) => {window: BrowserWindow};
};

const html = readFileSync(join(process.cwd(), 'elo', 'index.html'), 'utf8');
const origin = 'https://table.example';
const key = 'tm:elo:my-games:v1';
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('My games on the Elo page', () => {
  let page: BrowserWindow;

  afterEach(() => {
    page?.close();
  });

  async function openPage(saved: ReadonlyArray<string> = [], hash = '', language = 'ru') {
    const requests: Array<{method?: string, cache?: string, body: string}> = [];
    const statuses = new Map([
      ['p1', {status: 'waiting', playerName: 'Alex', opponents: ['Bailey'], board: 'Tharsis', generation: 3, waitingFor: ['Bailey']}],
      ['p2', {status: 'your-turn', playerName: 'Alex', opponents: ['<b>Chris</b>'], board: 'Hellas', generation: 4, waitingFor: ['Alex']}],
      ['p3', {status: 'over', playerName: 'Alex', opponents: [], board: 'Elysium', generation: 12, waitingFor: []}],
    ]);
    const dom = new JSDOM(html, {
      url: origin + '/elo/' + hash,
      runScripts: 'dangerously',
      pretendToBeVisual: true,
      beforeParse(window: BrowserWindow) {
        window.localStorage.setItem('lang', language);
        window.localStorage.setItem(key, JSON.stringify(saved));
        window.confirm = () => true;
        window.fetch = async (url, options = {}) => {
          if (url !== '/api/my-games') {
            return Response.json({players: {}, games: [], records: []});
          }
          assert.equal(typeof options.body, 'string');
          requests.push({method: options.method, cache: options.cache, body: String(options.body)});
          const {playerIds}: {playerIds: Array<string>} = JSON.parse(String(options.body));
          const games = playerIds.map((id) => statuses.get(id) || {status: 'unavailable'});
          return Response.json({games});
        };
      },
    });
    page = dom.window;
    const {window} = dom;
    const find = <T extends HTMLElement = HTMLElement>(selector: string) => {
      const element = window.document.querySelector<T>(selector);
      assert.ok(element, selector);
      return element;
    };
    const rows = () => Array.from(window.document.querySelectorAll<HTMLLIElement>('#myGamesList li'));
    const add = async (value: string) => {
      if (!find<HTMLDetailsElement>('#myGames details').open) {
        find('#myGamesManual').click();
      }
      find<HTMLInputElement>('#myGamesLink').value = value;
      find('#myGamesForm button').click();
      await flush();
    };
    await flush();
    return {window, requests, statuses, find, rows, add};
  }

  it('only looks up links in the personal view and saves only the current server player ID', async () => {
    const {window, requests, find, rows, add} = await openPage(['p1']);
    assert.equal(requests.length, 0);
    assert.equal(find('#myGames').hidden, true);
    find('#myGamesTab').click();
    await flush();
    assert.equal(window.location.hash, '#my-games');
    assert.equal(find('#myGamesTab').textContent, 'Мои партии');
    assert.equal(find('#myGames').hidden, false);
    assert.match(find('#myGamesPrivacy').textContent ?? '', /автоматически/);
    assert.equal(find<HTMLDetailsElement>('#myGames details').open, false);
    assert.equal(find('.rating-only').style.display, 'none');
    assert.match(rows()[0].textContent ?? '', /Ждём Bailey/);

    await add(origin + '/player?id=p2&source=test#other');
    assert.equal(find<HTMLDetailsElement>('#myGames details').open, true);
    assert.equal(find<HTMLInputElement>('#myGamesLink').value, '');
    assert.equal(window.localStorage.getItem(key), '["p1","p2"]');
    assert.equal(requests[1].method, 'POST');
    assert.equal(requests[1].cache, 'no-store');
    assert.deepEqual(JSON.parse(requests[1].body), {playerIds: ['p1', 'p2']});
    assert.equal(rows()[0].querySelector('a')?.href, origin + '/player?id=p2');
    assert.match(rows()[0].textContent ?? '', /Ваш ход/);
    assert.match(rows()[0].textContent ?? '', /Поколение 4/);
    assert.match(rows()[0].textContent ?? '', /<b>Chris<\/b>/);
    assert.equal(rows()[0].querySelector('b'), null);
    find('[data-mode="vp"]').click();
    assert.equal(window.location.hash, '');
    assert.equal(find('#myGames').hidden, true);
    assert.equal(find('.rating-only').style.display, '');
    assert.equal(rows().length, 0);
  });

  it('blocks foreign links, non-player links and duplicates before requesting data', async () => {
    const {window, requests, find, add} = await openPage(['p1'], '#my-games');
    for (const value of [
      'https://elsewhere.example/player?id=p2', '/spectator?id=s1', '/game?id=g1', '/player?id=s1',
      '/player?id=p1&id=p2', '/player?id=p2%26suffix', '/player?id=p1',
    ]) {
      await add(value);
      assert.ok(find('#myGamesError').textContent);
    }
    assert.equal(requests.length, 1);
    await add('/player?id=p404');
    assert.equal(requests.length, 2);
    assert.match(find('#myGamesError').textContent ?? '', /нет доступа/);
    assert.equal(window.localStorage.getItem(key), '["p1"]');
  });

  it('keeps unavailable links removable, refreshes turn order and removes the selected link only', async () => {
    const {window, statuses, find, rows} = await openPage(['p404', 'p3', 'p1', 'p2'], '#my-games');
    assert.deepEqual(rows().map((row) => row.dataset.status), ['your-turn', 'waiting', 'over', 'unavailable']);
    assert.equal(rows()[3].querySelector('a'), null);
    assert.match(rows()[2].textContent ?? '', /Соло/);
    const game = statuses.get('p1');
    assert.ok(game);
    game.status = 'your-turn';
    find('#myGamesRefresh').click();
    await flush();
    assert.equal(rows()[0].querySelector('a')?.href, origin + '/player?id=p1');
    rows()[3].querySelector('button')?.click();
    rows()[0].querySelector('button')?.click();
    assert.equal(window.localStorage.getItem(key), '["p3","p2"]');
    assert.equal(rows()[0].querySelector('a')?.href, origin + '/player?id=p2');
  });

  it('does not repopulate removed entries from late responses or send requests while hidden', async () => {
    const {window, requests, find, rows} = await openPage(['p1'], '#my-games');
    Object.defineProperty(window.document, 'hidden', {value: true, configurable: true});
    window.document.dispatchEvent(new window.Event('visibilitychange'));
    assert.equal(requests.length, 1);
    Object.defineProperty(window.document, 'hidden', {value: false});
    window.document.dispatchEvent(new window.Event('visibilitychange'));
    await flush();
    assert.equal(requests.length, 2);
    let resolve!: (value: Response) => void;
    window.fetch = () => new Promise((done) => {
      resolve = done;
    });
    find('#myGamesRefresh').click();
    rows()[0].querySelector('button')?.click();
    resolve(Response.json({games: [{status: 'unavailable'}]}));
    await flush();
    assert.equal(window.localStorage.getItem(key), null);
    assert.equal(rows().length, 0);
  });

  it('keeps saved links through a network failure and recovers when the user retries', async () => {
    const {window, find, rows} = await openPage(['p1'], '#my-games');
    const originalFetch = window.fetch;
    window.fetch = async () => new Response('', {status: 503});
    find('#myGamesRefresh').click();
    await flush();
    assert.ok(find('#myGamesNotice').textContent);
    assert.equal(window.localStorage.getItem(key), '["p1"]');
    window.fetch = originalFetch;
    find('#myGamesRefresh').click();
    await flush();
    assert.equal(find('#myGamesNotice').textContent, '');
    assert.equal(rows().length, 1);
  });

  it('handles a second tab removing a link and does not restore it during refresh', async () => {
    const {window, requests, rows, find} = await openPage(['p1', 'p2'], '#my-games', 'en');
    assert.equal(find('#myGamesTab').textContent, 'My games');
    assert.match(find('#myGamesPrivacy').textContent ?? '', /automatically/);
    assert.match(rows()[0].textContent ?? '', /Your turn/);
    window.localStorage.setItem(key, '["p1"]');
    window.dispatchEvent(new window.StorageEvent('storage', {key}));
    await flush();
    assert.equal(rows().length, 1);
    assert.match(rows()[0].textContent ?? '', /Waiting for Bailey/);
    assert.deepEqual(JSON.parse(String(requests.at(-1)?.body)), {playerIds: ['p1']});
  });

  it('rejects corrupted storage and does not report success when storage is full', async () => {
    const {window, requests, find, rows, add} = await openPage(['p1', 'https://other.example/player?id=p2'], '#my-games');
    assert.equal(requests.length, 0);
    assert.ok(find('#myGamesError').textContent);
    window.Storage.prototype.setItem = () => {
      throw new window.DOMException('Full', 'QuotaExceededError');
    };
    await add('/player?id=p2');
    assert.match(find('#myGamesError').textContent ?? '', /сохранить/);
    assert.equal(rows().length, 0);
    assert.equal(find<HTMLInputElement>('#myGamesLink').value, '/player?id=p2');
    find('[data-mode="place"]').click();
    assert.equal(find<HTMLInputElement>('#myGamesLink').value, '');
  });

  it('limits the saved list to 30 links without dropping the oldest game', async () => {
    const saved = Array.from({length: 30}, (_, i) => 'p' + i);
    const {window, requests, find, rows, add} = await openPage(saved, '#my-games');
    assert.match(find('#myGamesPrivacy').textContent ?? '', /30/);
    await add('/player?id=p900');
    assert.match(find('#myGamesError').textContent ?? '', /30/);
    assert.equal(requests.length, 1);
    assert.equal(rows().length, 30);
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key) ?? '[]'), saved);
  });
});
