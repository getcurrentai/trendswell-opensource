// The user's own API keys.
//
// - Keys arrive in plain form over the local connection and are encrypted
//   here before they are stored.
// - Keys are NEVER sent back. The screen only learns which keys are saved,
//   plus a hint made of the last four characters.
// - To change a key the user types a new one; an empty field keeps the
//   saved value.

const { z } = require('zod');
const axios = require('axios');
const { db } = require('../utils/db');
const { validate } = require('../utils/validate');
const { encrypt, maskHint } = require('../utils/secrets');
const { logError } = require('../utils/log');
const {
  getDecryptedKeys,
  listMissingKeys,
} = require('../services/keys.service');

const router = require('express').Router();

const CHECK_TIMEOUT_MS = 15000;

const checkOpenAI = async (key, organization) => {
  try {
    await axios.get('https://api.openai.com/v1/models', {
      headers: {
        Authorization: `Bearer ${key}`,
        ...(organization ? { 'OpenAI-Organization': organization } : {}),
      },
      timeout: CHECK_TIMEOUT_MS,
      maxRedirects: 0,
    });
    return null;
  } catch (error) {
    logError('OpenAI key check failed', error);
    const status = error?.response?.status;
    if (status === 401 || status === 403) {
      return 'OpenAI did not accept this API key (or organization ID).';
    }
    return 'Could not reach OpenAI to check the key. Check your internet connection and try again.';
  }
};

const checkOpenRouter = async (key) => {
  try {
    await axios.get('https://openrouter.ai/api/v1/auth/key', {
      headers: { Authorization: `Bearer ${key}` },
      timeout: CHECK_TIMEOUT_MS,
      maxRedirects: 0,
    });
    return null;
  } catch (error) {
    logError('OpenRouter key check failed', error);
    const status = error?.response?.status;
    if (status === 401 || status === 403) {
      return 'OpenRouter did not accept this API key.';
    }
    return 'Could not reach OpenRouter to check the key. Check your internet connection and try again.';
  }
};

const checkDataForSeo = async (username, password) => {
  try {
    // a free status call; it does not use the user's credit
    const response = await axios.request({
      method: 'get',
      url: 'https://api.dataforseo.com/v3/keywords_data/google_ads/status',
      auth: { username, password },
      headers: { 'content-type': 'application/json' },
      timeout: CHECK_TIMEOUT_MS,
      maxRedirects: 0,
    });
    if (!response?.data?.tasks?.[0]?.result) {
      return 'DataForSEO did not accept this username and password.';
    }
    return null;
  } catch (error) {
    logError('DataForSEO check failed', error);
    const status = error?.response?.status;
    if (status === 401 || status === 403) {
      return 'DataForSEO did not accept this username and password.';
    }
    return 'Could not reach DataForSEO to check the login. Check your internet connection and try again.';
  }
};

// Uses one small request from the user's RapidAPI allowance.
const checkRapidApi = async (key) => {
  try {
    await axios.request({
      method: 'POST',
      url: 'https://web-search-autocomplete.p.rapidapi.com/autocomplete',
      headers: {
        'content-type': 'application/json',
        'X-RapidAPI-Key': key,
        'X-RapidAPI-Host': 'web-search-autocomplete.p.rapidapi.com',
      },
      data: { queries: ['test'], region: 'us', language: 'en', user_agent: 'desktop' },
      timeout: CHECK_TIMEOUT_MS,
      maxRedirects: 0,
    });
    return null;
  } catch (error) {
    logError('Long-tail key check failed', error);
    const status = error?.response?.status;
    if (status === 401 || status === 403) {
      return 'RapidAPI did not accept this key. Check the key and that you are subscribed to "Web Search Autocomplete".';
    }
    // Any other answer (rate limit, their server error) does not prove the
    // key is wrong, so it is accepted.
    return null;
  }
};

const describe = (keys) => ({
  aiProvider: keys?.aiProvider || 'openai',
  openai: { set: !!keys?.openai, hint: maskHint(keys?.openai) },
  // an organization ID is an identifier, not a secret
  openaiOrg: keys?.openaiOrg || '',
  openrouter: { set: !!keys?.openrouter, hint: maskHint(keys?.openrouter) },
  dataSeoUsername: {
    set: !!keys?.dataSeoUsername,
    hint: maskHint(keys?.dataSeoUsername),
  },
  dataSeoPassword: { set: !!keys?.dataSeoPassword, hint: keys?.dataSeoPassword ? '••••' : null },
  rapidApiKey: { set: !!keys?.rapidApiKey, hint: maskHint(keys?.rapidApiKey) },
  missing: listMissingKeys(keys),
});

