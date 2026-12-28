// Access for the Claude Desktop add-on.
//
// The add-on is off until the user switches it on in the app. Switching it
// on creates an add-on key, which is shown to the user once and pasted into
// Claude Desktop (which keeps it in the Keychain / Credential Manager).
// This app stores only a SHA-256 fingerprint of the key, so the key cannot be
// read back from the database. A new key replaces the old one at once.

const crypto = require('crypto');
const { db } = require('../utils/db');

const KEY_PREFIX = 'tsw_addon_';
const KEY_PATTERN = /^tsw_addon_[A-Za-z0-9_-]{43}$/;

const fingerprint = (key) =>
  crypto.createHash('sha256').update(String(key), 'utf8').digest('hex');

const createKey = () => `${KEY_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;

const getRow = () => db().addonAccess.findUnique({ where: { id: 1 } });

const getStatus = async () => {
  const row = await getRow();
  return {
    enabled: !!row?.enabled,
    hasKey: !!row?.keyHash,
    keyHint: row?.keyHint || null,
  };
};

const saveRow = (data) =>
  db().addonAccess.upsert({
    where: { id: 1 },
    update: data,
    create: { id: 1, ...data },
  });

// Returns the new key. This is the only time the key is ever available.
const makeNewKey = async ({ enable } = {}) => {
  const key = createKey();
  await saveRow({
    keyHash: fingerprint(key),
    keyHint: key.slice(-4),
    ...(enable ? { enabled: true } : {}),
  });
  return key;
};

// Switching on the first time also creates the key.
const enable = async () => {
  const row = await getRow();
  if (!row?.keyHash) return { key: await makeNewKey({ enable: true }) };
  await saveRow({ enabled: true });
  return { key: null };
};

const disable = async () => {
  await saveRow({ enabled: false });
};

// 'ok', 'off' or 'wrong'
const checkKey = async (sent) => {
  const row = await getRow();
  if (!row?.enabled || !row.keyHash) return 'off';
  if (typeof sent !== 'string' || !KEY_PATTERN.test(sent)) return 'wrong';
  const matches = crypto.timingSafeEqual(
    Buffer.from(fingerprint(sent), 'hex'),
    Buffer.from(row.keyHash, 'hex')
  );
  return matches ? 'ok' : 'wrong';
};

// Lets the add-on make sure it is talking to the real TrendSwell before it
// sends its key: only an app that holds the key's fingerprint can answer.
// The answer reveals nothing about the key.
const proveIdentity = async (nonce) => {
  const row = await getRow();
  if (!row?.enabled || !row.keyHash) return { enabled: false, proof: null };
  const proof = crypto
    .createHmac('sha256', Buffer.from(row.keyHash, 'hex'))
    .update(`trendswell-addon-hello:${nonce}`)
    .digest('hex');
  return { enabled: true, proof };
};

module.exports = {
  getStatus,
  enable,
  disable,
  makeNewKey,
  checkKey,
  proveIdentity,
  KEY_PATTERN,
};
