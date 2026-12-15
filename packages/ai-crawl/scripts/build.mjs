import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const entry = path.join(root, 'src', 'index.ts');
const distDir = path.join(root, 'dist');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

await Promise.all([
  build({
    entryPoints: [entry],
    bundle: true,
    minify: false,
    target: 'es2022',
    format: 'esm',
    platform: 'neutral',
    outfile: path.join(distDir, 'index.mjs'),
  }),
  build({
    entryPoints: [entry],
    bundle: true,
    minify: false,
    target: 'es2022',
    format: 'cjs',
    platform: 'neutral',
    outfile: path.join(distDir, 'index.cjs'),
  }),
]);

execFileSync('npx', ['tsc', '-p', path.join(root, 'tsconfig.json')], {
  cwd: root,
  stdio: 'inherit',
});

const esmBytes = fs.statSync(path.join(distDir, 'index.mjs')).size;
const cjsBytes = fs.statSync(path.join(distDir, 'index.cjs')).size;
console.log(`@trimstats/ai-crawl built: ESM ${esmBytes} B, CJS ${cjsBytes} B`);
