// Runs Next.js with node-compat.js loaded, also in the helper processes that
// Next.js starts:  node scripts/next.js build

const { spawnSync } = require('child_process');
const path = require('path');

const compat = path.join(__dirname, 'node-compat.js').replace(/\\/g, '/');
const options = `${process.env.NODE_OPTIONS || ''} --require "${compat}"`.trim();

const result = spawnSync(
  process.execPath,
  [require.resolve('next/dist/bin/next'), ...process.argv.slice(2)],
  { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: options } }
);
if (result.error) console.error(result.error.message);
process.exit(result.status === null ? 1 : result.status);
