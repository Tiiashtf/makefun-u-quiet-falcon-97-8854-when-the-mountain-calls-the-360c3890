// Hand-in program for When the Mountain Calls.
// The game itself is static files under game/; this copies game/ and
// screenshots/ into the output directory and writes dossier.json with
// make.fun's vendored library, unchanged, so the gate rebuild matches.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(destination, { recursive: true });
cpSync(join(root, "game"), join(destination, "game"), { recursive: true });

const shotsFrom = join(root, "screenshots");
if (existsSync(shotsFrom)) {
  cpSync(shotsFrom, join(destination, "screenshots"), { recursive: true });
} else {
  mkdirSync(join(destination, "screenshots"), { recursive: true });
}

// Caps the gate enforces: dossier text, screenshot count and size, and the
// game tree's file count, total bytes and path length.
const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(destination, limits);
  writeFileSync(join(destination, "dossier.json"), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (problem) {
  console.error(`no dossier written: ${(problem as Error).message}`);
  process.exitCode = 1;
}
