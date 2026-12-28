// End-to-end checks of the local server. Outside services (OpenAI,
// OpenRouter, DataForSEO, RapidAPI) are replaced by fakes, so the tests
// never use the network and never cost anything.
//
// Run with:  npm test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const axios = require('axios');
const { DatabaseSync } = require('node:sqlite');
const { startServer } = require('../server');

const SECRETS = {
  openai: 'test-openai-key-SECRET-1234',
  openrouter: 'test-openrouter-key-SECRET-5678',
  dataSeoUsername: 'person@example.com',
  dataSeoPassword: 'dfs-password-SECRET',
  rapidApiKey: 'rapid-test-SECRET-9012',
};

let running;
let dataDir;
const outsideCalls = [];
const real = { get: axios.get, post: axios.post, request: axios.request };

const isLocal = (url) => String(url).startsWith('http://127.0.0.1');

const monthly = () => {
  const rows = [];
  for (let i = 0; i < 36; i += 1) {
    rows.push({ year: 2023 + Math.floor(i / 12), month: (i % 12) + 1, search_volume: 100 + i * 10 });
  }
  return rows;
};

const fakeOutside = (config) => {
  outsideCalls.push(config.url);
  if (config.url.includes('dataforseo.com') && config.url.endsWith('/status')) {
    return { status: 200, data: { tasks: [{ result: [{ last_year_in_monthly_searches: 2026, last_month_in_monthly_searches: 10 }] }] } };
  }
  if (config.url.includes('search_volume/live')) {
    const keywords = config.data[0].keywords;
    return {
      status: 200,
      data: {
        tasks: [{
          status_code: 20000,
          result: keywords.map((keyword, index) => ({
            keyword, search_volume: 1000 - index, competition: 'LOW', cpc: 1.5, monthly_searches: monthly(),
          })),
        }],
      },
    };
  }
  return { status: 200, data: { ok: true } };
};

const request = ({ method = 'GET', url, headers = {}, body, token = running.token }) =>
  new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port: running.port,
        path: url,
        method,
        headers: {
          ...(token ? { 'x-trendswell-token': token } : {}),
          ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let text = '';
        res.on('data', (chunk) => { text += chunk; });
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(text); } catch (error) { /* not json */ }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

test.before(async () => {
  axios.get = (url, config) => (isLocal(url) ? real.get(url, config) : Promise.resolve(fakeOutside({ url, ...config })));
  axios.post = (url, data, config) => (isLocal(url) ? real.post(url, data, config) : Promise.resolve(fakeOutside({ url, data, ...config })));
  axios.request = (config) => (isLocal(config.url) ? real.request(config) : Promise.resolve(fakeOutside(config)));

  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trendswell test '));
  running = await startServer({ dataDir, port: 0 });
});

