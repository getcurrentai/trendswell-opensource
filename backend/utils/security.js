// Protection for the local server.
//
// The server only listens on 127.0.0.1, but any website open in the user's
// browser can still try to send requests to http://127.0.0.1:<port>. Without
// the checks below a malicious page could start searches that spend the
// user's money, or change the key and webhook settings.
//
// 1. Host check    - stops "DNS rebinding", where a hostile domain is pointed
//                    at 127.0.0.1 to get around the browser's same-origin rule.
// 2. Origin check  - requests coming from another website are refused.
// 3. Launch token  - a random secret created each time the app starts. Every
//                    API request must prove it knows the token. The token is
//                    never handed out over the network:
//                      * desktop app: placed straight into the app window's
//                        own cookie store before the first page loads
//                      * from source: part of the link printed in the
//                        terminal; opening it stores the token in a cookie
//                        that page scripts cannot read
//                    So another program on this computer cannot simply ask
//                    the server for it.
// 4. Custom header - every API request must also carry a custom header.
//                    Browsers refuse to let a foreign page send one without a
//                    CORS permission that this server never gives.

const crypto = require('crypto');
const path = require('path');

const TOKEN_HEADER = 'x-trendswell-token';
const CLIENT_HEADER = 'x-trendswell-client';

// Only an address on this computer may be allowed as the frontend dev origin.
const DEV_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/;
const isValidDevOrigin = (value) =>
  typeof value === 'string' && DEV_ORIGIN_PATTERN.test(value);

const digest = (value) => crypto.createHash('sha256').update(value).digest();
// Compares two secrets without leaking, through timing, how much matched.
const sameSecret = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  crypto.timingSafeEqual(digest(a), digest(b));

const readCookie = (header, name) => {
  if (typeof header !== 'string') return null;
  const found = header
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return found ? found.slice(name.length + 1) : null;
};

const createSecurity = ({ getPort, token, devOrigin }) => {
  if (devOrigin && !isValidDevOrigin(devOrigin)) {
    throw new Error(
      'The frontend dev origin must look like http://localhost:3000 or http://127.0.0.1:3000'
    );
  }
  // cookies ignore the port, so the name carries it: two copies of the app
  // running at once do not overwrite each other's cookie
  const cookieName = () => `trendswell_${getPort()}`;
  const ownHosts = () => [`127.0.0.1:${getPort()}`, `localhost:${getPort()}`];
  const ownOrigins = () => ownHosts().map((host) => `http://${host}`);
  const isAllowedOrigin = (origin) =>
    ownOrigins().includes(origin) || (!!devOrigin && origin === devOrigin);

  const securityHeaders = (req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        // antd writes its styles into <style> tags at runtime
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "media-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; ')
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    next();
  };

  const hostGuard = (req, res, next) => {
    if (!ownHosts().includes(req.headers.host)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    return next();
  };

  // Only used while developing the frontend with `next dev` on another port.
  const devCors = (req, res, next) => {
    const { origin } = req.headers;
    if (devOrigin && origin === devOrigin) {
      res.setHeader('Access-Control-Allow-Origin', devOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Headers',
        `content-type, ${TOKEN_HEADER}, ${CLIENT_HEADER}`
      );
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE'
      );
      // the dev frontend is a different origin, so let it load API responses
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    return next();
  };

  const originGuard = (req, res, next) => {
    const { origin } = req.headers;
    if (origin) {
      if (!isAllowedOrigin(origin)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      return next();
    }
    // Browsers label every request with where it came from. Another site,
    // or another program's page on a different localhost port, is refused.
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && site !== 'none') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    return next();
  };

  const hasValidCookie = (req) =>
    sameSecret(readCookie(req.headers.cookie, cookieName()), token);

  const tokenGuard = (req, res, next) => {
    // 1. the cookie, plus the custom header that foreign pages cannot send
    if (hasValidCookie(req) && req.headers[CLIENT_HEADER] === '1') {
      return next();
    }
    // 2. the token in a header (frontend development, scripts and tests)
    if (sameSecret(req.headers[TOKEN_HEADER], token)) return next();
    return res.status(401).json({ message: 'Missing or invalid app token' });
  };

  // Frontend development only (`next dev` on another port cannot share the
  // cookie). Without a dev origin this route does not exist, so the token
  // is never sent over the network in normal use.
  const sessionHandler = (req, res) => {
    if (!devOrigin) return res.status(404).json({ message: 'Not found' });
    if (req.headers[CLIENT_HEADER] !== '1') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ token });
  };

  // From source: the link printed in the terminal lands here. It swaps the
  // token in the address for a cookie and moves on to the app.
  const openHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!sameSecret(req.query.k, token)) {
      return res.status(401).type('html').send(lockedPage);
    }
    res.setHeader(
      'Set-Cookie',
      `${cookieName()}=${token}; Path=/; HttpOnly; SameSite=Strict`
    );
    return res.redirect(303, '/');
  };

  // Pages are only shown to a browser that already holds the cookie.
  const pageGuard = (req, res, next) => {
    const isPage = !path.extname(req.path) || req.path.endsWith('.html');
    if (!isPage || hasValidCookie(req)) return next();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(401).type('html').send(lockedPage);
  };

  return {
    securityHeaders,
    hostGuard,
    devCors,
    originGuard,
    tokenGuard,
    sessionHandler,
    openHandler,
    pageGuard,
    cookieName,
  };
};

const lockedPage = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>TrendSwell</title>
<style>
  body { font-family: -apple-system, "Segoe UI", sans-serif; background: #f6f7f9; color: #1f2430; margin: 0; }
  main { max-width: 560px; margin: 14vh auto; padding: 32px; background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,.08); }
  h1 { font-size: 22px; margin: 0 0 12px; }
  p { line-height: 1.55; margin: 10px 0; }
  code { background: #f0f2f5; padding: 2px 6px; border-radius: 4px; }
</style>
</head>
<body>
<main>
  <h1>Open TrendSwell with its start link</h1>
  <p>TrendSwell is running, but this browser has not been let in yet.</p>
  <p>Look at the terminal window where you started TrendSwell. It printed a link that begins with <code>http://127.0.0.1</code> and ends with a long code. Open that link.</p>
  <p>A new link is made every time TrendSwell starts. This keeps other programs and websites on your computer from using your API keys.</p>
</main>
</body>
</html>`;

const createLaunchToken = () => crypto.randomBytes(32).toString('hex');

module.exports = {
  createSecurity,
  createLaunchToken,
  isValidDevOrigin,
  TOKEN_HEADER,
  CLIENT_HEADER,
};
