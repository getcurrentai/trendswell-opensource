# Security

TrendSwell runs on your computer and holds API keys that can spend your
money, so this is what it does to protect them, and what it cannot do.

## What is protected, and how

**API keys at rest.** Keys are encrypted with AES-256-GCM (Node's built-in
`crypto`, a fresh random IV for every value) before they are written to the
database file. Each encrypted value is tied to the field it belongs to, so a
value moved to another place in the database file cannot be decrypted there. The 32-byte encryption key is generated on your computer the
first time the app starts. It is not in this repository and is different for
every install.

- Desktop app: the encryption key is stored through Electron `safeStorage`,
  which uses the macOS Keychain or Windows DPAPI. Copying the data folder to
  another computer or user account does not reveal your keys.
- Running from source: the encryption key is a file (`secret.key`) in the
  data folder, readable only by your user account.

**Keys never come back.** After saving, the app only shows whether a key is
saved and its last four characters. Encryption and decryption happen only in
the backend. Keys, request bodies and decrypted values are never logged.

**The local server.** The app's pages talk to a small server on your own
computer.

- It listens on `127.0.0.1` only, so other devices on your network cannot
  reach it.
- Every API request must prove it knows a random token that is created each
  time the app starts. The server never hands this token out over the
  network. The desktop app places it directly into its own window; from
  source it is part of the link printed in the terminal. In both cases it
  ends up in a cookie that page scripts cannot read (`HttpOnly`,
  `SameSite=Strict`), and the pages themselves are only shown to a browser
  that holds it.
- Every API request must also carry a custom header, which browsers do not
  let a foreign page send.
- Requests whose `Host` or `Origin` is not the app itself are refused, and no
  cross-origin (CORS) permission is given. Together these stop a website open
  in your browser from using the local API (including "DNS rebinding").
- All input is validated; request size is limited to 1 MB.
- There is no raw SQL built from text anywhere in the code.

**Calls to outside services.** Each key is only sent to the fixed address of
the service it belongs to. Redirects are not followed, and settings such as
`OPENAI_BASE_URL` in your environment are ignored.

**The desktop window.** Context isolation on, Node integration off, sandbox
on, a strict Content Security Policy, no remote code. The Electron options
that would let the installed app be started as a general-purpose Node.js
program are switched off. Links to other sites
open in your normal browser.

**Webhooks.** You can add up to 10. Only `https://` addresses are accepted
(plain `http://` only for `localhost`/`127.0.0.1`). Redirects are not
followed. The addresses are stored encrypted, like the API keys. Your API
keys are never part of what is sent.

## What it cannot protect against

- **Malware or another person using your computer account.** Anything running
  as you can read your files. When running from source, that includes the
  encryption key file. The desktop app is stronger here because the operating
  system guards the key, but it is not a guarantee.
- **The services themselves.** Your keys are sent to OpenAI/OpenRouter,
  DataForSEO and RapidAPI when you search; their security is theirs.
- **Unsigned installers.** The desktop installers are not code-signed yet, so
  your computer cannot verify who built them. Download them only from this
  project's official Releases page, or build the app yourself from source.

Sensible habits: use API keys with spending limits, and revoke a key at its
provider if you think it leaked.

## Dependency audit (`npm audit`, December 2026)

What is left after removing unused packages and updating where possible,
and why each item does not affect a running TrendSwell:

- **Next.js 12** (frontend): reported issues concern the Next.js *server*
  (image optimisation, middleware, rewrites, caching). TrendSwell does not
  run that server. The frontend is exported to plain static files at build
  time and served by the small Express backend. `next dev` is only used by
  developers on their own machine. Moving to a newer Next.js is a possible
  future improvement.
- **PostCSS, glob, rimraf, tar and other build tools** (frontend and desktop
  development dependencies): used only while building, on files from this
  repository. They are not part of the app.
- **react-query → broadcast-channel**: an optional helper that TrendSwell
  does not use.
- **Prisma command-line tool** (backend development dependency): used to
  generate the database client while building. It is not shipped in the
  desktop app.

The backend's own runtime libraries (Express, Prisma client, axios, zod,
openai, dayjs, json2csv) have no open advisories at the time of writing.

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's
"Report a vulnerability" button on the repository's Security tab, so it can
be fixed before details are public.
