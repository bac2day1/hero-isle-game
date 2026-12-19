// Check the Git index, not the developer's directory of optional local artwork.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gameArt } from '../server/game-art.mjs';

const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0'));
const expected = new Set([...gameArt].map((file) => `assets/${file}`));
const missing = [...expected].filter((file) => !tracked.has(file));
for (const file of expected) {
  if (!file.endsWith('.gltf') || !tracked.has(file)) continue;
  const model = JSON.parse(readFileSync(file, 'utf8'));
  for (const { uri } of [...(model.buffers || []), ...(model.images || [])]) {
    if (uri && !uri.startsWith('data:') && !gameArt.has(uri)) missing.push(`${file} needs ${uri}`);
  }
}
const extra = [...tracked].filter((file) =>
  /^(?:atlas-img|img)\//i.test(file) ||
  (/\.(?:glb|gltf|bin|fbx|blend)$/i.test(file) || /^assets\/[^/]+\.png$/i.test(file)) && !expected.has(file));

if (missing.length || extra.length) {
  if (missing.length) console.error('Missing game artwork:', missing);
  if (extra.length) console.error('Remove catalog or unapproved artwork from the index:', extra);
  process.exitCode = 1;
} else {
  console.log(`Verified ${expected.size} game art files; no catalog files tracked.`);
}
