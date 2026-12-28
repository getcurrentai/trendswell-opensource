// Sends finished search results to the user's webhooks (Zapier, Make, n8n or
// anything else that accepts a POST). The user can add several, for example
// one per automation.

const axios = require('axios');
const dayjs = require('dayjs');
const { db } = require('../utils/db');
const { encrypt, decrypt } = require('../utils/secrets');
const { httpError } = require('../utils/errors');
const { logError } = require('../utils/log');

const WEBHOOK_TIMEOUT_MS = 15000;
const WEBHOOK_MAX_REPLY_BYTES = 64 * 1024;
const URL_FIELD = 'Webhook.url';
const MAX_WEBHOOKS = 10;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

// https:// anywhere, http:// only for this computer (n8n running locally).
const parseWebhookUrl = (value) => {
  let url;
  try {
    url = new URL(String(value).trim());
  } catch (error) {
    throw httpError(400, 'That does not look like a valid web address.');
  }
  if (url.username || url.password) {
    throw httpError(400, 'Webhook addresses with a username or password in them are not supported.');
  }
  if (url.protocol === 'https:') return url.toString();
  if (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname)) {
    return url.toString();
  }
  throw httpError(
    400,
    'The webhook address must start with https://. Plain http:// is only allowed for localhost or 127.0.0.1.'
  );
};

// What the screen gets to see for one saved webhook.
const present = (row) => {
  let url = null;
  try {
    // checked again after reading: only a real webhook address is ever
    // used or shown, whatever is in the database file
    url = parseWebhookUrl(decrypt(row.url, URL_FIELD));
  } catch (error) {
    // the encryption key changed: this one has to be removed and added again
  }
  return {
    id: row.id,
    name: row.name || 'Webhook',
    url,
    unreadable: url === null,
    enabled: row.enabled,
    lastStatus: row.lastStatus,
    lastMessage: row.lastMessage,
    lastAttemptAt: row.lastAttemptAt,
  };
};

const listWebhooks = async () => {
  const rows = await db().webhook.findMany({ orderBy: { id: 'asc' } });
  return rows.map(present);
};

const findWebhook = async (id) => {
  const row = await db().webhook.findUnique({ where: { id } });
  if (!row) throw httpError(404, 'That webhook no longer exists.');
  return row;
};

// The same address twice would send every search to it twice.
const refuseDuplicate = async (cleanUrl, exceptId) => {
  const others = (await listWebhooks()).filter((hook) => hook.id !== exceptId);
  if (others.some((hook) => hook.url === cleanUrl)) {
    throw httpError(400, 'This address is already in your list.');
  }
};

const createWebhook = async ({ name, url, enabled }) => {
  const cleanUrl = parseWebhookUrl(url);
  if ((await db().webhook.count()) >= MAX_WEBHOOKS) {
    throw httpError(
      400,
      `You can have up to ${MAX_WEBHOOKS} webhooks. Remove one before adding another.`
    );
  }
  await refuseDuplicate(cleanUrl);
  const row = await db().webhook.create({
    data: { name, url: encrypt(cleanUrl, URL_FIELD), enabled },
  });
  return present(row);
};

// Only the fields that were sent are changed.
const updateWebhook = async (id, { name, url, enabled }) => {
  const existing = present(await findWebhook(id));
  const data = {};
  if (name !== undefined) data.name = name;
  if (enabled !== undefined) data.enabled = enabled;
  if (url !== undefined) {
    const cleanUrl = parseWebhookUrl(url);
    if (cleanUrl !== existing.url) {
      await refuseDuplicate(cleanUrl, id);
      data.url = encrypt(cleanUrl, URL_FIELD);
      // a new address starts with a clean delivery record
      data.lastStatus = null;
      data.lastMessage = null;
      data.lastAttemptAt = null;
    }
  }
  const row = await db().webhook.update({ where: { id }, data });
  return present(row);
};

const deleteWebhook = async (id) => {
  await db().webhook.deleteMany({ where: { id } });
};

const describeFailure = (error) => {
  const status = error?.response?.status;
  if (status >= 300 && status < 400) {
    return `The address answered with a redirect (HTTP ${status}). Paste the final address instead.`;
  }
  if (status) return `The address answered with an error (HTTP ${status}).`;
  if (
    error?.code === 'ECONNABORTED' ||
    error?.code === 'ETIMEDOUT' ||
    error?.code === 'ERR_CANCELED'
  ) {
    return 'No answer within 15 seconds.';
  }
  if (error?.code === 'ENOTFOUND') return 'The address could not be found.';
  if (error?.code === 'ECONNREFUSED') return 'The connection was refused.';
  return 'The results could not be delivered.';
};

