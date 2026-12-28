// electron-builder hook, runs after the app folder is assembled and before
// it is signed and wrapped into an installer.
//
// electron-builder never copies a "node_modules" folder that sits inside
// extra resources, so the backend's libraries are copied here. Only the
// database engine for the system being built is kept.

const fs = require('fs');
const path = require('path');

const ARCH_NAMES = { 0: 'ia32', 1: 'x64', 2: 'armv7l', 3: 'arm64', 4: 'universal' };

// which Prisma engine file each build needs
const ENGINE_FOR = {
  'mac-arm64': 'libquery_engine-darwin-arm64.dylib.node',
  'mac-x64': 'libquery_engine-darwin.dylib.node',
  'windows-x64': 'query_engine-windows.dll.node',
};

const SKIP_NAMES = new Set(['.bin', '.cache']);
const SKIP_FILE = /\.(md|markdown|map|d\.ts|d\.mts|d\.cts)$/i;

// Of Prisma's runtime folder only these files are used with SQLite.
const PRISMA_RUNTIME = path.join('@prisma', 'client', 'runtime');
const PRISMA_RUNTIME_KEEP = new Set(['library.js', 'index-browser.js']);

// The libraries the backend needs when it runs: what package.json lists
// under "dependencies", plus everything those need in turn. Development
// tools (such as the Prisma command-line tool) are left out.
const runtimeModules = (backendDir) => {
  const modulesDir = path.join(backendDir, 'node_modules');
  const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const needed = new Set();
  const queue = Object.keys(readJson(path.join(backendDir, 'package.json')).dependencies || {});

  while (queue.length !== 0) {
    const name = queue.pop();
    const manifest = path.join(modulesDir, name, 'package.json');
    // optional libraries may simply not be installed
    if (!needed.has(name) && fs.existsSync(manifest)) {
      needed.add(name);
      const pkg = readJson(manifest);
      queue.push(
        ...Object.keys(pkg.dependencies || {}),
        ...Object.keys(pkg.optionalDependencies || {})
      );
    }
  }
  return needed;
};

exports.default = async function afterPack(context) {
  const platform = context.packager.platform.name; // "mac" or "windows"
  const arch = ARCH_NAMES[context.arch];
  const productName = context.packager.appInfo.productFilename;

  const resources =
    platform === 'mac'
      ? path.join(context.appOutDir, `${productName}.app`, 'Contents', 'Resources')
      : path.join(context.appOutDir, 'resources');

  const backendSource = path.join(__dirname, '..', '..', 'backend');
  const backendTarget = path.join(resources, 'backend');

  // 1. the backend's runtime libraries
  const modulesSource = path.join(backendSource, 'node_modules');
  const modulesTarget = path.join(backendTarget, 'node_modules');
  const needed = runtimeModules(backendSource);
  needed.forEach((name) => {
    const from = path.join(modulesSource, name);
    fs.cpSync(from, path.join(modulesTarget, name), {
      recursive: true,
      filter: (source) => {
        const base = path.basename(source);
        if (SKIP_NAMES.has(base)) return false;
        const isFile = fs.statSync(source).isFile();
        if (isFile && SKIP_FILE.test(base)) return false;
        if (
          isFile &&
          path.dirname(path.relative(modulesSource, source)) === PRISMA_RUNTIME &&
          !PRISMA_RUNTIME_KEEP.has(base)
        ) {
          return false;
        }
        return true;
      },
    });
  });

  // 2. keep only this system's database engine
  const wanted = ENGINE_FOR[`${platform}-${arch}`];
  if (!wanted) {
    throw new Error(`No database engine is configured for ${platform}-${arch}`);
  }
  const generated = path.join(backendTarget, 'generated', 'prisma');
  const engines = fs
    .readdirSync(generated)
    .filter((file) => file.endsWith('.node'));
  if (!engines.includes(wanted)) {
    throw new Error(`The database engine ${wanted} was not generated`);
  }
  engines
    .filter((file) => file !== wanted)
    .forEach((file) => fs.rmSync(path.join(generated, file)));

  console.log(`  • ${needed.size} backend libraries copied, database engine: ${wanted}`);
};
