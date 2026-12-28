// Where TrendSwell keeps its data when it is run from source.
// (The desktop app uses Electron's own per-user data folder instead.)

const os = require('os');
const path = require('path');

const FOLDER = 'TrendSwell-source';

const defaultDataDir = () => {
  if (process.env.TRENDSWELL_DATA_DIR) {
    return path.resolve(process.env.TRENDSWELL_DATA_DIR);
  }
  const home = os.homedir();
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', FOLDER);
  }
  if (process.platform === 'win32') {
    return path.join(
      process.env.APPDATA || path.join(home, 'AppData', 'Roaming'),
      FOLDER
    );
  }
  return path.join(
    process.env.XDG_DATA_HOME || path.join(home, '.local', 'share'),
    FOLDER
  );
};

module.exports = { defaultDataDir };
