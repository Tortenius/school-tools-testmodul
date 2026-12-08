#!/usr/bin/env node
/**
 * Packt module/ als dist/<id>-<version>.zip und gibt den Eintrag für
 * registry/modules.json im School-Tools-Repo aus.
 *
 * Nutzt scripts/module-sign.mjs aus dem School-Tools-Repo. Erwartet wird es
 * als Nachbarordner (../school-tools); sonst Pfad per SCHOOL_TOOLS_DIR angeben.
 *
 *   npm run pack
 *   $env:SCHOOL_TOOLS_DIR = 'D:\pfad\school-tools'; npm run pack
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'Tortenius/school-tools-testmodul';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const schoolTools = resolve(process.env.SCHOOL_TOOLS_DIR ?? join(root, '..', 'school-tools'));
const tool = join(schoolTools, 'scripts', 'module-sign.mjs');
if (!existsSync(tool)) {
  console.error(`module-sign.mjs nicht gefunden: ${tool}\nSCHOOL_TOOLS_DIR setzen.`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(join(root, 'module', 'manifest.json'), 'utf8'));
const tag = `v${manifest.version}`;
const zip = join(root, 'dist', `${manifest.id}-${manifest.version}.zip`);

const args = process.argv.includes('--hash-only')
  ? [tool, 'hash', zip]
  : [tool, 'pack', join(root, 'module'), '--out', join(root, 'dist'), '--repo', REPO, '--tag', tag];
execFileSync(process.execPath, args, { stdio: 'inherit' });

if (!process.argv.includes('--hash-only')) {
  console.log(`\nRelease-Tag: ${tag}   Asset: ${manifest.id}-${manifest.version}.zip`);
}
