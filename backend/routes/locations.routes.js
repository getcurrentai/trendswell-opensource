const { z } = require('zod');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');
const { searchLocations } = require('../services/locations.service');

const router = require('express').Router();

// Countries by default; any kind of location once the user types something.
router.get(
  '/',
  validate({
    query: z.object({ searchText: z.string().trim().max(100).default('') }),
  }),
  async (req, res, next) => {
    try {
      const locations = await searchLocations(req.valid.query.searchText);
      return res.status(200).json({ locations });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  '/languages',
  validate({
    query: z.object({ locationId: z.coerce.number().int().positive() }),
  }),
  async (req, res, next) => {
    try {
      const location = await db().location.findUnique({
        where: { id: req.valid.query.locationId },
        select: { languages: true, locationName: true },
      });
      if (!location) {
        return res.status(404).json({ message: 'Location not found!' });
      }
      let languages = [];
      try {
        languages = JSON.parse(location.languages);
      } catch (error) {
        languages = [];
      }
      return res
        .status(200)
        .json({ locationName: location.locationName, languages });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
