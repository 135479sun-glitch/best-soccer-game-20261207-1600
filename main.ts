// CHAINSTRIKE hand-in (Node 22, standard library only).
//
// The game lives in game/ as plain static files a desktop browser opens
// offline; screenshots/ holds its four staged renders (the first by name is
// the cover). This program copies both trees into the output directory and
// writes /output/dossier.json with the vendored make.fun library, exactly
// the summary the judge reads.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader MAKEFUN_OUTPUT_DIR is unset and /output is used.
//
// Permissions note (correction 187): the grader runs this as a user who does
// not own /output, so this program never chmods the output directory itself.
// It chmods only the files and directories it creates underneath it
// (0644 / 0755), so the collector can read them as another user.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy a tree, then make everything under the destination readable by
// every user. The destination root itself is never touched: it may belong
// to someone else (the grader's /output is root-owned).
function copyTreeReadable(src, dest) {
  cpSync(src, dest, { recursive: true });
  // The copied tree's own root is ours to chmod too — but never the output
  // directory itself, which this function never receives.
  try { chmodSync(dest, 0o755); } catch { /* see below */ }
  const stack = [dest];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const st = statSync(path);
      try {
        if (st.isDirectory()) {
          chmodSync(path, 0o755);
          stack.push(path);
        } else if (st.isFile()) {
          chmodSync(path, 0o644);
        }
      } catch {
        // A file we cannot chmod is still copied; the dossier step below
        // is the authority on whether the entry is valid.
      }
    }
  }
}

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

mkdirSync(outDir, { recursive: true });

const gameSrc = join(repoRoot, 'game');
if (!existsSync(gameSrc)) fail('game/ is missing beside main.ts');
else copyTreeReadable(gameSrc, join(outDir, 'game'));

const shotsSrc = join(repoRoot, 'screenshots');
if (!existsSync(shotsSrc)) fail('screenshots/ is missing beside main.ts');
else copyTreeReadable(shotsSrc, join(outDir, 'screenshots'));

if (process.exitCode) process.exit(process.exitCode);

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

let dossier;
try {
  dossier = buildDossier(outDir, caps);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written — buildDossier refuses this entry:');
    console.error(`  ${err.message}`);
    console.error(`  (caps: at most 4 screenshots of 262144 bytes, ` +
      `game/index.html at most ${INDEX_HTML_MAX_BYTES} bytes, paths at most ${GAME_PATH_MAX_BYTES} bytes)`);
    process.exit(1);
  }
  throw err;
}

const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
try { chmodSync(dossierPath, 0o644); } catch { /* see above */ }
console.log(`main.ts: wrote ${dossierPath} (${dossier.length} bytes)`);
