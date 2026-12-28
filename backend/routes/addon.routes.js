// Two routers:
//  - settingsRouter: the app's own "Claude add-on" screen (launch token)
//  - toolsRouter:    what the Claude Desktop add-on may use (add-on key)
//
// The add-on can only reach toolsRouter. It can look up locations, read
// Search History and save the web research Claude did itself. It uses no
// API keys, cannot see or change API keys, webhooks or settings, and cannot
// delete anything.

const { z } = require('zod');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');
const addon = require('../services/addon.service');
const research = require('../services/research.service');
const {
  searchLocations,
  parseLanguages,
} = require('../services/locations.service');

// ---- the app's settings screen --------------------------------------------
const settingsRouter = require('express').Router();

settingsRouter.get('/', async (req, res, next) => {
  try {
    return res.status(200).json({ addon: await addon.getStatus() });
  } catch (error) {
    return next(error);
  }
});

settingsRouter.post('/enable', async (req, res, next) => {
  try {
    const { key } = await addon.enable();
    return res
      .status(200)
      .json({ addon: await addon.getStatus(), ...(key ? { key } : {}) });
  } catch (error) {
    return next(error);
  }
});

settingsRouter.post('/disable', async (req, res, next) => {
  try {
    await addon.disable();
    return res.status(200).json({ addon: await addon.getStatus() });
  } catch (error) {
    return next(error);
  }
});

settingsRouter.post('/new-key', async (req, res, next) => {
  try {
    const key = await addon.makeNewKey();
    return res.status(200).json({ addon: await addon.getStatus(), key });
  } catch (error) {
    return next(error);
  }
});

// ---- the add-on -----------------------------------------------------------
const toolsRouter = require('express').Router();

// Works without the key (see proveIdentity).
toolsRouter.get(
  '/hello',
  validate({
    query: z.object({ nonce: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/) }),
  }),
  async (req, res, next) => {
    try {
      const { enabled, proof } = await addon.proveIdentity(req.valid.query.nonce);
      return res.status(200).json({ app: 'TrendSwell', enabled, proof });
    } catch (error) {
      return next(error);
    }
  }
);

const addonGuard = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const sent = header.startsWith('Bearer ') ? header.slice(7) : null;
    const result = await addon.checkKey(sent);
    if (result === 'ok') return next();
    if (result === 'off') {
      return res.status(403).json({
        code: 'ADDON_OFF',
        message: 'The Claude add-on is switched off in TrendSwell.',
      });
    }
    return res.status(401).json({
      code: 'ADDON_KEY_WRONG',
      message: 'The add-on key is not valid.',
    });
  } catch (error) {
    return next(error);
  }
};
toolsRouter.use(addonGuard);

toolsRouter.get(
  '/locations',
  validate({
    query: z.object({ query: z.string().trim().min(1).max(100) }),
  }),
  async (req, res, next) => {
    try {
      const found = await searchLocations(req.valid.query.query, {
        take: 10,
        withLanguages: true,
      });
      return res.status(200).json({
        locations: found.map((location) => ({
          name: location.locationName,
          type: location.locationType,
          country: location.countryIsoCode,
          languages: parseLanguages(location.languages),
        })),
      });
    } catch (error) {
      return next(error);
    }
  }
);

const shortText = (max) => z.string().trim().min(1).max(max);
// Research Claude did with its own web search. Free: no API keys are used;
// TrendSwell only stores it in Search History (and sends it to webhooks).
toolsRouter.post(
  '/research',
  validate({
    body: z.object({
      topic: shortText(300),
      summary: z.string().trim().max(5000).optional(),
      location: z.string().trim().max(200).optional(),
      queries: z.array(z.string().trim().max(500)).max(30).default([]),
      sources: z
        .array(
          z.object({
            url: z.string().trim().min(1).max(2000),
            title: z.string().trim().max(500).optional(),
            snippet: z.string().trim().max(2000).optional(),
            query: z.string().trim().max(500).optional(),
          })
        )
        .max(100)
        .default([]),
      keywords: z
        .array(
          z.object({
            keyword: z.string().trim().min(1).max(200),
            note: z.string().trim().max(500).optional(),
          })
        )
        .max(300)
        .default([]),
    }),
  }),
  async (req, res, next) => {
    try {
      const saved = await research.saveResearch(req.valid.body);
      return res.status(200).json({ saved });
    } catch (error) {
      return next(error);
    }
  }
);

// Search History: the latest searches, from the app and from Claude.
toolsRouter.get(
  '/history',
  validate({
    query: z.object({ take: z.coerce.number().int().min(1).max(50).default(10) }),
  }),
  async (req, res, next) => {
    try {
      const histories = await db().history.findMany({
        orderBy: { createdAt: 'desc' },
        take: req.valid.query.take,
        select: {
          id: true,
          searchKeyword: true,
          region: true,
          goal: true,
          kind: true,
          createdAt: true,
          _count: { select: { Graph: true, Sources: true, Keywords: true } },
        },
      });
      return res.status(200).json({
        searches: histories.map((history) => ({
          id: history.id,
          kind: history.kind,
          title: history.searchKeyword,
          location: history.region,
          source: history.goal === 'Claude' ? 'claude' : 'app',
          createdAt: history.createdAt,
          keywordCount: history.kind === 'web' ? history._count.Keywords : history._count.Graph,
          ...(history.kind === 'web' ? { sourceCount: history._count.Sources } : {}),
        })),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// The results of one search: the keywords, best first.
toolsRouter.get(
  '/history/:historyId',
  validate({
    params: z.object({ historyId: z.coerce.number().int().positive() }),
    query: z.object({
      take: z.coerce.number().int().min(1).max(100).default(25),
      sortBy: z.enum(['growth', 'volume']).default('growth'),
      trendingOnly: z.enum(['true', 'false']).default('false'),
    }),
  }),
  async (req, res, next) => {
    const { historyId } = req.valid.params;
    const { take, sortBy, trendingOnly } = req.valid.query;
    try {
      const history = await db().history.findUnique({ where: { id: historyId } });
      if (!history) {
        return res.status(404).json({ message: 'TrendSwell has no search with this number.' });
      }
      if (history.kind === 'web') {
        return res.status(200).json({ research: await research.getResearch(historyId) });
      }
      const where = trendingOnly === 'true' ? { historyId, trending: true } : { historyId };
      const [graphs, total, trending] = await Promise.all([
        db().graph.findMany({
          where,
          orderBy: [
            sortBy === 'volume' ? { searchVolume: 'desc' } : { volumeGrowth: 'desc' },
            { id: 'asc' },
          ],
          take,
          select: {
            keyword: true,
            searchVolume: true,
            volumeGrowth: true,
            competition: true,
            cpc: true,
            trending: true,
            tagName: true,
          },
        }),
        db().graph.count({ where: { historyId } }),
        db().graph.count({ where: { historyId, trending: true } }),
      ]);
      return res.status(200).json({
        search: {
          id: history.id,
          title: history.searchKeyword,
          location: history.region,
          source: history.goal === 'Claude' ? 'claude' : 'app',
          createdAt: history.createdAt,
          keywordCount: total,
          trendingCount: trending,
        },
        keywords: graphs.map((graph) => ({
          keyword: graph.keyword,
          searchVolume: graph.searchVolume,
          growthPercent:
            graph.volumeGrowth == null ? null : Math.round(graph.volumeGrowth * 10) / 10,
          competition: graph.competition,
          cpc: graph.cpc,
          trending: graph.trending,
          tag: graph.tagName,
        })),
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = { settingsRouter, toolsRouter };
