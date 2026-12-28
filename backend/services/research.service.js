// Web research that Claude did with its own web search and sent to
// TrendSwell through the add-on. No API keys are used and nothing is sent
// anywhere except to the user's own webhooks: TrendSwell only stores what
// Claude found, in Search History.

const { db } = require('../utils/db');
const { httpError } = require('../utils/errors');
const { deliverSearchResults } = require('./webhook.service');

const FROM_CLAUDE = 'Claude';

// Only ordinary web addresses are kept, so a saved link can never run code
// or open a local file when clicked.
const webAddress = (value) => {
  try {
    const url = new URL(String(value).trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch (error) {
    return null;
  }
};

const uniqueBy = (items, keyOf) => {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyOf(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Saves one piece of research and returns its Search History number.
const saveResearch = async ({ topic, summary, location, queries, sources, keywords }) => {
  const cleanQueries = uniqueBy(
    queries.map((query) => query.trim()).filter(Boolean),
    (query) => query.toLowerCase()
  );
  const cleanSources = uniqueBy(
    sources
      .map((source) => ({ ...source, url: webAddress(source.url) }))
      .filter((source) => source.url),
    (source) => source.url
  );
  const cleanKeywords = uniqueBy(
    keywords.map((item) => ({ keyword: item.keyword.trim(), note: item.note?.trim() || null }))
      .filter((item) => item.keyword),
    (item) => item.keyword.toLowerCase()
  );

  if (cleanQueries.length === 0 && cleanSources.length === 0 && cleanKeywords.length === 0) {
    throw httpError(
      400,
      'There is nothing to save: send at least one search query, web source or keyword.',
      'NOTHING_TO_SAVE'
    );
  }

  const history = await db().history.create({
    data: {
      kind: 'web',
      searchKeyword: topic,
      description: summary || null,
      region: location || null,
      goal: FROM_CLAUDE,
      aiProvider: 'claude',
      aiModel: 'Claude web search',
      Queries: {
        createMany: { data: cleanQueries.map((query, position) => ({ query, position })) },
      },
      Sources: {
        createMany: {
          data: cleanSources.map((source, position) => ({
            url: source.url,
            title: source.title?.trim() || '',
            snippet: source.snippet?.trim() || null,
            query: source.query?.trim() || null,
            position,
          })),
        },
      },
      Keywords: {
        createMany: {
          data: cleanKeywords.map((item, position) => ({ ...item, position })),
        },
      },
    },
  });

  // the user's webhooks get it like any finished search
  deliverSearchResults(history.id).catch(() => {});

  return {
    historyId: history.id,
    queryCount: cleanQueries.length,
    sourceCount: cleanSources.length,
    keywordCount: cleanKeywords.length,
    skippedSources: sources.length - cleanSources.length,
  };
};

// Everything saved for one piece of research, or null.
const getResearch = async (historyId) => {
  const history = await db().history.findUnique({
    where: { id: historyId },
    include: {
      Queries: { orderBy: { position: 'asc' } },
      Sources: { orderBy: { position: 'asc' } },
      Keywords: { orderBy: { position: 'asc' } },
    },
  });
  if (!history || history.kind !== 'web') return null;
  return {
    id: history.id,
    kind: 'web',
    topic: history.searchKeyword,
    summary: history.description,
    location: history.region,
    createdAt: history.createdAt,
    queries: history.Queries.map((item) => item.query),
    sources: history.Sources.map(({ url, title, snippet, query }) => ({ url, title, snippet, query })),
    keywords: history.Keywords.map(({ keyword, note }) => ({ keyword, note })),
  };
};

module.exports = { saveResearch, getResearch, webAddress };
