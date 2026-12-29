// Installs whatever is still missing, so that every command works right after
// "git clone". It runs by itself before the app starts or an installer is
// built, and does nothing when everything is already in place.
//
//   node scripts/setup.js            everything, and build the screens
//   node scripts/setup.js web        only what the browser version needs
//   node scripts/setup.js packages   everything, without building the screens

const { execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const mode = process.argv[2] || 'all';
if (!['all', 'web', 'packages'].includes(mode)) {
  console.error('Usage: node scripts/setup.js [web|packages]');
  process.exit(1);
}

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(
    `\nTrendSwell needs Node.js 22.13 or newer. This computer has ${process.versions.node}.\n` +
      'Install a newer version from https://nodejs.org and run this again.\n'
  );
  process.exit(1);
}

// "npm run ... --prefix <folder>" hands its folder down to every npm started
// from here. npm install then adds the package to itself as a dependency.
Object.keys(process.env)
  .filter((name) => /^npm_config_(local_)?prefix$/i.test(name))
  .forEach((name) => delete process.env[name]);

const run = (command, folder) => {
  try {
    execSync(command, { cwd: path.join(root, folder), stdio: 'inherit' });
  } catch (error) {
    console.error(
      `\nSetup stopped: "${command}" failed in the "${folder}" folder.\n` +
        'The reason is in the lines above. Check your internet connection, close\n' +
        'TrendSwell if it is open, and run the same command again.\n'
    );
    process.exit(1);
  }
};

const readStamp = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    return null;
  }
};

const hashFiles = (files) => {
  const hash = crypto.createHash('sha256');
  files.forEach((file) => {
    hash.update(path.relative(root, file));
    if (fs.existsSync(file)) hash.update(fs.readFileSync(file));
  });
  return hash.digest('hex');
};

// The stamp is written only after a complete install, so an install that was
// interrupted, or newer code with other packages, is installed again.
const installPackages = (folder, command) => {
  const files = ['package.json', 'package-lock.json'].map((name) =>
    path.join(root, folder, name)
  );
  const stamp = path.join(root, folder, 'node_modules', '.trendswell-setup');
  if (readStamp(stamp) === hashFiles(files)) return;
  console.log(`\nInstalling ${folder} (this can take a few minutes) ...`);
  run(command, folder);
  fs.writeFileSync(stamp, hashFiles(files));
};

const listFiles = (folder) =>
  fs
    .readdirSync(folder, { withFileTypes: true })
    .filter((item) => !['node_modules', '.next', 'out'].includes(item.name))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((item) => {
      const full = path.join(folder, item.name);
      return item.isDirectory() ? listFiles(full) : [full];
    });

const buildScreens = () => {
  const frontend = path.join(root, 'frontend');
  const stamp = path.join(frontend, 'node_modules', '.trendswell-build');
  const current = hashFiles(listFiles(frontend));
  const built = fs.existsSync(path.join(frontend, 'out', 'index.html'));
  if (built && readStamp(stamp) === current) return;
  console.log('\nBuilding the screens ...');
  run('npm run build', 'frontend');
  fs.writeFileSync(stamp, current);
};

installPackages('backend', 'npm install --no-audit --no-fund');
// npm can be set to skip install scripts; the database client is then missing
if (!fs.existsSync(path.join(root, 'backend', 'generated', 'prisma', 'index.js'))) {
  run('npm run generate', 'backend');
}
installPackages('frontend', 'npm install --legacy-peer-deps --no-audit --no-fund');
if (mode !== 'web') installPackages('desktop', 'npm install --no-audit --no-fund');
if (mode !== 'packages') buildScreens();
