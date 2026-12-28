// Builds dist/TrendSwell.mcpb, the file users open to install the add-on
// in Claude Desktop.  Run:  npm run pack   (in claude-addon/)

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const addon = path.join(here, '..');
const out = path.join(addon, '..', 'dist', 'TrendSwell.mcpb');
const run = (command) => execSync(command, { cwd: addon, stdio: 'inherit' });

// exactly the versions in package-lock.json, no development tools
run('npm ci --omit=dev --no-audit --no-fund');
fs.mkdirSync(path.dirname(out), { recursive: true });
// the official packing tool, pinned
run('npx --yes @anthropic-ai/mcpb@2.1.2 validate manifest.json');
run(`npx --yes @anthropic-ai/mcpb@2.1.2 pack . "${out}"`);
console.log(`\nAdd-on written to ${path.relative(process.cwd(), out)}`);
