// TrendSwell desktop app.
//
// This is a thin wrapper: it starts the same local backend that
// `npm start` runs from source, then shows it in a window. Nothing here
// talks to the internet; searches go from the backend straight to the
// services the user has set up with their own keys.

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  safeStorage,
  session,
  shell,
} = require('electron');
const fs = require('fs');
const path = require('path');

const resourcePath = (...parts) =>
  app.isPackaged
    ? path.join(process.resourcesPath, ...parts)
    : path.join(__dirname, '..', ...parts);

const BACKEND_DIR = resourcePath('backend');
const WEB_DIR = app.isPackaged
  ? resourcePath('web')
  : resourcePath('frontend', 'out');

let mainWindow = null;
let running = null;

// ---- encryption key ------------------------------------------------------
// The key that protects the user's saved API keys is created on this
// computer at first launch. It is stored encrypted by the operating system
// (Keychain on macOS, DPAPI on Windows), so copying the app's data folder
// to another computer or user account does not reveal the keys.
const loadEncryptionKey = async (dataDir) => {
  // While developing (`npm run desktop`) the app runs inside the generic
  // "Electron" program. Using the operating system's secure storage from
  // there would create an entry that the real, installed app is then not
  // allowed to open. So development uses the same key file as `npm start`.
  if (!app.isPackaged) return undefined;

  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    // No secure storage on this system (not expected on Mac or Windows).
    // The user is told, then the backend falls back to a key file that
    // only the current user can read.
    await dialog.showMessageBox({
      type: 'warning',
      title: 'TrendSwell',
      message: 'Secure storage is not available on this computer',
      detail:
        'TrendSwell normally protects your saved API keys with your ' +
        'computer\'s secure storage. That is not available right now, so ' +
        'the keys will be protected by a key file in the TrendSwell data ' +
        'folder instead. Anyone who can read your user files could read it.',
      buttons: ['Continue'],
    });
    return undefined;
  }
  const { generateKey, KEY_BYTES } = require(path.join(
    BACKEND_DIR,
    'utils',
    'secrets.js'
  ));
  const file = path.join(dataDir, 'secret.key.enc');

  while (fs.existsSync(file)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
        fs.readFileSync(file)
      );
      const key = Buffer.from(result, 'base64');
      if (key.length === KEY_BYTES) {
        if (shouldReEncrypt) {
          // the operating system rotated its own key: store ours again
          fs.writeFileSync(
            file,
            // eslint-disable-next-line no-await-in-loop
            await safeStorage.encryptStringAsync(result),
            { mode: 0o600 }
          );
        }
        return key;
      }
    } catch (error) {
      // handled below
    }

    // The protected key could not be opened. The usual reason on a Mac is
    // that the Keychain question was answered with "Deny". Nothing is
    // thrown away unless the user chooses to.
    // eslint-disable-next-line no-await-in-loop
    const { response } = await dialog.showMessageBox({
      type: 'warning',
      title: 'TrendSwell',
      message: 'TrendSwell could not unlock your saved API keys',
      detail:
        'Your API keys are protected by your computer\'s secure storage ' +
        '(Keychain on Mac). TrendSwell was not allowed to open it.\n\n' +
        'Try again: you will be asked once more. On a Mac, enter your ' +
        'computer password and choose "Always Allow".\n\n' +
        'Start fresh: keep your search history, but forget the saved API ' +
        'keys and webhook. You will need to enter them again.',
      buttons: ['Try again', 'Start fresh', 'Quit'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (response === 2) {
      app.exit(0);
      return undefined;
    }
    if (response === 1) {
      fs.renameSync(file, `${file}.unreadable-${Date.now()}`);
    }
  }

  const key = generateKey();
  fs.writeFileSync(
    file,
    await safeStorage.encryptStringAsync(key.toString('base64')),
    { mode: 0o600 }
  );
  return key;
};

// ---- window --------------------------------------------------------------
const isAppUrl = (url) => {
  try {
    return new URL(url).origin === new URL(running.url).origin;
  } catch (error) {
    return false;
  }
};

// Links to other websites open in the user's normal browser, never in the app.
const openInBrowser = (url) => {
  try {
    const { protocol } = new URL(url);
    if (protocol === 'https:' || protocol === 'http:') {
      shell.openExternal(url);
    }
  } catch (error) {
    // not a valid address: ignore
  }
};

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'TrendSwell',
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isAppUrl(url)) openInBrowser(url);
    return { action: 'deny' };
  });

  const keepInsideApp = (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openInBrowser(url);
    }
  };
  mainWindow.webContents.on('will-navigate', keepInsideApp);
  mainWindow.webContents.on('will-redirect', keepInsideApp);

  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(running.url);
};

const buildMenu = () => {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]),
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'Open data folder',
          click: () => shell.openPath(app.getPath('userData')),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};

// ---- start-up ------------------------------------------------------------
const start = async () => {
  const dataDir = app.getPath('userData');
  fs.mkdirSync(dataDir, { recursive: true });

  const encryptionKey = await loadEncryptionKey(dataDir);
  const { startServer } = require(path.join(BACKEND_DIR, 'server.js'));
  running = await startServer({
    dataDir,
    port: 0, // any free port
    staticDir: WEB_DIR,
    encryptionKey,
  });

  // The app needs no camera, microphone, location, notifications, etc.
  // The one exception: writing to the clipboard, for the "Copy" buttons.
  const allowed = (permission) => permission === 'clipboard-sanitized-write';
  session.defaultSession.setPermissionRequestHandler((wc, permission, done) =>
    done(allowed(permission))
  );
  session.defaultSession.setPermissionCheckHandler((wc, permission) =>
    allowed(permission)
  );

  // Hand the launch token to the app window directly. It goes into the
  // window's own cookie store (not the user's browser), page scripts cannot
  // read it, and it is forgotten when the app closes. The server never
  // sends the token out over the network.
  await session.defaultSession.cookies.set({
    url: running.url,
    name: running.cookieName,
    value: running.token,
    httpOnly: true,
    sameSite: 'strict',
  });

  buildMenu();
  createWindow();
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() =>
    start().catch((error) => {
      dialog.showErrorBox(
        'TrendSwell could not start',
        `${error.message}\n\nIf this keeps happening, please report it on the project's GitHub page.`
      );
      app.quit();
    })
  );

  app.on('activate', () => {
    if (!mainWindow && running) createWindow();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  let closing = false;
  app.on('before-quit', (event) => {
    if (running && !closing) {
      closing = true;
      event.preventDefault();
      running
        .close()
        .catch(() => {})
        .finally(() => app.quit());
    }
  });
}
