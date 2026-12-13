// main.ts — hands Bagan & Pasang in: copies game/ and screenshots/ from
// this repository to the output directory (/output in the grader,
// MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json there with
// buildDossier from the kit's vendor library. Sorted, byte-stable copy:
// two runs over the same repository produce identical output trees.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// This bounty's dossier caps (RULES.txt in the kit): 160 KiB of source
// text, at most 4 screenshots of 256 KiB, game/ within 993 entries.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function listFilesSorted(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string): void => {
    const entries = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(root, full));
    }
  };
  walk(root);
  return found.sort();
}

function copyTreeInto(sourceDir: string, destDir: string): number {
  if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
    throw new Error(`missing directory to hand in: ${sourceDir}`);
  }
  const files = listFilesSorted(sourceDir);
  for (const rel of files) {
    const dest = join(destDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(sourceDir, rel), dest);
  }
  return files.length;
}

function handInEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTreeInto(join(repoDir, 'game'), join(outputDir, 'game'));
  const shots = copyTreeInto(
    join(repoDir, 'screenshots'),
    join(outputDir, 'screenshots'),
  );
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const relOut = relative(process.cwd(), outputDir) || '.';
  console.log(
    `Bagan & Pasang handed in: ${gameFiles} game files, ${shots} screenshots, ` +
      `dossier.json ${dossier.length} bytes -> ${relOut.split(sep).join('/')}`,
  );
}

handInEntry();
