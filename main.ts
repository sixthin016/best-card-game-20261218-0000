// Tide & Ember — entrypoint penyerahan make.fun (best-card-game-20261218-0000).
//
// Game-nya sendiri adalah folder game/ di samping file ini: halaman statis
// (game/index.html + modul ES + satu stylesheet) yang dibuka browser desktop
// secara offline, tanpa library, tanpa request jaringan, tanpa build step.
// Tugas program ini hanya menyerahkan game itu: menyalin game/ dan
// screenshots/ ke folder output (/output di grader, atau MAKEFUN_OUTPUT_DIR
// untuk jalan lokal) lalu menulis dossier.json memakai buildDossier dari
// vendor/makefun-game.ts, persis pola starter kit.
//
// Jalan lokal:  MAKEFUN_OUTPUT_DIR=/tmp/bcg-out node main.ts
// Hasilnya deterministik: input yang sama menghasilkan byte yang sama,
// karena buildDossier tidak menyisipkan waktu atau urutan acak.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

/** Folder repo ini, tempat game/ dan screenshots/ berada. */
const repoDir = fileURLToPath(new URL('.', import.meta.url));

/** Folder tujuan: /output di grader, diganti MAKEFUN_OUTPUT_DIR saat lokal. */
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Salin satu folder repo ke output, membuat folder tujuan bila belum ada. */
function copyIntoOutput(name: string): void {
  const from = join(repoDir, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

// Batas dossier sesuai gate kompetisi: teks sumber 160 KiB, maksimal 4
// screenshot masing-masing 256 KiB, game/ maksimal 993 entri / 48 MiB,
// dan setiap path di bawah game/ maksimal 1000 byte.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Serahkan game: salin folder, tulis dossier, laporkan penolakan dengan jelas. */
function handInGame(): void {
  mkdirSync(outputDir, { recursive: true });
  copyIntoOutput('game');
  copyIntoOutput('screenshots');
  try {
    const dossier = buildDossier(outputDir, caps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    console.log(`Tide & Ember handed in: dossier.json ${Buffer.byteLength(dossier)} bytes -> ${outputDir}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // Penolakan gate harus terbaca saat jalan lokal, bukan diam-diam gagal:
    // cetak alasan buildDossier dan keluar dengan kode bukan nol.
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  }
}

handInGame();