test.after(async () => {
  await running.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('server listens on 127.0.0.1 only', () => {
  assert.equal(running.url, `http://127.0.0.1:${running.port}`);
});

test('API refuses requests without the launch token', async () => {
  const res = await request({ url: '/api/history', token: null });
  assert.equal(res.status, 401);
  const wrong = await request({ url: '/api/history', token: 'a'.repeat(64) });
  assert.equal(wrong.status, 401);
});

test('API refuses a foreign Host header (DNS rebinding)', async () => {
  const res = await request({ url: '/api/history', headers: { host: 'evil.example:80' } });
  assert.equal(res.status, 403);
});

test('API refuses requests from other websites', async () => {
  const byOrigin = await request({ url: '/api/history', headers: { origin: 'https://evil.example' } });
  assert.equal(byOrigin.status, 403);
  const byFetchSite = await request({ url: '/api/history', headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(byFetchSite.status, 403);
  assert.equal(byOrigin.headers['access-control-allow-origin'], undefined);
});

test('the launch token is never handed out over the network', async () => {
  // any local program could send this header, so the route must not exist
  const res = await request({ url: '/api/session', token: null, headers: { 'x-trendswell-client': '1' } });
  assert.equal(res.status, 404);
  assert.ok(!res.text.includes(running.token));
});

test('start link sets a cookie that scripts cannot read; pages need it', async () => {
  const locked = await request({ url: '/', token: null });
  assert.equal(locked.status, 401);
  assert.match(locked.text, /start link/);

  const wrong = await request({ url: `/open?k=${'a'.repeat(64)}`, token: null });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers['set-cookie'], undefined);

  const opened = await request({ url: `/open?k=${running.token}`, token: null });
  assert.equal(opened.status, 303);
  assert.equal(opened.headers.location, '/');
  const setCookie = opened.headers['set-cookie'][0];
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  const cookie = setCookie.split(';')[0];
  assert.equal(cookie, `${running.cookieName}=${running.token}`);

  // cookie + the custom header: allowed
  const ok = await request({ url: '/api/history', token: null, headers: { cookie, 'x-trendswell-client': '1' } });
  assert.equal(ok.status, 200);
  // cookie alone (what a plain link, image or form from another page sends): refused
  const noHeader = await request({ url: '/api/history', token: null, headers: { cookie } });
  assert.equal(noHeader.status, 401);
  // a page from another program on a different localhost port: refused
  const sameSite = await request({ url: '/api/history', token: null, headers: { cookie, 'x-trendswell-client': '1', 'sec-fetch-site': 'same-site' } });
  assert.equal(sameSite.status, 403);
  const otherPort = await request({ url: '/api/history', token: null, headers: { cookie, 'x-trendswell-client': '1', origin: 'http://127.0.0.1:1' } });
  assert.equal(otherPort.status, 403);
  // a cookie with the wrong value
  const badCookie = await request({ url: '/api/history', token: null, headers: { cookie: `${running.cookieName}=${'b'.repeat(64)}`, 'x-trendswell-client': '1' } });
  assert.equal(badCookie.status, 401);
});

test('odd tokens are refused cleanly, not with a server error', async () => {
  const res = await request({ url: '/api/history', token: `${'a'.repeat(63)}é` });
  assert.equal(res.status, 401);
});

test('frontend dev origin must be an address on this computer', () => {
  const { createSecurity, isValidDevOrigin } = require('../utils/security');
  ['null', '*', 'https://evil.example', 'http://localhost', 'http://localhost:3000/', 'http://localhost.evil.example:3000', 'http://192.168.1.5:3000'].forEach((bad) => {
    assert.equal(isValidDevOrigin(bad), false, bad);
    assert.throws(() => createSecurity({ getPort: () => 1, token: 'x', devOrigin: bad }));
  });
  assert.equal(isValidDevOrigin('http://localhost:3000'), true);
  assert.equal(isValidDevOrigin('http://127.0.0.1:3000'), true);
});

test('encrypted values are tied to their field and cannot be shortened', () => {
  const { encrypt, decrypt } = require('../utils/secrets');
  const stored = encrypt('sk-some-value', 'UserKeys.openaikey');
  assert.equal(decrypt(stored, 'UserKeys.openaikey'), 'sk-some-value');
  assert.throws(() => decrypt(stored, 'Webhook.url'));
  assert.throws(() => decrypt(stored, 'UserKeys.openrouterKey'));
  assert.throws(() => encrypt('x'));
  const [version, iv, tag, data] = stored.split(':');
  const shortTag = Buffer.from(tag, 'base64').subarray(0, 4).toString('base64');
  assert.throws(() => decrypt([version, iv, shortTag, data].join(':'), 'UserKeys.openaikey'));
  assert.throws(() => decrypt(`${stored}:extra`, 'UserKeys.openaikey'));
});

test('removed endpoints are gone', async () => {
  const urls = ['/api/auth/login', '/api/user/me', '/api/stripe/manage-subscription', '/api/trends', '/api/zap/results', '/api/admin/queues', '/api/search/is-premium', '/api/graph/download/all-trending-graphs', '/api/locations/import'];
  for (const url of urls) {
    // eslint-disable-next-line no-await-in-loop
    const res = await request({ method: url.endsWith('import') ? 'POST' : 'GET', url });
    assert.ok([400, 404].includes(res.status), `${url} -> ${res.status}`);
  }
});

test('locations and languages are bundled', async () => {
  const countries = await request({ url: '/api/locations' });
  assert.equal(countries.status, 200);
  assert.ok(countries.json.locations.length > 150);
  assert.ok(countries.json.locations.every((l) => l.locationType === 'Country'));

  const search = await request({ url: '/api/locations?searchText=united%20kingdom' });
  const uk = search.json.locations.find((l) => l.locationName === 'United Kingdom');
  assert.ok(uk);
  const languages = await request({ url: `/api/locations/languages?locationId=${uk.id}` });
  assert.deepEqual(languages.json.languages, ['English-en']);
});

test('a search is refused before any paid call when keys are missing', async () => {
  outsideCalls.length = 0;
  const res = await request({ url: '/api/current-ai/keyword-generation?searchText=desks&region=United%20States&language=English&languageCode=en&aiStrength=Basic' });
  assert.equal(res.status, 403);
  assert.equal(res.json.code, 'KEYS_REQUIRED');
  assert.equal(outsideCalls.length, 0);
});

test('keys are validated, saved encrypted and never returned', async () => {
  const incomplete = await request({
    method: 'POST', url: '/api/user-keys',
    body: { aiProvider: 'openai', openai: SECRETS.openai, dataSeoUsername: SECRETS.dataSeoUsername, dataSeoPassword: SECRETS.dataSeoPassword },
  });
  assert.equal(incomplete.status, 400);
  assert.match(incomplete.json.message, /long-tail keywords key/);

  const saved = await request({
    method: 'POST', url: '/api/user-keys',
    body: { aiProvider: 'openai', openai: SECRETS.openai, dataSeoUsername: SECRETS.dataSeoUsername, dataSeoPassword: SECRETS.dataSeoPassword, rapidApiKey: SECRETS.rapidApiKey },
  });
  assert.equal(saved.status, 200, saved.text);

  const read = await request({ url: '/api/user-keys' });
  assert.equal(read.status, 200);
  Object.values(SECRETS).forEach((secret) => {
    assert.ok(!read.text.includes(secret), 'a secret was returned to the frontend');
    assert.ok(!saved.text.includes(secret), 'a secret was echoed on save');
  });
  assert.equal(read.json.userKeys.openai.set, true);
  assert.equal(read.json.userKeys.openai.hint, '••••1234');
  assert.equal(read.json.userKeys.dataSeoPassword.hint, '••••');
  assert.deepEqual(read.json.userKeys.missing, []);

  // look at the database file itself
  const sqlite = new DatabaseSync(path.join(dataDir, 'trendswell.db'), { readOnly: true });
  const row = sqlite.prepare('SELECT * FROM "UserKeys"').get();
  sqlite.close();
  ['openaikey', 'dataSeoUsername', 'dataSeoPassword', 'rapidApiKey'].forEach((column) => {
    assert.match(row[column], /^v1:/);
  });
  const raw = fs.readFileSync(path.join(dataDir, 'trendswell.db')).toString('latin1')
    + (fs.existsSync(path.join(dataDir, 'trendswell.db-wal')) ? fs.readFileSync(path.join(dataDir, 'trendswell.db-wal')).toString('latin1') : '');
  Object.values(SECRETS).forEach((secret) => {
    assert.ok(!raw.includes(secret), 'a secret is readable in the database file');
  });
});

test('an empty field keeps the saved key; two saves never produce the same ciphertext', async () => {
  const sqliteBefore = new DatabaseSync(path.join(dataDir, 'trendswell.db'), { readOnly: true });
  const before = sqliteBefore.prepare('SELECT * FROM "UserKeys"').get();
  sqliteBefore.close();

  const res = await request({ method: 'POST', url: '/api/user-keys', body: { aiProvider: 'openai' } });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.userKeys.openai.hint, '••••1234');

  const sqliteAfter = new DatabaseSync(path.join(dataDir, 'trendswell.db'), { readOnly: true });
  const after = sqliteAfter.prepare('SELECT * FROM "UserKeys"').get();
  sqliteAfter.close();
  assert.notEqual(before.openaikey, after.openaikey); // fresh random IV each time
});

let historyId;

test('volume search saves results and they can be listed, sorted and searched', async () => {
  const res = await request({
    method: 'PATCH', url: '/api/search/data-op',
    body: {
      uniqueKeywords: ['standing desk', 'walking pad', 'Desk Mat', ' '],
      finalTagsWithoutInvalidChars: [{ keyword: 'standing desk', dummyTag: 'topic' }, { keyword: 'walking pad', dummyTag: 'long tail' }],
      searchText: 'standing desk', languageCode: 'en', locationName: 'United States', aiStrength: 'Basic', languageName: 'English', aiModel: 'gpt-4.1-mini',
    },
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.graphCreated, true);
  historyId = res.json.historyId;

  const list = await request({ url: '/api/history?skip=0&take=10' });
  assert.equal(list.json.count, 1);
  assert.equal(list.json.history[0].searchKeyword, 'standing desk');

  const graphs = await request({ method: 'POST', url: '/api/history/graph', body: { historyId, skip: 0, take: 30, orderBy: 'searchVolume', order: 'DESC' } });
  assert.equal(graphs.status, 200, graphs.text);
  assert.equal(graphs.json.totalGraphs, 3);
  assert.deepEqual(graphs.json.Graph.map((g) => g.keyword), ['standing desk', 'walking pad', 'Desk Mat']);
  assert.equal(graphs.json.Graph[0].MonthlySearches.length, 36);
  assert.equal(graphs.json.Graph[0].tagName, 'topic');
  assert.equal(graphs.json.Graph[0].pinned, true);

  const filtered = await request({ method: 'POST', url: '/api/history/graph', body: { historyId, search: 'DESK' } });
  assert.equal(filtered.json.totalGraphs, 2); // case-insensitive

  const detail = await request({ url: `/api/history/detail/${historyId}` });
  assert.equal(detail.json.history.id, historyId);
  assert.equal(detail.json.history.totalGraphs, 3);
});

test('SQL injection attempts are rejected or treated as plain text', async () => {
  const orderBy = await request({ method: 'POST', url: '/api/history/graph', body: { historyId, orderBy: 'id"; DROP TABLE "Graph"; --' } });
  assert.equal(orderBy.status, 400);
  const order = await request({ method: 'POST', url: '/api/history/graph', body: { historyId, order: 'ASC; DROP TABLE "Graph"' } });
  assert.equal(order.status, 400);
  const id = await request({ method: 'POST', url: '/api/history/graph', body: { historyId: '1 OR 1=1' } });
  assert.equal(id.status, 400);
  const search = await request({ method: 'POST', url: '/api/history/graph', body: { historyId, search: "%' OR '1'='1" } });
  assert.equal(search.status, 200);
  assert.equal(search.json.totalGraphs, 0);
  const still = await request({ method: 'POST', url: '/api/history/graph', body: { historyId } });
  assert.equal(still.json.totalGraphs, 3);
});

test('like, liked list and CSV downloads', async () => {
  const graphs = await request({ method: 'POST', url: '/api/history/graph', body: { historyId } });
  const graphId = graphs.json.Graph[0].id;

  const like = await request({ method: 'POST', url: `/api/like-unlike?graphId=${graphId}` });
  assert.equal(like.json.message, 'Liked successfully');
  const liked = await request({ url: '/api/like-unlike/all-likes' });
  assert.equal(liked.json.count, 1);

  const after = await request({ method: 'POST', url: '/api/history/graph', body: { historyId } });
  assert.equal(after.json.Graph.find((g) => g.id === graphId).Likes.length, 1);

  const csv = await request({ url: `/api/graph/download/${historyId}` });
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.equal(csv.text.trim().split('\n').length, 4);

  const likedCsv = await request({ url: '/api/graph/download/keywords-tracking' });
  assert.equal(likedCsv.text.trim().split('\n').length, 2);

  const unlike = await request({ method: 'POST', url: `/api/like-unlike?graphId=${graphId}` });
  assert.equal(unlike.json.message, 'unliked successfully');
});

test('webhooks: several addresses, address rules, tests, delivery after a search, limit', async () => {
  const received = [];
  const receiver = http.createServer((req, res) => {
    let text = '';
    req.on('data', (chunk) => { text += chunk; });
    req.on('end', () => {
      if (req.url === '/redirect') {
        res.writeHead(302, { location: '/hook' });
        return res.end();
      }
      received.push(JSON.parse(text));
      res.writeHead(200);
      return res.end('ok');
    });
  });
  await new Promise((resolve) => { receiver.listen(0, '127.0.0.1', resolve); });
  const hookPort = receiver.address().port;

  const hookUrl = (suffix = '') => `http://127.0.0.1:${hookPort}/hook${suffix}`;
  const add = (body) => request({ method: 'POST', url: '/api/webhooks', body });
  const search = (keyword) => request({
    method: 'PATCH', url: '/api/search/data-op',
    body: { uniqueKeywords: [keyword], searchText: keyword, languageCode: 'en', locationName: 'United States', aiStrength: 'Basic', languageName: 'English' },
  });
  const settle = () => new Promise((resolve) => { setTimeout(resolve, 300); });

  try {
    const empty = await request({ url: '/api/webhooks' });
    assert.deepEqual(empty.json.webhooks, []);
    assert.equal(empty.json.limit, 10);

    // address rules
    assert.equal((await add({ name: 'Bad', url: 'http://example.com/hook' })).status, 400);
    assert.equal((await add({ name: 'Bad', url: 'javascript:alert(1)' })).status, 400);
    assert.equal((await add({ name: 'Bad', url: 'https://user:pass@example.com/hook' })).status, 400);
    assert.equal((await add({ name: '', url: hookUrl() })).status, 400);

    // two webhooks, for two automations
    const first = await add({ name: 'Zapier', url: hookUrl('?to=zapier') });
    assert.equal(first.status, 200, first.text);
    const second = await add({ name: 'Make', url: hookUrl('?to=make') });
    assert.equal(second.status, 200, second.text);
    assert.equal(second.json.webhooks.length, 2);
    const firstId = first.json.webhook.id;
    const secondId = second.json.webhook.id;
    assert.notEqual(firstId, secondId);

    // the same address cannot be added twice
    const again = await add({ name: 'Copy', url: hookUrl('?to=zapier') });
    assert.equal(again.status, 400);
    assert.match(again.json.message, /already/);

    // a test goes to that one webhook only
    const tested = await request({ method: 'POST', url: `/api/webhooks/${firstId}/test` });
    assert.equal(tested.json.result.status, 'success');
    assert.equal(received.length, 1);
    assert.equal(received[0].test, true);
    assert.ok(received[0].data.length > 0);
    const byId = (list, id) => list.find((hook) => hook.id === id);
    assert.equal(byId(tested.json.webhooks, firstId).lastStatus, 'success');
    assert.equal(byId(tested.json.webhooks, secondId).lastStatus, null);

    // a finished search goes to every webhook that is switched on
    assert.equal((await search('treadmill desk')).status, 200);
    await settle();
    assert.equal(received.length, 3);
    assert.equal(received[1].test, false);
    assert.equal(received[1].search.searchKeyword, 'treadmill desk');
    assert.equal(received[2].data[0].keyword, 'treadmill desk');

    // one switched off: only the other receives
    const off = await request({ method: 'PATCH', url: `/api/webhooks/${secondId}`, body: { enabled: false } });
    assert.equal(off.status, 200, off.text);
    assert.equal(off.json.webhook.name, 'Make');
    await search('desk lamp');
    await settle();
    assert.equal(received.length, 4);

    // a broken address does not stop the others, or the search
    const broken = await add({ name: 'Broken', url: `http://127.0.0.1:${hookPort}/redirect` });
    const brokenId = broken.json.webhook.id;
    assert.equal((await search('monitor arm')).status, 200);
    await settle();
    assert.equal(received.length, 5);
    const afterBroken = await request({ url: '/api/webhooks' });
    assert.equal(byId(afterBroken.json.webhooks, brokenId).lastStatus, 'error');
    assert.match(byId(afterBroken.json.webhooks, brokenId).lastMessage, /redirect/);
    assert.equal(byId(afterBroken.json.webhooks, firstId).lastStatus, 'success');

    // redirects are not followed, and a failure is reported, not thrown
    const redirected = await request({ method: 'POST', url: `/api/webhooks/${brokenId}/test` });
    assert.equal(redirected.status, 200);
    assert.equal(redirected.json.result.status, 'error');
    assert.equal(received.length, 5);

    // rename and change the address; a new address clears the delivery record
    const renamed = await request({ method: 'PATCH', url: `/api/webhooks/${firstId}`, body: { name: 'Zapier ideas', url: hookUrl('?to=zapier2') } });
    assert.equal(renamed.json.webhook.name, 'Zapier ideas');
    assert.equal(renamed.json.webhook.lastStatus, null);
    const clash = await request({ method: 'PATCH', url: `/api/webhooks/${firstId}`, body: { url: hookUrl('?to=make') } });
    assert.equal(clash.status, 400);
    assert.equal((await request({ method: 'PATCH', url: `/api/webhooks/${firstId}`, body: {} })).status, 400);

    // remove one; unknown ids are handled
    const removed = await request({ method: 'DELETE', url: `/api/webhooks/${brokenId}` });
    assert.equal(removed.json.webhooks.length, 2);
    assert.equal((await request({ method: 'POST', url: `/api/webhooks/${brokenId}/test` })).status, 404);
    assert.equal((await request({ method: 'PATCH', url: '/api/webhooks/999999', body: { enabled: true } })).status, 404);
    assert.equal((await request({ method: 'DELETE', url: "/api/webhooks/1%20OR%201=1" })).status, 400);

    // no more than the limit
    for (let i = 0; i < 8; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      assert.equal((await add({ name: `Extra ${i}`, url: hookUrl(`?n=${i}`), enabled: false })).status, 200);
    }
    const tooMany = await add({ name: 'One too many', url: hookUrl('?n=last') });
    assert.equal(tooMany.status, 400);
    assert.match(tooMany.json.message, /up to 10/);

    // the addresses are stored encrypted
    const sqlite = new DatabaseSync(path.join(dataDir, 'trendswell.db'), { readOnly: true });
    const rows = sqlite.prepare('SELECT * FROM "Webhook"').all();
    sqlite.close();
    assert.equal(rows.length, 10);
    rows.forEach((row) => assert.match(row.url, /^v1:/));
  } finally {
    receiver.close();
  }
});

test('oversized and malformed requests are refused', async () => {
  const big = await request({ method: 'POST', url: '/api/webhooks', body: { name: 'Big', url: 'x'.repeat(2 * 1024 * 1024) } });
  assert.equal(big.status, 413);
  const badJson = await new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: running.port, path: '/api/webhooks', method: 'POST', headers: { 'content-type': 'application/json', 'x-trendswell-token': running.token } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject);
    req.end('{not json');
  });
  assert.equal(badJson, 400);
});

