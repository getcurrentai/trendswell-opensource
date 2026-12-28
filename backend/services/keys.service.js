// Reads the user's saved API keys for use inside the backend.
// Decrypted values never leave the backend and are never logged.

const { db } = require('../utils/db');
const { decrypt } = require('../utils/secrets');
const { logError } = require('../utils/log');
const { httpError } = require('../utils/errors');

// If the encryption key on this computer was lost or replaced, old values
// can no longer be read. They are then treated as "not saved", so the user
// is simply asked to enter them again.
const readSecret = (stored, column) => {
  try {
    return decrypt(stored, `UserKeys.${column}`);
  } catch (error) {
    logError('A saved key could not be read and must be entered again', {
      message: 'decryption failed',
    });
    return null;
  }
};

const getDecryptedKeys = async () => {
  const row = await db().userKeys.findUnique({ where: { id: 1 } });
  if (!row) return null;
  return {
    aiProvider: row.aiProvider === 'openrouter' ? 'openrouter' : 'openai',
    openai: readSecret(row.openaikey, 'openaikey'),
    openaiOrg: row.openaiOrg || null,
    openrouter: readSecret(row.openrouterKey, 'openrouterKey'),
    dataSeoUsername: readSecret(row.dataSeoUsername, 'dataSeoUsername'),
    dataSeoPassword: readSecret(row.dataSeoPassword, 'dataSeoPassword'),
    rapidApiKey: readSecret(row.rapidApiKey, 'rapidApiKey'),
  };
};

// Plain-language names of whatever is still missing for a search.
const listMissingKeys = (keys) => {
  const missing = [];
  if (!keys) {
    return [
      'AI provider key',
      'DataForSEO username and password',
      'long-tail keywords key',
    ];
  }
  if (keys.aiProvider === 'openrouter') {
    if (!keys.openrouter) missing.push('OpenRouter API key');
  } else if (!keys.openai) {
    missing.push('OpenAI API key');
  }
  if (!keys.dataSeoUsername || !keys.dataSeoPassword) {
    missing.push('DataForSEO username and password');
  }
  if (!keys.rapidApiKey) missing.push('long-tail keywords key');
  return missing;
};

// Called before any paid request is made, so a missing key never costs money.
const requireSearchKeys = async () => {
  const keys = await getDecryptedKeys();
  const missing = listMissingKeys(keys);
  if (missing.length !== 0) {
    if (missing.length === 1 && missing[0] === 'long-tail keywords key') {
      throw httpError(
        403,
        'The long-tail keywords key is required. Add it on the API Keys screen, then run the search again.',
        'LONG_TAIL_KEY_REQUIRED'
      );
    }
    throw httpError(
      403,
      `Before searching, add the following on the API Keys screen: ${missing.join(', ')}.`,
      'KEYS_REQUIRED'
    );
  }
  return keys;
};

module.exports = { getDecryptedKeys, listMissingKeys, requireSearchKeys };
