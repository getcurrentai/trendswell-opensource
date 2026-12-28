// A search has two steps, called one after the other by the search screen:
//   1. GET   /api/current-ai/keyword-generation  - AI keywords + long-tail keywords
//   2. PATCH /api/search/data-op                 - search volumes, save, webhook

const { z } = require('zod');
const { validate } = require('../utils/validate');
const { requireSearchKeys } = require('../services/keys.service');
const {
  generateKeywords,
  webSearchAutocomplete,
} = require('../services/ai.service');
const { runVolumeSearch } = require('../services/search.service');

const aiRouter = require('express').Router();
const searchRouter = require('express').Router();

const shortText = (max) => z.string().trim().min(1).max(max);
const stringList = (maxItems, maxLength) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === '') return [];
      return Array.isArray(value) ? value : [value];
    },
    z.array(z.string().max(maxLength)).max(maxItems)
  );
// the old frontend sent the text "false" when no model was chosen
const optionalModel = z.preprocess(
  (value) =>
    value === undefined || value === null || ['', 'false', 'undefined', 'null'].includes(String(value))
      ? undefined
      : value,
  z.string().trim().regex(/^[\w.:/-]{1,100}$/, 'Invalid model name').optional()
);
const aiStrength = z.enum(['Basic', 'Premium']);

const keywordQuery = z.object({
  searchText: shortText(1000),
  region: shortText(200),
  language: shortText(100),
  languageCode: z.string().trim().regex(/^[A-Za-z-]{2,10}$/, 'Invalid language code'),
  aiStrength,
  examples: stringList(3, 200),
  niches: stringList(2, 60),
  aiModel: optionalModel,
});

aiRouter.get(
  '/keyword-generation',
  validate({ query: keywordQuery }),
  async (req, res, next) => {
    const {
      searchText,
      region,
      language,
      languageCode,
      examples,
      niches,
      aiModel,
    } = req.valid.query;

    try {
      // Checks every key first, so nothing is spent if one is missing.
      const keys = await requireSearchKeys();

      const { content, model } = await generateKeywords({
        keys,
        searchText,
        examples,
        language,
        country: region,
        aiStrength: req.valid.query.aiStrength,
        aiModel,
      });

      const longTailKeywords = [];
      const cleanNiches = niches.map((n) => n.trim()).filter(Boolean);
      for (let i = 0; i < cleanNiches.length; i += 1) {
        // one after the other, to stay inside the service's rate limit
        // eslint-disable-next-line no-await-in-loop
        const response = await webSearchAutocomplete({
          rapidApiKey: keys.rapidApiKey,
          searchText: cleanNiches[i],
          region,
          languageCode,
        });
        longTailKeywords.push(response);
      }

      return res.status(200).json({
        keywords: content,
        longTailKeywords: longTailKeywords.length !== 0 ? longTailKeywords : null,
        languageCode,
        region,
        aiProvider: keys.aiProvider,
        aiModel: model,
        aiStrength: req.valid.query.aiStrength,
        languageName: language,
      });
    } catch (error) {
      return next(error);
    }
  }
);

const dataOpBody = z.object({
  uniqueKeywords: z.array(z.string().max(200)).min(1).max(5000),
  finalTagsWithoutInvalidChars: z
    .array(
      z.object({
        keyword: z.string().max(300).nullish(),
        dummyTag: z.string().max(50).nullish(),
      })
    )
    .max(10000)
    .default([]),
  searchText: shortText(1000),
  languageCode: z.string().trim().regex(/^[A-Za-z-]{2,10}$/, 'Invalid language code'),
  locationName: shortText(200),
  aiStrength,
  languageName: shortText(100),
  aiProvider: z.enum(['openai', 'openrouter']).optional(),
  aiModel: optionalModel,
});

searchRouter.patch(
  '/data-op',
  validate({ body: dataOpBody }),
  async (req, res, next) => {
    const body = req.valid.body;
    try {
      const keys = await requireSearchKeys();
      const saved = await runVolumeSearch({
        keys,
        keywords: body.uniqueKeywords,
        tags: body.finalTagsWithoutInvalidChars,
        searchText: body.searchText,
        languageCode: body.languageCode,
        languageName: body.languageName,
        locationName: body.locationName,
        aiStrength: body.aiStrength,
        aiProvider: keys.aiProvider,
        aiModel: body.aiModel,
      });
      return res
        .status(200)
        .json({ graphCreated: true, historyId: saved.historyId });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = { aiRouter, searchRouter };
