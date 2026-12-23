// Turbo Tide Kart hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ to the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json with the vendored make.fun library, so the judge reads the
// same summary the gate rebuilds byte for byte.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const repoDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps: dossier text, screenshot count/size, and game/ limits.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, "game"), join(outputDir, "game"), { recursive: true });
  mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  const shotsDir = join(repoDir, "screenshots");
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, "screenshots"), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, gateCaps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

copyEntryIntoOutput();
writeDossier();
