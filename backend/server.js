// Starts the TrendSwell local server.
//
// Used in two ways:
//   - by the desktop app (desktop/main.js calls startServer)
//   - directly, when running from source:  npm start

const fs = require('fs');
const path = require('path');
const http = require('http');
const { createApp } = require('./app');
const { prepareDatabase } = require('./utils/migrate');
const { initDb, closeDb } = require('./utils/db');
const { setEncryptionKey, loadOrCreateKeyFile } = require('./utils/secrets');
const { createLaunchToken } = require('./utils/security');
const { defaultDataDir } = require('./utils/paths');
const { logInfo } = require('./utils/log');

const HOST = '127.0.0.1'; // this computer only, never the network
const CONNECTION_FILE = 'addon-connection.json';

const writeConnectionFile = (file, port) => {
  try {
    fs.writeFileSync(
      file,
      JSON.stringify({ app: 'TrendSwell', port, pid: process.pid }),
      { mode: 0o600 }
    );
  } catch (error) {
    // the add-on then reports that the app is not running
  }
};

// Only removes the file if it is still ours (another copy of the app may
// have started since).
const removeConnectionFile = (file, port) => {
  try {
    const current = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (current.port === port && current.pid === process.pid) fs.rmSync(file);
  } catch (error) {
    // already gone
  }
};

const startServer = async ({
  dataDir,
  port = 0,
  staticDir,
  encryptionKey,
  devOrigin,
} = {}) => {
  if (!dataDir) throw new Error('dataDir is required');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

  setEncryptionKey(encryptionKey || loadOrCreateKeyFile(dataDir));

  const dbPath = path.join(dataDir, 'trendswell.db');
  const { applied, seeded } = prepareDatabase(dbPath);
  if (applied.length !== 0) logInfo(`database updated (${applied.join(', ')})`);
  if (seeded) logInfo(`loaded ${seeded} locations`);
  initDb(dbPath);

  const token = createLaunchToken();
  let actualPort = port;
  const app = createApp({
    getPort: () => actualPort,
    token,
    devOrigin,
    staticDir,
  });

  const server = http.createServer(app);
  // searches can take a few minutes
  server.requestTimeout = 10 * 60 * 1000;

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, resolve);
  });
  actualPort = server.address().port;

  // Tells the Claude Desktop add-on which port the app is on. Holds no
  // secret: the add-on still needs its own key (see addon.service.js).
  const connectionFile = path.join(dataDir, CONNECTION_FILE);
  writeConnectionFile(connectionFile, actualPort);

  const close = async () => {
    removeConnectionFile(connectionFile, actualPort);
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    await closeDb();
  };

  const url = `http://${HOST}:${actualPort}`;
  return {
    port: actualPort,
    url,
    // from source: the link to open in the browser (see security.js)
    openUrl: `${url}/open?k=${token}`,
    cookieName: `trendswell_${actualPort}`,
    token,
    dataDir,
    close,
  };
};

module.exports = { startServer };

// ---- run from source ---------------------------------------------------
if (require.main === module) {
  const port = Number(process.env.PORT) || 3050;
  // Only for frontend development: `npm run dev:backend`. Deliberately a
  // command-line flag and not an environment variable, so that a forgotten
  // setting in a shell profile can never open the API to another program.
  const devFlag = process.argv.find((arg) => arg.startsWith('--dev-origin='));
  const devOrigin = devFlag ? devFlag.slice('--dev-origin='.length) : undefined;

  startServer({
    dataDir: defaultDataDir(),
    port,
    staticDir: path.join(__dirname, '..', 'frontend', 'out'),
    devOrigin,
  })
    .then((running) => {
      logInfo('TrendSwell is running. Open this link in your browser:');
      logInfo('');
      logInfo(`    ${running.openUrl}`);
      logInfo('');
      logInfo('The link is new every time TrendSwell starts. Do not share it.');
      logInfo(`Your data is stored in: ${running.dataDir}`);
      if (devOrigin) {
        logInfo(
          `WARNING: development mode. Pages served from ${devOrigin} can use the API and your saved keys.`
        );
      }
      const stop = () => running.close().finally(() => process.exit(0));
      process.on('SIGINT', stop);
      process.on('SIGTERM', stop);
    })
    .catch((error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(
          `[trendswell] Port ${port} is already in use. Close the other program, or start with another port, for example: PORT=3051 npm start`
        );
      } else {
        console.error(`[trendswell] Could not start: ${error.message}`);
      }
      process.exit(1);
    });
}