test('security headers are present', async () => {
  const res = await request({ url: '/api/session', token: null, headers: { 'x-trendswell-client': '1' } });
  assert.match(res.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('a key copied into the webhook column by tampering is not revealed', async () => {
  const sqlite = new DatabaseSync(path.join(dataDir, 'trendswell.db'));
  const keys = sqlite.prepare('SELECT * FROM "UserKeys"').get();
  assert.ok(keys && keys.openaikey, 'expected saved keys from the earlier tests');
  sqlite.prepare('DELETE FROM "Webhook"').run();
  sqlite.prepare('INSERT INTO "Webhook" ("id", "name", "url", "enabled", "updatedAt") VALUES (500, ?, ?, 1, ?)').run('Tampered', keys.openaikey, Date.now());
  sqlite.close();

  const res = await request({ url: '/api/webhooks' });
  assert.equal(res.status, 200);
  assert.equal(res.json.webhooks.length, 1);
  assert.equal(res.json.webhooks[0].url, null);
  assert.equal(res.json.webhooks[0].unreadable, true);
  assert.ok(!res.text.includes(SECRETS.openai));
  // nothing is sent anywhere, and it can still be removed
  const tested = await request({ method: 'POST', url: '/api/webhooks/500/test' });
  assert.equal(tested.json.result.sent, false);
  const removed = await request({ method: 'DELETE', url: '/api/webhooks/500' });
  assert.deepEqual(removed.json.webhooks, []);
});

test('a webhook saved by an earlier version is kept when the database is upgraded', () => {
  const { prepareDatabase } = require('../utils/migrate');
  const migrations = path.join(__dirname, '..', 'prisma', 'migrations');
  const file = path.join(dataDir, 'upgrade-check.db');
  // a database as the first version left it: only the first migration applied
  const old = new DatabaseSync(file);
  old.exec(fs.readFileSync(path.join(migrations, '0001_init', 'migration.sql'), 'utf8'));
  old.exec('CREATE TABLE "_app_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" TEXT NOT NULL)');
  old.prepare('INSERT INTO "_app_migrations" VALUES (?, ?)').run('0001_init', new Date().toISOString());
  old.prepare('INSERT INTO "Webhook" ("id", "url", "enabled", "lastStatus", "updatedAt") VALUES (1, ?, 0, ?, ?)').run('v1:old', 'success', Date.now());
  old.close();

  const { applied } = prepareDatabase(file);
  assert.deepEqual(applied, ['0002_many_webhooks', '0003_claude_addon', '0004_web_research']);

  const upgraded = new DatabaseSync(file);
  const rows = upgraded.prepare('SELECT * FROM "Webhook"').all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].url, 'v1:old');
  assert.equal(rows[0].name, 'My webhook');
  assert.equal(rows[0].enabled, 0);
  assert.equal(rows[0].lastStatus, 'success');
  // new rows now get their own id
  upgraded.prepare('INSERT INTO "Webhook" ("name", "url", "updatedAt") VALUES (?, ?, ?)').run('Second', 'v1:new', Date.now());
  assert.equal(upgraded.prepare('SELECT COUNT(*) AS "n" FROM "Webhook"').get().n, 2);
  upgraded.close();
});
