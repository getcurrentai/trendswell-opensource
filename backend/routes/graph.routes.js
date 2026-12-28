const { z } = require('zod');
const { Parser } = require('json2csv');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');

const router = require('express').Router();

const id = z.coerce.number().int().positive();

const CSV_FIELDS = {
  keyword: true,
  competition: true,
  searchVolume: true,
  cpc: true,
  trending: true,
  volumeGrowth: true,
};

// Spreadsheet programs run cells that start with = + - @ as formulas.
// The text comes from outside services, so such cells are made harmless.
const safeCell = (value) =>
  typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

const sendCsv = (res, rows) => {
  const csv = new Parser().parse(
    rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([name, value]) => [name, safeCell(value)])
      )
    )
  );
  res.header('Content-Type', 'text/csv; charset=utf-8');
  res.attachment('graphs.csv');
  return res.status(200).send(csv);
};

// Liked trends as CSV
router.get('/download/keywords-tracking', async (req, res, next) => {
  try {
    const graphs = await db().graph.findMany({
      where: { Like: { some: {} } },
      select: { ...CSV_FIELDS, tagName: true },
    });
    if (graphs.length === 0) {
      return res.status(400).json({ message: 'You have no liked trends yet!' });
    }
    return sendCsv(res, graphs);
  } catch (error) {
    return next(error);
  }
});

// All results of one search as CSV
router.get(
  '/download/:historyId',
  validate({ params: z.object({ historyId: id }) }),
  async (req, res, next) => {
    const { historyId } = req.valid.params;
    try {
      const history = await db().history.findUnique({
        where: { id: historyId },
        select: { id: true },
      });
      if (!history) {
        return res.status(404).json({ message: 'History not found!' });
      }
      const graphs = await db().graph.findMany({
        where: { historyId },
        select: CSV_FIELDS,
      });
      if (graphs.length === 0) {
        return res.status(400).json({ message: 'This search has no results.' });
      }
      return sendCsv(res, graphs);
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  '/:graphId',
  validate({ params: z.object({ graphId: id }) }),
  async (req, res, next) => {
    try {
      const graph = await db().graph.findUnique({
        where: { id: req.valid.params.graphId },
        include: { MonthlySearches: { orderBy: { id: 'asc' } } },
      });
      if (!graph) return res.status(404).json({ message: 'Graph not found!' });
      return res.status(200).json(graph);
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
