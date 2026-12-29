// Builds the installer:  node scripts/dist.js mac   (or: win)
// Only one kind of Mac:   node scripts/dist.js mac arm64   (or: x64)
//
// 1. builds the frontend into static files
// 2. installs the backend without development tools
// 3. generates the database client for the target system
// 4. runs electron-builder
//
// Build the Mac app on a Mac and the Windows app on Windows.

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const target = process.argv[2];
if (!['mac', 'win'].includes(target)) {
  console.error('Usage: node scripts/dist.js mac|win [arm64|x64]');
  process.exit(1);
}
// optional: build for one processor type instead of all configured ones
const arch = process.argv[3];
if (arch !== undefined && !['arm64', 'x64'].includes(arch)) {
  console.error('The processor type must be arm64 or x64');
  process.exit(1);
}

const root = path.join(__dirname, '..', '..');

// See scripts/setup.js: npm must not inherit the folder of the outer command.
Object.keys(process.env)
  .filter((name) => /^npm_config_(local_)?prefix$/i.test(name))
  .forEach((name) => delete process.env[name]);
const run = (command, cwd, env = {}) => {
  console.log(`\n> ${command}   (in ${path.relative(root, cwd) || '.'})`);
  try {
    execSync(command, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  } catch (error) {
    throw new Error(`"${command}" failed (in ${path.relative(root, cwd) || '.'})`);
  }
};

// "npm install --prefix <folder>" run from the project root adds the root
// project itself as a "file:.." dependency. Packaging then tries to copy the
// whole project into the app and electron-builder fails. Stop with a clear
// message instead.
['backend', 'frontend', 'desktop'].forEach((folder) => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(root, folder, 'package.json'), 'utf8')
  );
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const selfLinks = Object.keys(deps).filter((name) =>
    String(deps[name]).startsWith('file:')
  );
  if (selfLinks.length !== 0) {
    console.error(
      `\n${folder}/package.json links back to the project (${selfLinks.join(', ')}).\n` +
        `Remove that line from ${folder}/package.json and ${folder}/package-lock.json, ` +
        `delete ${folder}/node_modules/${selfLinks[0]}, then run "npm run setup" again.\n`
    );
    process.exit(1);
  }
});

// A running TrendSwell (or `npm start`) keeps the database engine file open,
// and Windows then refuses to replace it halfway through the build. Stop
// early with a clear message instead.
const engineFile = path.join(
  root, 'backend', 'generated', 'prisma', 'query_engine-windows.dll.node'
);
if (process.platform === 'win32' && fs.existsSync(engineFile)) {
  try {
    fs.renameSync(engineFile, `${engineFile}.check`);
    fs.renameSync(`${engineFile}.check`, engineFile);
  } catch (error) {
    console.error(
      '\nTrendSwell is still running (the app, or the backend from "npm start").\n' +
        'Close it, then run this build again.\n'
    );
    process.exit(1);
  }
}

// First, before anything is changed: if this fails, its own error message is
// the last thing on the screen.
try {
  run('npm run build', path.join(root, 'frontend'));
} catch (error) {
  console.error(`\nThe installer was not built: ${error.message}. The reason is in the lines above.\n`);
  process.exit(1);
}

// Prisma's query engine is a prebuilt file per system. Only the ones for the
// target system are generated, to keep the installer small.
const engines = {
  mac: ['darwin', 'darwin-arm64'],
  win: ['windows'],
}[target];

// A temporary copy of the schema that names those engines.
const backend = path.join(root, 'backend');
const schemaFile = path.join(backend, 'prisma', 'schema.prisma');
const distSchemaFile = path.join(backend, 'prisma', 'schema.dist.prisma');
const generatorLine = '  provider = "prisma-client-js"\n';
const schema = fs.readFileSync(schemaFile, 'utf8');
if (schema.split(generatorLine).length !== 2) {
  throw new Error('Could not find the generator block in schema.prisma');
}
fs.writeFileSync(
  distSchemaFile,
  schema.replace(
    generatorLine,
    `${generatorLine}  binaryTargets = [${engines.map((e) => `"${e}"`).join(', ')}]\n`
  )
);

let failure = null;
try {
  run('npm ci --no-audit --no-fund', backend);
  fs.rmSync(path.join(backend, 'generated'), { recursive: true, force: true });
  run('npx prisma generate --schema prisma/schema.dist.prisma', backend);
  run('npm prune --omit=dev --no-audit --no-fund --ignore-scripts', backend);
  run(
    `npx electron-builder --${target}${arch ? ` ${target === 'mac' ? 'dmg' : 'nsis'} --${arch}` : ''}`,
    path.join(root, 'desktop')
  );
} catch (error) {
  failure = error;
  console.error(`\n${error.message}. The reason is in the lines above.\n`);
} finally {
  // put everything back for normal work from source
  fs.rmSync(distSchemaFile, { force: true });
  fs.rmSync(path.join(backend, 'generated'), { recursive: true, force: true });
  run('npm ci --no-audit --no-fund', backend);
}

if (failure) {
  console.error(`\nThe installer was not built: ${failure.message}. Scroll up to see the reason.\n`);
  process.exit(1);
}
