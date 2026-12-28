// Encryption for the user's API keys.
//
// - AES-256-GCM from Node's built-in crypto, with a fresh random IV per value.
// - The 32-byte key is created on this computer the first time the app runs.
//   It is never in the repository and never the same for two installs.
//   * Desktop app: the key is protected by the operating system's secure
//     storage (Electron safeStorage) and handed to the backend at start-up.
//   * Running from source: the key is kept in a file inside the app-data
//     folder (outside the repo), readable only by the current user.
// - Encryption and decryption happen only here, on the backend. The frontend
//   never sees a stored key again after it is saved.
// - Every value is tied to the place it is stored in (for example
//   "UserKeys.openaikey"). A value copied into another column of the
//   database by someone tampering with the file will not decrypt there.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

let key = null;

const setEncryptionKey = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length !== KEY_BYTES) {
    throw new Error('Encryption key must be 32 bytes');
  }
  key = buffer;
};

const requireKey = () => {
  if (!key) throw new Error('Encryption key is not loaded');
  return key;
};

const generateKey = () => crypto.randomBytes(KEY_BYTES);

// Used when running from source (no operating-system secure storage).
const loadOrCreateKeyFile = (dataDir) => {
  const file = path.join(dataDir, 'secret.key');
  if (fs.existsSync(file)) {
    const stored = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64');
    if (stored.length !== KEY_BYTES) {
      throw new Error(
        `The key file at ${file} is damaged. Saved API keys cannot be read.`
      );
    }
    return stored;
  }
  const fresh = generateKey();
  // "wx" fails instead of overwriting; 0o600 = only the current user can read.
  fs.writeFileSync(file, fresh.toString('base64'), { mode: 0o600, flag: 'wx' });
  try {
    fs.chmodSync(file, 0o600);
  } catch (error) {
    // Windows does not use these permission bits; the user profile folder
    // is already private to the account.
  }
  return fresh;
};

const requireField = (field) => {
  if (typeof field !== 'string' || field === '') {
    throw new Error('A field name is required to encrypt or decrypt');
  }
  return Buffer.from(field, 'utf8');
};

// `field` names where the value is stored, e.g. "UserKeys.openaikey".
const encrypt = (plainText, field) => {
  const boundTo = requireField(field);
  if (plainText === null || plainText === undefined || plainText === '') {
    return null;
  }
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', requireKey(), iv, {
    authTagLength: TAG_BYTES,
  });
  cipher.setAAD(boundTo);
  const encrypted = Buffer.concat([
    cipher.update(String(plainText), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString('base64'),
    tag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
};

const decrypt = (stored, field) => {
  const boundTo = requireField(field);
  if (!stored) return null;
  const parts = String(stored).split(':');
  const [version, ivText, tagText, encrypted] = parts;
  const iv = Buffer.from(ivText || '', 'base64');
  const tag = Buffer.from(tagText || '', 'base64');
  if (
    parts.length !== 4 ||
    version !== VERSION ||
    iv.length !== IV_BYTES ||
    tag.length !== TAG_BYTES
  ) {
    throw new Error('Stored value is not in the expected encrypted format');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', requireKey(), iv, {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(boundTo);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64')),
    decipher.final(),
  ]).toString('utf8');
};

// What the settings screen is allowed to show: the last four characters.
const maskHint = (plainText) => {
  if (!plainText) return null;
  const value = String(plainText);
  return value.length > 8 ? `••••${value.slice(-4)}` : '••••';
};

module.exports = {
  setEncryptionKey,
  generateKey,
  loadOrCreateKeyFile,
  encrypt,
  decrypt,
  maskHint,
  KEY_BYTES,
};
