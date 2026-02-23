import { createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import archiver from 'archiver';

const distDir = resolve('dist');
const releaseDir = resolve('release');
const zipPaths = [
  resolve(releaseDir, 'acculi-chrome.zip'),
  resolve(releaseDir, 'acculi-firefox.zip'),
  resolve(releaseDir, 'acculi-edge.zip')
];

try {
  await stat(distDir);
} catch {
  throw new Error('dist/ not found. Run npm run build first.');
}

await rm(releaseDir, { recursive: true, force: true });
await mkdir(releaseDir, { recursive: true });

for (const zipPath of zipPaths) {
  const output = createWriteStream(zipPath);
  const archive = archiver('zip', { zlib: { level: 9 } });

  const done = new Promise((resolvePromise, rejectPromise) => {
    output.on('close', resolvePromise);
    archive.on('error', rejectPromise);
  });

  archive.pipe(output);
  archive.directory(distDir, false);
  archive.finalize();

  await done;
  console.log(`Created ${zipPath}`);
}
