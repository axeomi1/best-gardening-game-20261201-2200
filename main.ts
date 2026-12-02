// main.ts — Sunnybrook Garden's hand-in program (Node 22, stdlib only).
// It copies this repository's game/ and screenshots/ beside this file into
// the output directory and writes dossier.json there with the vendored
// make.fun library, so the gate can check the entry byte for byte.
// Run locally as:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader, MAKEFUN_OUTPUT_DIR is unset and /output is used.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text budget, at most 4
// screenshots of 256 KiB, and game/ within 993 entries / 48 MiB / 1000-byte
// paths. Passing them here makes a local run fail where the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countEntries(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += 1;
    if (entry.isDirectory()) n += countEntries(join(dir, entry.name));
  }
  return n;
}

/**
 * Pre-flight checks the gate would fail on, before anything is copied:
 * game/ must hold plain files and directories only (no symlinks), and
 * game/index.html must be a regular file under 1 MiB; every screenshot
 * must be a regular file under 256 KiB. Failing fast here keeps a local
 * run honest instead of letting buildDossier refuse later with less context.
 */
function preflight(repoRoot: string): string[] {
  const problems: string[] = [];
  const gameDir = join(repoRoot, 'game');
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml) || !statSync(indexHtml).isFile()) {
    problems.push('game/index.html is missing or not a regular file');
  } else if (statSync(indexHtml).size > 1048576) {
    problems.push(`game/index.html is over 1 MiB (${statSync(indexHtml).size} bytes)`);
  }
  const stack = [gameDir];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isSymbolicLink()) problems.push(`game/${path.slice(gameDir.length + 1)} is a symbolic link`);
      else if (entry.isDirectory()) stack.push(path);
      else if (!entry.isFile()) problems.push(`game/${path.slice(gameDir.length + 1)} is not a regular file`);
    }
  }
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir)) {
      const path = join(shotsDir, name);
      if (name.startsWith('.') || !statSync(path).isFile()) continue;
      if (statSync(path).size > 262144) problems.push(`screenshots/${name} is over 256 KiB`);
    }
  }
  return problems;
}

function handIn(): void {
  const gameDir = join(repoRoot, 'game');
  const problems = preflight(repoRoot);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`main.ts: ${problem}`);
    process.exitCode = 1;
    return;
  }
  mkdirSync(outDir, { recursive: true });
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  const gameEntries = countEntries(join(outDir, 'game'));
  const shotCount = readdirSync(join(outDir, 'screenshots')).filter(
    (name) => !name.startsWith('.') && statSync(join(outDir, 'screenshots', name)).isFile(),
  ).length;
  try {
    // The grader runs this program twice and requires identical bytes, so
    // build the dossier twice here and refuse to write it if the bytes
    // ever differ (buildDossier returns a Uint8Array: compare the bytes,
    // never the references).
    const dossier = buildDossier(outDir, caps);
    const again = buildDossier(outDir, caps);
    if (dossier.length !== again.length || !dossier.every((byte, i) => byte === again[i])) {
      console.error('main.ts: dossier is not deterministic between runs — refusing to write it.');
      process.exitCode = 1;
      return;
    }
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    console.log(
      `Sunnybrook Garden handed in: game/ (${gameEntries} entries), ` +
        `${shotCount} screenshot(s), dossier.json (${dossier.length} bytes).`,
    );
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

handIn();
