// The Ninth Lantern — hand-in entrypoint (Node 22, standard library only).
// The game is the static site under game/ (plain ES module, DOM and inline
// SVG, no network, no dependencies). This program copies game/ and
// screenshots/ into the output directory and writes dossier.json, the
// summary the judge reads, using the vendored make.fun library.
// Preview locally with MAKEFUN_OUTPUT_DIR=out, or play via `node serve.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const TITLE = 'The Ninth Lantern — a deckbuilding card duel up nine haunted lights';
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

console.log(`handing in: ${TITLE}`);
console.log('read the intent, spend the light, draft well');
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game
// tree, and a text budget for the dossier itself.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
