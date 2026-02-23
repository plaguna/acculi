import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build, context } from 'esbuild';

const distDir = resolve('dist');
const watchMode = process.argv.includes('--watch');

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

const buildOptions = {
  entryPoints: ['content-script.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['firefox109', 'chrome109'],
  outfile: resolve(distDir, 'content-script.js'),
};

if (watchMode) {
  const ctx = await context(buildOptions);
  await ctx.watch();
  console.log('Watching for changes...');
} else {
await build(buildOptions);
}

await cp('content-style.css', resolve(distDir, 'content-style.css'));
await cp('icons', resolve(distDir, 'icons'), { recursive: true });

const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
await writeFile(resolve(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
