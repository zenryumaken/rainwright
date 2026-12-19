// RAINWRIGHT — dossier builder entrypoint.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier, under the bounty's caps:
// text 163840 bytes, at most 4 screenshots of 256 KiB, game tree at most
// 993 entries / 48 MiB. Output is deterministic: two runs over the same
// tree produce byte-identical dossier.json. Node standard library only.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
// Refresh only our own outputs; never delete the output directory itself.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const target = join(outDir, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`RAINWRIGHT dossier written to ${join(outDir, 'dossier.json')}`);
