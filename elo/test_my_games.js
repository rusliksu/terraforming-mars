'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {JSDOM} = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const origin = 'https://table.example';
const key = 'tm:elo:my-games:v1';
const flush = () => new Promise((resolve) => setImmediate(resolve));

async function openPage(t, saved = [], hash = '', language = 'ru') {
  const requests = [];
  const statuses = new Map([
    ['p1', {status: 'waiting', playerName: 'Alex', opponents: ['Bailey'], board: 'Tharsis', generation: 3, waitingFor: ['Bailey']}],
    ['p2', {status: 'your-turn', playerName: 'Alex', opponents: ['<b>Chris</b>'], board: 'Hellas', generation: 4, waitingFor: ['Alex']}],
    ['p3', {status: 'over', playerName: 'Alex', opponents: [], board: 'Elysium', generation: 12, waitingFor: []}],
  ]);
  const dom = new JSDOM(html, {
    url: origin + '/elo/' + hash,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.localStorage.setItem('lang', language);
      window.localStorage.setItem(key, JSON.stringify(saved));
      window.confirm = () => true;
      window.fetch = async (url, options) => {
        if (url !== '/api/my-games') {
          return {ok: true, json: async () => ({players: {}, games: [], records: []})};
        }
        requests.push({url, options});
        const {playerIds} = JSON.parse(options.body);
        const games = playerIds.map((id) => statuses.get(id) || {status: 'unavailable'});
        return Response.json({games});
      };
    },
  });
  t.after(() => dom.window.close());
  const {window} = dom;
  const find = (selector) => window.document.querySelector(selector);
  const rows = () => Array.from(window.document.querySelectorAll('#myGamesList li'));
  const add = async (value) => {
    find('#myGamesLink').value = value;
    find('#myGamesForm button').click();
    await flush();
  };
  await flush();
  return {window, requests, statuses, find, rows, add};
}

test('only looks up links in the personal view and saves only the current server player ID', async (t) => {
  const {window, requests, find, rows, add} = await openPage(t, ['p1']);
  assert.equal(requests.length, 0);
  assert.equal(find('#myGames').hidden, true);
  find('#myGamesTab').click();
  await flush();
  assert.equal(window.location.hash, '#my-games');
  assert.equal(find('#myGamesTab').textContent, 'Мои партии');
  assert.equal(find('#myGames').hidden, false);
  assert.equal(find('.rating-only').style.display, 'none');
  assert.match(rows()[0].textContent, /Ждём Bailey/);

  await add(origin + '/player?id=p2&source=test#other');
  assert.equal(find('#myGamesLink').value, '');
  assert.equal(window.localStorage.getItem(key), '["p1","p2"]');
  assert.equal(requests[1].options.method, 'POST');
  assert.equal(requests[1].options.cache, 'no-store');
  assert.deepEqual(JSON.parse(requests[1].options.body), {playerIds: ['p1', 'p2']});
  assert.equal(rows()[0].querySelector('a').href, origin + '/player?id=p2');
  assert.match(rows()[0].textContent, /Ваш ход/);
  assert.match(rows()[0].textContent, /Поколение 4/);
  assert.match(rows()[0].textContent, /<b>Chris<\/b>/);
  assert.equal(rows()[0].querySelector('b'), null);
  find('[data-mode="vp"]').click();
  assert.equal(window.location.hash, '');
  assert.equal(find('#myGames').hidden, true);
  assert.equal(find('.rating-only').style.display, '');
  assert.equal(rows().length, 0);
});

test('blocks foreign links, non-player links and duplicates before requesting data', async (t) => {
  const {window, requests, find, add} = await openPage(t, ['p1'], '#my-games');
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
  assert.match(find('#myGamesError').textContent, /нет доступа/);
  assert.equal(window.localStorage.getItem(key), '["p1"]');
});

test('keeps unavailable links removable, refreshes turn order and removes the selected link only', async (t) => {
  const {window, statuses, find, rows} = await openPage(t, ['p404', 'p3', 'p1', 'p2'], '#my-games');
  assert.deepEqual(rows().map((row) => row.dataset.status), ['your-turn', 'waiting', 'over', 'unavailable']);
  assert.equal(rows()[3].querySelector('a'), null);
  assert.match(rows()[2].textContent, /Соло/);
  statuses.get('p1').status = 'your-turn';
  find('#myGamesRefresh').click();
  await flush();
  assert.equal(rows()[0].querySelector('a').href, origin + '/player?id=p1');
  rows()[3].querySelector('button').click();
  rows()[0].querySelector('button').click();
  assert.equal(window.localStorage.getItem(key), '["p3","p2"]');
  assert.equal(rows()[0].querySelector('a').href, origin + '/player?id=p2');
});

test('does not repopulate removed entries from late responses or send requests while hidden', async (t) => {
  const {window, requests, find, rows} = await openPage(t, ['p1'], '#my-games');
  Object.defineProperty(window.document, 'hidden', {value: true, configurable: true});
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  assert.equal(requests.length, 1);
  Object.defineProperty(window.document, 'hidden', {value: false});
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await flush();
  assert.equal(requests.length, 2);
  let resolve;
  window.fetch = () => new Promise((done) => {
    resolve = done;
  });
  find('#myGamesRefresh').click();
  rows()[0].querySelector('button').click();
  resolve({ok: true, json: async () => ({games: [{status: 'unavailable'}]})});
  await flush();
  assert.equal(window.localStorage.getItem(key), null);
  assert.equal(rows().length, 0);
});

test('keeps saved links through a network failure and recovers when the user retries', async (t) => {
  const {window, find, rows} = await openPage(t, ['p1'], '#my-games');
  const originalFetch = window.fetch;
  window.fetch = async () => ({ok: false});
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

test('handles a second tab removing a link and does not restore it during refresh', async (t) => {
  const {window, requests, rows, find} = await openPage(t, ['p1', 'p2'], '#my-games', 'en');
  assert.equal(find('#myGamesTab').textContent, 'My games');
  assert.match(rows()[0].textContent, /Your turn/);
  window.localStorage.setItem(key, '["p1"]');
  window.dispatchEvent(new window.StorageEvent('storage', {key}));
  await flush();
  assert.equal(rows().length, 1);
  assert.match(rows()[0].textContent, /Waiting for Bailey/);
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), {playerIds: ['p1']});
});

test('rejects corrupted storage and does not report success when storage is full', async (t) => {
  const {window, requests, find, rows, add} = await openPage(t, ['p1', 'https://other.example/player?id=p2'], '#my-games');
  assert.equal(requests.length, 0);
  assert.ok(find('#myGamesError').textContent);
  window.Storage.prototype.setItem = () => {
    throw new window.DOMException('Full', 'QuotaExceededError');
  };
  await add('/player?id=p2');
  assert.match(find('#myGamesError').textContent, /сохранить/);
  assert.equal(rows().length, 0);
  assert.equal(find('#myGamesLink').value, '/player?id=p2');
  find('[data-mode="place"]').click();
  assert.equal(find('#myGamesLink').value, '');
});

test('limits the saved list to 30 links without dropping the oldest game', async (t) => {
  const saved = Array.from({length: 30}, (_, i) => 'p' + i);
  const {window, requests, find, rows, add} = await openPage(t, saved, '#my-games');
  await add('/player?id=p900');
  assert.match(find('#myGamesError').textContent, /30/);
  assert.equal(requests.length, 1);
  assert.equal(rows().length, 30);
  assert.deepEqual(JSON.parse(window.localStorage.getItem(key)), saved);
});
