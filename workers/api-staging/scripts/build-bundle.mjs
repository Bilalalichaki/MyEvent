#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

const MODULE_ORDER = [
  'auth.js',
  'rbac.js',
  'khata.js',
  'storage-d1.js',
  'seed.js',
  'index.js'
];

function stripLocalImports(code) {
  return code.replace(
    /^import\s+(?:[\s\S]*?\s+from\s+)?['"]\.\/[^'"]+['"];\s*\n?/gm,
    ''
  );
}

function stripNamedExports(code, keepExports = false) {
  if (keepExports) return code;
  return code
    .replace(/^export\s+(async\s+function|function|class|const|let|var)\s+/gm, '$1 ')
    .replace(/^export\s+\{[^}]*\};?\s*\n?/gm, '');
}

const parts = [
  '/**',
  ' * MyEvent Staging Backend API — Single-File Bundled Cloudflare Worker (Free Plan)',
  ' * Auto-generated from workers/api-staging/src/*.js by scripts/build-bundle.mjs',
  ' * Zero runtime dependencies. Deployable directly via Cloudflare Dashboard or Wrangler.',
  ' */',
  ''
];

for (const file of MODULE_ORDER) {
  const fullPath = path.join(srcDir, file);
  let code = fs.readFileSync(fullPath, 'utf8');
  code = stripLocalImports(code);
  const isEntry = file === 'index.js';
  if (!isEntry) {
    code = stripNamedExports(code, false);
  }
  parts.push(`// ==================== ${file} ====================`);
  parts.push(code.trim());
  parts.push('');
}

fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, 'worker.js');
fs.writeFileSync(outPath, parts.join('\n'), 'utf8');
console.log(`Built single-file Worker bundle: ${path.relative(rootDir, outPath)} (${fs.statSync(outPath).size} bytes)`);
