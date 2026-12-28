// Finds the TrendSwell app on this computer and talks to it.
//
// The app writes its port number to "addon-connection.json" in its data
// folder while it is running. Before the add-on sends its key anywhere, it
// asks that port to prove it is the real TrendSwell (only the real app can
// answer, see backend/services/addon.service.js). So the key is never sent
// to some other program that happens to use the same port.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REQUEST_TIMEOUT_MS = 10000;

export const MESSAGES = {
  notRunning:
    'TrendSwell is not open. Open the TrendSwell app on this computer, then ask again.',
  off:
    'The Claude add-on is switched off in TrendSwell. Open TrendSwell, go to "Claude add-on" and switch it on, then ask again.',
  keyWrong:
    'The add-on key does not match TrendSwell. In TrendSwell, open "Claude add-on" and make a new key. Then in Claude Desktop open Settings > Extensions > TrendSwell and paste the new key.',
  noKey:
    'No TrendSwell add-on key is set. In TrendSwell, open "Claude add-on", switch it on and copy the key. Then in Claude Desktop open Settings > Extensions > TrendSwell and paste it.',
  failed: 'TrendSwell could not complete the request. Please try again.',
  outdated:
    'This TrendSwell app is older than the add-on and cannot do this yet. Install the latest TrendSwell app, open it, then ask again.',
};

// The message is meant for the user; Claude passes it on.
export class AddonError extends Error {
  constructor(kind, message) {
    super(message || MESSAGES[kind] || MESSAGES.failed);
    this.kind = kind;
  }
}

// Where TrendSwell keeps its data: the installed app first, then a copy run
// from source. Mirrors Electron's folder and backend/utils/paths.js.
const dataFolders = () => {
  const home = os.homedir();
  const folders = [];
  if (process.env.TRENDSWELL_DATA_DIR) folders.push(process.env.TRENDSWELL_DATA_DIR);
  if (process.platform === 'darwin') {
    const base = path.join(home, 'Library', 'Application Support');
    folders.push(path.join(base, 'TrendSwell'), path.join(base, 'TrendSwell-source'));
  } else if (process.platform === 'win32') {
    const base = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    folders.push(path.join(base, 'TrendSwell'), path.join(base, 'TrendSwell-source'));
  } else {
    folders.push(
      path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'TrendSwell'),
      path.join(process.env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'TrendSwell-source')
    );
  }
  return folders;
};

const readPort = (folder) => {
  try {
    const info = JSON.parse(
      fs.readFileSync(path.join(folder, 'addon-connection.json'), 'utf8')
    );
    const port = Number(info?.port);
    if (info?.app === 'TrendSwell' && Number.isInteger(port) && port > 0 && port < 65536) {
      return port;
    }
  } catch (error) {
    // no file, or not readable: the app is not running from this folder
  }
  return null;
};

const fetchJson = async (url, headers = {}, { method = 'GET', body: sent } = {}) => {
  const response = await fetch(url, {
    method,
    headers: sent === undefined ? headers : { ...headers, 'content-type': 'application/json' },
    body: sent === undefined ? undefined : JSON.stringify(sent),
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  let body = null;
  try {
    body = await response.json();
  } catch (error) {
    body = null;
  }
  return { status: response.status, body };
};

const expectedProof = (key, nonce) =>
  crypto
    .createHmac('sha256', crypto.createHash('sha256').update(key, 'utf8').digest())
    .update(`trendswell-addon-hello:${nonce}`)
    .digest('hex');

const sameText = (a, b) =>
  typeof a === 'string' &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Claude Desktop passes the key in; an unset setting can arrive as the
// literal placeholder text.
export const readKey = () => {
  const key = (process.env.TRENDSWELL_ADDON_KEY || '').trim();
  return key && !key.startsWith('${') ? key : null;
};

// Returns the address of a TrendSwell app that proved it is real.
const findApp = async (key) => {
  let problem = 'notRunning';
  for (const folder of dataFolders()) {
    const port = readPort(folder);
    if (port) {
      const base = `http://127.0.0.1:${port}`;
      const nonce = crypto.randomBytes(24).toString('base64url');
      try {
        // eslint-disable-next-line no-await-in-loop
        const { status, body } = await fetchJson(`${base}/api/addon/hello?nonce=${nonce}`);
        if (status === 200 && body?.app === 'TrendSwell') {
          if (!body.enabled) {
            if (problem === 'notRunning') problem = 'off';
          } else if (sameText(body.proof, expectedProof(key, nonce))) {
            return base;
          } else {
            problem = 'keyWrong';
          }
        }
      } catch (error) {
        // nothing answering on that port: an old file from a closed app
      }
    }
  }
  throw new AddonError(problem);
};

// Calls one of the add-on routes, e.g. callApp('/locations?query=paris') or
// callApp('/searches', { method: 'POST', body: {...} }).
export const callApp = async (route, options = {}) => {
  const key = readKey();
  if (!key) throw new AddonError('noKey');
  const base = await findApp(key);
  let answer;
  try {
    answer = await fetchJson(
      `${base}/api/addon${route}`,
      { authorization: `Bearer ${key}` },
      options
    );
  } catch (error) {
    throw new AddonError('notRunning');
  }
  const { status, body } = answer;
  if (status === 200 || status === 202) return body;
  if (status === 401) throw new AddonError('keyWrong');
  if (status === 403 && body?.code === 'ADDON_OFF') throw new AddonError('off');
  // the app's catch-all answer for a route it does not have
  if (status === 404 && body?.message === 'Not found') throw new AddonError('outdated');
  throw new AddonError(
    'failed',
    typeof body?.message === 'string' ? `TrendSwell: ${body.message}` : MESSAGES.failed
  );
};

export const getFromApp = (route) => callApp(route);
export const postToApp = (route, body) => callApp(route, { method: 'POST', body });
