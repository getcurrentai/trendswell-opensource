const { z } = require('zod');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');
const { getResearch } = require('../services/research.service');

const router = require('express').Router();

// Columns the results can be sorted by. Anything else is refused, so a
// request can never choose an arbitrary column.
const SORT_COLUMNS = [
  'competition',
  'createdAt',
  'cpc',
  'volumeGrowth',
  'searchVolume',
];

const id = z.coerce.number().int().positive();
const skip = z.coerce.number().int().min(0).max(1000000).default(0);

const withDefaultModel = (history) => ({
  ...history,
  ...(!history.aiModel
    ? { aiModel: history.aiStrength === 'Premium' ? 'gpt-4.1' : 'gpt-4.1-mini' }
    : {}),
});

router.get(
  '/',
  validate({
    query: z.object({
      skip,
      take: z.coerce.number().int().min(1).max(100).default(10),
    }),
  }),
  async (req, res, next) => {
    const { skip: from, take } = req.valid.query;
    try {
      const [count, histories] = await db().$transaction([
        db().history.count(),
        db().history.findMany({
          orderBy: { createdAt: 'desc' },
          skip: from,
          take,
          select: {
            id: true,
            aiStrength: true,
            description: true,
            aiModel: true,
            aiProvider: true,
            goal: true,
            region: true,
            searchKeyword: true,
            kind: true,
            createdAt: true,
          },
        }),
      ]);

      return res.status(200).json({
        history: histories.map(withDefaultModel),
        nextFrom: count > from + take ? from + take : false,
        count,
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  '/detail/:historyId',
  validate({ params: z.object({ historyId: id }) }),
  async (req, res, next) => {
    const { historyId } = req.valid.params;
    try {
      const history = await db().history.findUnique({
        where: { id: historyId },
      });
      if (!history) {
        return res.status(404).json({ message: 'History not found!' });
      }

      const [totalGraphs, trendingGraphs, graph] = await Promise.all([
        db().graph.count({ where: { historyId } }),
        db().graph.count({ where: { historyId, trending: true } }),
        db().graph.findFirst({
          where: { historyId, keyword: history.searchKeyword },
          include: { MonthlySearches: { orderBy: { id: 'asc' } } },
        }),
      ]);

      return res.status(200).json({
        history: { id: history.id, graph, totalGraphs, trendingGraphs },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Web research Claude saved through the add-on: queries, sources, keywords.
router.get(
  '/research/:historyId',
  validate({ params: z.object({ historyId: id }) }),
  async (req, res, next) => {
    try {
      const research = await getResearch(req.valid.params.historyId);
      if (!research) {
        return res.status(404).json({ message: 'Research not found!' });
      }
      return res.status(200).json({ research });
    } catch (error) {
      return next(error);
    }
  }
);

// Results of one search, one page at a time.
// This was the SQL-injection point in the hosted version. It now uses the
// Prisma query builder only: no SQL text is assembled anywhere.
router.post(
  '/graph',
  validate({
    body: z.object({
      historyId: id,
      skip,
      take: z.coerce.number().int().min(1).max(100).default(30),
      orderBy: z.enum(SORT_COLUMNS).default('createdAt'),
      order: z
        .string()
        .transform((value) => value.toLowerCase())
        .pipe(z.enum(['asc', 'desc']))
        .default('asc'),
      isTrending: z.boolean().optional(),
      search: z.string().max(200).optional(),
    }),
  }),
  async (req, res, next) => {
    const {
      historyId,
      skip: from,
      take,
      orderBy,
      order,
      isTrending,
      search,
    } = req.valid.body;

    try {
      const history = await db().history.findUnique({
        where: { id: historyId },
      });
      if (!history) {
        return res.status(404).json({ message: 'History not found!' });
      }

      const keywordFilter = search ? { keyword: { contains: search } } : {};

      const listWhere = isTrending
        ? {
            historyId,
            ...keywordFilter,
            OR: [{ trending: true }, { volumeGrowth: { gte: 500 } }],
          }
        : { historyId, ...keywordFilter };

      const [graphs, totalGraphs, trendingGraphs] = await Promise.all([
        db().graph.findMany({
          where: listWhere,
          orderBy: [{ [orderBy]: order }, { id: 'asc' }],
          skip: from,
          take,
          include: {
            MonthlySearches: {
              orderBy: { id: 'asc' },
              select: { id: true, month: true, searchVolume: true, year: true },
            },
            Like: { select: { id: true, graphId: true } },
          },
        }),
        db().graph.count({ where: listWhere }),
        db().graph.count({
          where: { historyId, trending: true, ...keywordFilter },
        }),
      ]);

      return res.status(200).json({
        ...withDefaultModel(history),
        Graph: graphs.map((graph) => ({ ...graph, Likes: graph.Like })),
        totalGraphs,
        trendingGraphs,
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
