/**
 * Fail fast when package.json lists a dep that is not in node_modules
 * (common after git pull without npm install).
 */
const { createRequire } = require('node:module');
const path = require('node:path');

const root = path.join(__dirname, '..');
const requireFromRoot = createRequire(path.join(root, 'package.json'));

const packages = process.argv.slice(2).filter(Boolean);
if (packages.length === 0) {
  process.exit(0);
}

let failed = false;
for (const name of packages) {
  try {
    requireFromRoot.resolve(name);
  } catch {
    console.error(`[deps] Missing ${name}. From repo root run: npm install`);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);