router.get('/', async (req, res, next) => {
  try {
    const keys = await getDecryptedKeys();
    return res.status(200).json({ userKeys: describe(keys) });
  } catch (error) {
    return next(error);
  }
});

// keys and passwords are plain printable characters; anything else is a
// paste mistake (and must never end up inside a request header)
const secret = z
  .string()
  .trim()
  .max(500)
  .regex(/^[\x21-\x7E]*$/, 'This value contains spaces or unusual characters')
  .optional()
  .default('');

router.post(
  '/',
  validate({
    body: z.object({
      aiProvider: z.enum(['openai', 'openrouter']),
      openai: secret,
      openaiOrg: z
        .string()
        .trim()
        .regex(/^[\w-]{0,100}$/, 'Invalid organization ID')
        .optional(),
      openrouter: secret,
      dataSeoUsername: secret,
      dataSeoPassword: secret,
      rapidApiKey: secret,
    }),
  }),
  async (req, res, next) => {
    const input = req.valid.body;
    try {
      const saved = (await getDecryptedKeys()) || {};

      // a filled-in field replaces the saved value, an empty one keeps it
      const merged = {
        aiProvider: input.aiProvider,
        openai: input.openai || saved.openai || null,
        openaiOrg:
          input.openaiOrg !== undefined ? input.openaiOrg : saved.openaiOrg || '',
        openrouter: input.openrouter || saved.openrouter || null,
        dataSeoUsername: input.dataSeoUsername || saved.dataSeoUsername || null,
        dataSeoPassword: input.dataSeoPassword || saved.dataSeoPassword || null,
        rapidApiKey: input.rapidApiKey || saved.rapidApiKey || null,
      };

      const missing = listMissingKeys(merged);
      if (missing.length !== 0) {
        return res.status(400).json({
          message: `Still needed: ${missing.join(', ')}.`,
          errors: missing,
        });
      }

      // Check only what was typed in just now, against the real services.
      const problems = [];
      const orgChanged =
        input.openaiOrg !== undefined &&
        input.openaiOrg !== (saved.openaiOrg || '');
      if (merged.aiProvider === 'openai' && (input.openai || orgChanged)) {
        const problem = await checkOpenAI(merged.openai, merged.openaiOrg);
        if (problem) problems.push(problem);
      }
      if (merged.aiProvider === 'openrouter' && input.openrouter) {
        const problem = await checkOpenRouter(merged.openrouter);
        if (problem) problems.push(problem);
      }
      if (input.dataSeoUsername || input.dataSeoPassword) {
        const problem = await checkDataForSeo(
          merged.dataSeoUsername,
          merged.dataSeoPassword
        );
        if (problem) problems.push(problem);
      }
      if (input.rapidApiKey) {
        const problem = await checkRapidApi(merged.rapidApiKey);
        if (problem) problems.push(problem);
      }
      if (problems.length !== 0) {
        return res
          .status(400)
          .json({ message: problems.join(' '), errors: problems });
      }

      const data = {
        aiProvider: merged.aiProvider,
        openaikey: encrypt(merged.openai, 'UserKeys.openaikey'),
        openaiOrg: merged.openaiOrg || null,
        openrouterKey: encrypt(merged.openrouter, 'UserKeys.openrouterKey'),
        dataSeoUsername: encrypt(merged.dataSeoUsername, 'UserKeys.dataSeoUsername'),
        dataSeoPassword: encrypt(merged.dataSeoPassword, 'UserKeys.dataSeoPassword'),
        rapidApiKey: encrypt(merged.rapidApiKey, 'UserKeys.rapidApiKey'),
      };
      await db().userKeys.upsert({
        where: { id: 1 },
        update: data,
        create: { id: 1, ...data },
      });

      return res.status(200).json({
        message: 'Keys checked and saved.',
        userKeys: describe(merged),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// Removes every saved key from this computer.
router.delete('/', async (req, res, next) => {
  try {
    await db().userKeys.deleteMany({ where: { id: 1 } });
    return res
      .status(200)
      .json({ message: 'All saved keys were removed.', userKeys: describe(null) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
