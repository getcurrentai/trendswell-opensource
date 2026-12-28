// Web research that Claude did itself and saved through the add-on: no API
// keys are needed, links are kept safe, it appears in Search History, and it
// is sent to the user's webhooks.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { startServer } = require('../server');

let running;
let dataDir;
let key;

const request = ({ method = 'GET', url, body, token, addonKey }) =>
  new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request(
      {
        host: '127.0.0.1',
        port: running.port,
        path: url,
        method,
        headers: {
          ...(token ? { 'x-trendswell-token': token } : {}),
          ...(addonKey ? { authorization: `Bearer ${addonKey}` } : {}),
          ...(payload ? { 'content-type': 'application/json' } : {}),
        },
      },
      (res) => {
        let text = '';
        res.on('data', (chunk) => { text += chunk; });
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(text); } catch (error) { /* not json */ }
          resolve({ status: res.statusCode, text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
const app = (options) => request({ ...options, token: running.token });
const addon = (options) => request({ ...options, addonKey: key });

const research = {
  topic: 'motorbike accessories in Lahore',
  summary: 'Helmets and phone mounts are the most discussed accessories.',
  location: 'Lahore, Pakistan',
  queries: ['best bike helmets lahore', 'motorbike accessories pakistan 2026', 'best bike helmets lahore'],
  sources: [
    { url: 'https://example.com/helmets', title: 'Best helmets', snippet: 'Top 10 helmets', query: 'best bike helmets lahore' },
    { url: 'https://example.com/helmets', title: 'duplicate' },
    { url: 'javascript:alert(1)', title: 'bad' },
    { url: 'file:///C:/Windows/win.ini', title: 'bad' },
    { url: 'https://user:pass@example.com/x', title: 'bad' },
    { url: 'not a url', title: 'bad' },
  ],
  keywords: [
    { keyword: 'bike helmet', note: 'most searched' },
    { keyword: 'Bike Helmet' },
    { keyword: 'phone mount' },
  ],
};

test.before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trendswell research test '));
  running = await startServer({ dataDir, port: 0 });
  key = (await app({ method: 'POST', url: '/api/claude-addon/enable' })).json.key;
});

test.after(async () => {
  if (running) await running.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('saving research needs the add-on key, and no API keys', async () => {
  assert.equal((await request({ method: 'POST', url: '/api/addon/research', body: research })).status, 401);
  assert.equal((await request({ method: 'POST', url: '/api/addon/research', body: research, addonKey: running.token })).status, 401);
  // no API keys are saved in this app, yet saving works
  const keys = await app({ url: '/api/user-keys' });
  assert.ok(keys.json.userKeys.missing.length > 0);
  const saved = await addon({ method: 'POST', url: '/api/addon/research', body: research });
  assert.equal(saved.status, 200, saved.text);
  assert.deepEqual(saved.json.saved, {
    historyId: saved.json.saved.historyId,
    queryCount: 2,
    sourceCount: 1,
    keywordCount: 2,
    skippedSources: 5,
  });
});

test('the old paid search routes are gone', async () => {
  for (const url of ['/api/addon/searches', '/api/addon/keyword-checks']) {
    // eslint-disable-next-line no-await-in-loop
    const res = await addon({ method: 'POST', url, body: {} });
    assert.equal(res.status, 404, url);
  }
});

test('research shows up in Search History and can be read back', async () => {
  const list = await app({ url: '/api/history' });
  const entry = list.json.history[0];
  assert.equal(entry.searchKeyword, 'motorbike accessories in Lahore');
  assert.equal(entry.kind, 'web');
  assert.equal(entry.goal, 'Claude');

  const page = await app({ url: `/api/history/research/${entry.id}` });
  assert.equal(page.status, 200, page.text);
  assert.deepEqual(page.json.research.queries, ['best bike helmets lahore', 'motorbike accessories pakistan 2026']);
  assert.deepEqual(page.json.research.sources.map((s) => s.url), ['https://example.com/helmets']);
  assert.equal(page.json.research.summary, research.summary);
  assert.deepEqual(page.json.research.keywords.map((k) => k.keyword), ['bike helmet', 'phone mount']);

  // the results screen learns it is research, not a keyword search
  const graph = await app({ method: 'POST', url: '/api/history/graph', body: { historyId: entry.id } });
  assert.equal(graph.json.kind, 'web');
  assert.equal(graph.json.totalGraphs, 0);

  // Claude can read it too
  const fromClaude = await addon({ url: '/api/addon/history?take=5' });
  assert.equal(fromClaude.json.searches[0].kind, 'web');
  assert.equal(fromClaude.json.searches[0].sourceCount, 1);
  const detail = await addon({ url: `/api/addon/history/${entry.id}` });
  assert.equal(detail.json.research.topic, research.topic);

  // a keyword search is not mistaken for research
  assert.equal((await app({ url: '/api/history/research/999999' })).status, 404);
});

test('empty or invalid research is refused', async () => {
  const empty = await addon({ method: 'POST', url: '/api/addon/research', body: { topic: 'x', sources: [{ url: 'javascript:1' }] } });
  assert.equal(empty.status, 400);
  assert.equal(empty.json.code, 'NOTHING_TO_SAVE');
  const noTopic = await addon({ method: 'POST', url: '/api/addon/research', body: { queries: ['a'] } });
  assert.equal(noTopic.status, 400);
});

test('research is sent to the webhooks', async () => {
  let received;
  const gotIt = new Promise((resolve) => {
    const hookServer = http.createServer((req, res) => {
      let text = '';
      req.on('data', (chunk) => { text += chunk; });
      req.on('end', () => {
        received = JSON.parse(text);
        res.end('ok');
        hookServer.close();
        resolve();
      });
    });
    hookServer.listen(0, '127.0.0.1', async () => {
      const hookUrl = `http://127.0.0.1:${hookServer.address().port}/hook`;
      const added = await app({ method: 'POST', url: '/api/webhooks', body: { name: 'test', url: hookUrl } });
      assert.equal(added.status, 200, added.text);
      await addon({ method: 'POST', url: '/api/addon/research', body: { topic: 'e-bikes', queries: ['e-bike prices'] } });
    });
  });
  await gotIt;
  assert.equal(received.search.kind, 'web');
  assert.equal(received.search.source, 'claude');
  assert.equal(received.search.searchKeyword, 'e-bikes');
  assert.deepEqual(received.research.queries, ['e-bike prices']);
  assert.deepEqual(received.data, []);
});