// Posts the payload to one webhook and records how it went. Never throws:
// a webhook problem must not turn a finished search into a failed one.
const deliver = async (hook, payload) => {
  if (!hook.url) {
    return {
      sent: false,
      status: 'error',
      message: 'This address can no longer be read. Remove it and add it again.',
    };
  }

  let status = 'success';
  let message = 'Delivered.';
  try {
    const response = await axios.post(hook.url, payload, {
      timeout: WEBHOOK_TIMEOUT_MS,
      // a hard stop as well, in case the other side answers very slowly
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      // the reply is not used, so a huge one is cut off
      maxContentLength: WEBHOOK_MAX_REPLY_BYTES,
      // do not follow redirects: results only go to the address the user typed
      maxRedirects: 0,
      validateStatus: (code) => code >= 200 && code < 300,
      headers: { 'Content-Type': 'application/json' },
    });
    message = `Delivered (HTTP ${response.status}).`;
  } catch (error) {
    status = 'error';
    message = describeFailure(error);
    // the URL itself can be a secret, so it is not logged
    logError('Webhook delivery failed', { message: error?.code || 'error', response: error?.response });
  }

  try {
    // updateMany: no error if the webhook was removed in the meantime
    await db().webhook.updateMany({
      where: { id: hook.id },
      data: { lastStatus: status, lastMessage: message, lastAttemptAt: new Date() },
    });
  } catch (error) {
    logError('Saving the webhook result failed', error);
  }
  return { sent: true, status, message };
};

const formatGraphs = (graphs) =>
  graphs.map((graph) => ({
    id: graph.id,
    keyword: graph.keyword,
    tagName: graph.tagName,
    searchVolume: graph.searchVolume,
    volumeGrowth: graph.volumeGrowth,
    competition: graph.competition,
    cpc: graph.cpc,
    trending: graph.trending,
    createdAt: dayjs(graph.createdAt).format('YYYY-MM-DD'),
  }));

// Runs after every finished search. Every webhook that is switched on gets
// the results; each is sent on its own, so one slow or broken address does
// not hold up the others.
const deliverSearchResults = async (historyId) => {
  try {
    const hooks = (await listWebhooks()).filter((hook) => hook.enabled);
    if (hooks.length === 0) return [];

    const history = await db().history.findUnique({
      where: { id: historyId },
      include: {
        Graph: true,
        Queries: { orderBy: { position: 'asc' } },
        Sources: { orderBy: { position: 'asc' } },
        Keywords: { orderBy: { position: 'asc' } },
      },
    });
    if (!history) return [];

    const isWeb = history.kind === 'web';
    const payload = {
      event: 'search.finished',
      test: false,
      search: {
        id: history.id,
        // "search": keyword volumes; "web": Claude's own web research
        kind: isWeb ? 'web' : 'search',
        searchKeyword: history.searchKeyword,
        region: history.region,
        aiProvider: history.aiProvider,
        aiModel: history.aiModel,
        // where the search was started: in the app, or from Claude
        source: history.goal === 'Claude' ? 'claude' : 'app',
        createdAt: dayjs(history.createdAt).format('YYYY-MM-DD'),
      },
      data: formatGraphs(history.Graph),
      ...(isWeb
        ? {
            research: {
              summary: history.description,
              queries: history.Queries.map((item) => item.query),
              sources: history.Sources.map(({ url, title, snippet, query }) => ({ url, title, snippet, query })),
              keywords: history.Keywords.map(({ keyword, note }) => ({ keyword, note })),
            },
          }
        : {}),
    };
    return await Promise.all(hooks.map((hook) => deliver(hook, payload)));
  } catch (error) {
    logError('Webhook after search failed', error);
    return [];
  }
};

const SAMPLE_GRAPHS = [
  { id: 1, keyword: 'standing desk', tagName: 'topic', searchVolume: 246000, volumeGrowth: 18.4, competition: 'HIGH', cpc: '1.92', trending: true },
  { id: 2, keyword: 'walking pad', tagName: 'topic', searchVolume: 165000, volumeGrowth: 212.7, competition: 'HIGH', cpc: '0.84', trending: true },
  { id: 3, keyword: 'standing desk for small spaces', tagName: 'long tail', searchVolume: 2900, volumeGrowth: 41.3, competition: 'MEDIUM', cpc: '1.15', trending: false },
];

const sendTest = async (id) => {
  const hook = present(await findWebhook(id));
  const today = dayjs().format('YYYY-MM-DD');
  return deliver(hook, {
    event: 'search.finished',
    test: true,
    search: {
      id: 0,
      kind: 'search',
      searchKeyword: 'home office furniture (sample)',
      region: 'United States',
      aiProvider: 'openai',
      aiModel: 'gpt-4.1-mini',
      source: 'app',
      createdAt: today,
    },
    data: SAMPLE_GRAPHS.map((graph) => ({ ...graph, createdAt: today })),
  });
};

module.exports = {
  parseWebhookUrl,
  listWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  deliverSearchResults,
  sendTest,
  MAX_WEBHOOKS,
};
