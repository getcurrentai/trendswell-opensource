// Checks access for the Claude Desktop add-on: it is off by default, it
// needs its own key, the key is never stored or shown again, and the key
// opens only the add-on routes.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const { startServer } = require('../server');

let running;
let dataDir;

const request = ({ method = 'GET', url, headers = {}, token = running.token, addonKey }) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: running.port,
        path: url,
        method,
        headers: {
          ...(token ? { 'x-trendswell-token': token } : {}),
          ...(addonKey ? { authorization: `Bearer ${addonKey}` } : {}),
          ...headers,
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
    req.end();
  });

const proofFor = (key, nonce) =>
  crypto
    .createHmac('sha256', crypto.createHash('sha256').update(key).digest())
    .update(`trendswell-addon-hello:${nonce}`)
    .digest('hex');

test.before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trendswell addon test '));
  running = await startServer({ dataDir, port: 0 });
});

test.after(async () => {
  if (running) await running.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('the app tells the add-on its port, and nothing secret', () => {
  const file = path.join(dataDir, 'addon-connection.json');
  const info = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(info.app, 'TrendSwell');
  assert.equal(info.port, running.port);
  assert.deepEqual(Object.keys(info).sort(), ['app', 'pid', 'port']);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  }
});

test('the add-on is off by default', async () => {
  const hello = await request({ url: '/api/addon/hello?nonce=abcdefghijklmnop', token: null });
  assert.equal(hello.status, 200);
  assert.equal(hello.json.enabled, false);
  assert.equal(hello.json.proof, null);
  const tool = await request({ url: '/api/addon/locations?query=united', token: null, addonKey: `tsw_addon_${'a'.repeat(43)}` });
  assert.equal(tool.status, 403);
  assert.equal(tool.json.code, 'ADDON_OFF');
});

test('add-on settings need the app itself', async () => {
  const res = await request({ url: '/api/claude-addon', token: null });
  assert.equal(res.status, 401);
});

test('switching on gives a key once; only its fingerprint is stored', async () => {
  const on = await request({ method: 'POST', url: '/api/claude-addon/enable' });
  assert.equal(on.status, 200);
  const { key } = on.json;
  assert.match(key, /^tsw_addon_[A-Za-z0-9_-]{43}$/);
  assert.equal(on.json.addon.enabled, true);
  assert.equal(on.json.addon.keyHint, key.slice(-4));

  const status = await request({ url: '/api/claude-addon' });
  assert.ok(!status.text.includes(key));
  assert.equal(status.json.key, undefined);

  const sqlite = new DatabaseSync(path.join(dataDir, 'trendswell.db'), { readOnly: true });
  const row = sqlite.prepare('SELECT * FROM "AddonAccess"').get();
  sqlite.close();
  assert.equal(row.keyHash, crypto.createHash('sha256').update(key).digest('hex'));
  const raw = fs.readFileSync(path.join(dataDir, 'trendswell.db')).toString('latin1')
    + (fs.existsSync(path.join(dataDir, 'trendswell.db-wal')) ? fs.readFileSync(path.join(dataDir, 'trendswell.db-wal')).toString('latin1') : '');
  assert.ok(!raw.includes(key), 'the add-on key is readable in the database file');

  // the app proves it is the real TrendSwell, without revealing the key
  const nonce = crypto.randomBytes(16).toString('hex');
  const hello = await request({ url: `/api/addon/hello?nonce=${nonce}`, token: null });
  assert.equal(hello.json.enabled, true);
  assert.equal(hello.json.proof, proofFor(key, nonce));
  assert.equal((await request({ url: '/api/addon/hello?nonce=short', token: null })).status, 400);

  // the add-on tool works with the key alone
  const found = await request({ url: '/api/addon/locations?query=United%20States', token: null, addonKey: key });
  assert.equal(found.status, 200, found.text);
  assert.equal(found.json.locations[0].name, 'United States');
  assert.ok(found.json.locations.length <= 10);
  assert.ok(found.json.locations[0].languages.some((l) => l.code === 'en' && l.name === 'English'));

  // the key opens nothing else, and the launch token does not open the add-on routes
  assert.equal((await request({ url: '/api/user-keys', token: null, addonKey: key })).status, 401);
  assert.equal((await request({ url: '/api/user-keys', token: key })).status, 401);
  assert.equal((await request({ url: '/api/addon/locations?query=x', token: null, addonKey: running.token })).status, 401);
  assert.equal((await request({ url: '/api/addon/locations?query=x', token: null, addonKey: `tsw_addon_${'b'.repeat(43)}` })).status, 401);
  // a web page cannot use it either
  const fromSite = await request({ url: '/api/addon/locations?query=x', token: null, addonKey: key, headers: { origin: 'https://evil.example' } });
  assert.equal(fromSite.status, 403);

  // a new key replaces the old one at once
  const renewed = await request({ method: 'POST', url: '/api/claude-addon/new-key' });
  const newKey = renewed.json.key;
  assert.notEqual(newKey, key);
  assert.equal((await request({ url: '/api/addon/locations?query=x', token: null, addonKey: key })).status, 401);
  assert.equal((await request({ url: '/api/addon/locations?query=x', token: null, addonKey: newKey })).status, 200);

  // off and on again: the same key keeps working, and no new key is shown
  await request({ method: 'POST', url: '/api/claude-addon/disable' });
  const off = await request({ url: '/api/addon/locations?query=x', token: null, addonKey: newKey });
  assert.equal(off.json.code, 'ADDON_OFF');
  const again = await request({ method: 'POST', url: '/api/claude-addon/enable' });
  assert.equal(again.json.key, undefined);
  assert.equal((await request({ url: '/api/addon/locations?query=x', token: null, addonKey: newKey })).status, 200);
});

test('the port file is removed when the app closes', async () => {
  const file = path.join(dataDir, 'addon-connection.json');
  assert.ok(fs.existsSync(file));
  await running.close();
  running = null;
  assert.ok(!fs.existsSync(file));
});
