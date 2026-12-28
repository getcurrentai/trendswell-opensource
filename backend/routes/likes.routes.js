const { z } = require('zod');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');

const router = require('express').Router();

// Like or unlike a keyword graph
router.post(
  '/',
  validate({
    query: z.object({ graphId: z.coerce.number().int().positive() }),
  }),
  async (req, res, next) => {
    const { graphId } = req.valid.query;
    try {
      const graph = await db().graph.findUnique({
        where: { id: graphId },
        select: { id: true },
      });
      if (!graph) return res.status(404).json({ message: 'Graph not found!' });

      const like = await db().like.findUnique({ where: { graphId } });
      if (like) {
        await db().like.delete({ where: { id: like.id } });
      } else {
        await db().like.create({ data: { graphId } });
      }
      return res
        .status(200)
        .json({ message: like ? 'unliked successfully' : 'Liked successfully' });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  '/all-likes',
  validate({
    query: z.object({
      skip: z.coerce.number().int().min(0).max(1000000).default(0),
      take: z.coerce.number().int().min(1).max(100).default(10),
      search: z.string().max(200).default(''),
    }),
  }),
  async (req, res, next) => {
    const { skip, take, search } = req.valid.query;
    try {
      const where = {
        Like: { some: {} },
        ...(search ? { keyword: { contains: search } } : {}),
      };
      const [graphs, count] = await Promise.all([
        db().graph.findMany({
          where,
          orderBy: { id: 'desc' },
          include: {
            MonthlySearches: { orderBy: { id: 'asc' } },
            Like: { select: { id: true, graphId: true } },
          },
          skip,
          take,
        }),
        db().graph.count({ where }),
      ]);

      return res.status(200).json({
        graphs,
        nextFrom: count > take + skip ? take + skip : false,
        count,
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
