// Builds the Express app: security checks first, then the API, then the
// built frontend (plain static files).

const express = require('express');
const fs = require('fs');
const path = require('path');
const { createSecurity } = require('./utils/security');
const { logError } = require('./utils/log');

const { aiRouter, searchRouter } = require('./routes/search.routes');
const historyRoutes = require('./routes/history.routes');
const graphRoutes = require('./routes/graph.routes');
const likesRoutes = require('./routes/likes.routes');
const locationRoutes = require('./routes/locations.routes');
const userKeysRoutes = require('./routes/userkeys.routes');
const webhookRoutes = require('./routes/webhooks.routes');
const addonRoutes = require('./routes/addon.routes');

const createApp = ({ getPort, token, devOrigin, staticDir }) => {
  const security = createSecurity({ getPort, token, devOrigin });
  const app = express();

  app.disable('x-powered-by');
  app.use(security.securityHeaders);
  app.use(security.hostGuard);

  // ---- API -----------------------------------------------------------
  const api = express.Router();
  api.use(security.devCors);
  api.use(security.originGuard);
  api.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Works without the launch token, but only exists during frontend
  // development (see security.js).
  api.get('/session', security.sessionHandler);

  // The Claude Desktop add-on: its own key instead of the launch token,
  // and only the few routes in addon.routes.js.
  api.use('/addon', express.json({ limit: '100kb' }), addonRoutes.toolsRouter);
  // an add-on address this app does not have: say so, instead of falling
  // through to the launch-token check (which would look like a wrong key)
  api.use('/addon', (req, res) => res.status(404).json({ message: 'Not found' }));

  api.use(security.tokenGuard);
  api.use(express.json({ limit: '1mb' }));

  api.use('/current-ai', aiRouter);
  api.use('/search', searchRouter);
  api.use('/history', historyRoutes);
  api.use('/graph', graphRoutes);
  api.use('/like-unlike', likesRoutes);
  api.use('/locations', locationRoutes);
  api.use('/user-keys', userKeysRoutes);
  api.use('/webhooks', webhookRoutes);
  api.use('/claude-addon', addonRoutes.settingsRouter);

  api.use((req, res) => res.status(404).json({ message: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  api.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request is too large.' });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Request is not valid JSON.' });
    }
    if (err?.expose && err.status) {
      return res
        .status(err.status)
        .json({ message: err.message, ...(err.code ? { code: err.code } : {}) });
    }
    // Unexpected errors: log a short line, show nothing internal.
    logError(`${req.method} ${req.baseUrl}${req.path}`, err);
    return res
      .status(500)
      .json({ message: 'Something went wrong. Please try again.' });
  });

  app.use('/api', api);

  // ---- Frontend ------------------------------------------------------
  // the start link printed in the terminal (running from source)
  app.get('/open', security.originGuard, security.openHandler);

  app.use(security.pageGuard);

  if (staticDir && fs.existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        extensions: ['html'],
        index: 'index.html',
        setHeaders: (res, filePath) => {
          // hashed build files never change; pages should always be fresh
          if (filePath.includes(`${path.sep}_next${path.sep}static${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    const notFoundPage = path.join(staticDir, '404.html');
    app.use((req, res) => {
      if (fs.existsSync(notFoundPage)) {
        return res.status(404).sendFile(notFoundPage);
      }
      return res.status(404).send('Not found');
    });
  } else {
    app.use((req, res) =>
      res
        .status(404)
        .send('The TrendSwell frontend has not been built yet. See the README.')
    );
  }

  return app;
};

module.exports = { createApp };
