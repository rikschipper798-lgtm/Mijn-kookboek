#!/usr/bin/env node
'use strict';

// Eén controle voor lokaal gebruik en CI; geen automatische merges of wijzigingen
// aan de catalogus. Gebruik lokaal de actuele origin/main, in CI de geteste basis.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function parseArgs(args) {
  if (args.length === 0) return {};
  if (args.length === 2 && args[0] === '--base' && args[1] && !args[1].startsWith('-')) {
    return { base: args[1] };
  }
  throw new Error('Gebruik: node scripts/recipe-preflight.cjs [--base <Git-ref>]');
}

function verifyBase({ cwd = root, base } = {}) {
  const git = args => execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
  }).trim();

  if (git(['ls-files', '--unmerged'])) {
    throw new Error('Er zijn onopgeloste mergeconflicten. Los ze op vóór de receptcontrole.');
  }
  if (!base) {
    try {
      git(['fetch', '--no-tags', 'origin', 'refs/heads/main:refs/remotes/origin/main']);
    } catch (error) {
      throw new Error('Actuele main ophalen mislukt; controleer de verbinding en Git-toegang. ' +
        'Geen actuele basis geverifieerd. ' + (error.stderr || error.message).trim());
    }
    base = 'refs/remotes/origin/main';
  }
  const sha = git(['rev-parse', '--verify', '--end-of-options', base + '^{commit}']);
  const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { cwd });
  if (ancestor.status === 1) {
    throw new Error('De branch loopt achter op de gekozen basis of is daarvan afgetakt. ' +
      'Synchroniseer met de actuele main, behoud alle recepten en voer de controle opnieuw uit.');
  }
  if (ancestor.status !== 0) {
    throw new Error('De Git-basis kon niet worden gecontroleerd; zorg voor voldoende Git-geschiedenis.');
  }
  return sha;
}

function syntaxFiles(cwd) {
  const files = (dir, extension) => fs.readdirSync(path.join(cwd, dir), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(extension))
    .map(entry => path.join(dir, entry.name)).sort();
  return [...files('.', '.js'), ...files('scripts', '.cjs'), ...files('tests', '.cjs')];
}

function runPreflight({ cwd = root, base } = {}) {
  const sha = verifyBase({ cwd, base });
  console.log('Git-basis gecontroleerd:', sha);

  const run = (label, args) => {
    console.log('\n=== ' + label + ' ===');
    const result = spawnSync(process.execPath, args, { cwd, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(label + ' mislukt. Herstel de fout en start opnieuw.');
  };

  // Eerst de concrete catalogusfouten, zodat een verkeerd ingrediënt niet
  // onnodig een cascade van tientallen regressietestfouten veroorzaakt.
  run('Receptvalidatie en afbeeldingen', ['scripts/validate-recipes.cjs']);
  run('Receptversies en behoud van bestaande recepten', ['scripts/check-recipe-revisions.cjs', '--base', sha]);
  console.log('\n=== JavaScript-syntax ===');
  for (const file of syntaxFiles(cwd)) {
    const result = spawnSync(process.execPath, ['--check', file], { cwd, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Syntaxcontrole mislukt: ' + file);
  }
  const tests = fs.readdirSync(path.join(cwd, 'tests'), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.test.cjs'))
    .map(entry => path.join('tests', entry.name)).sort();
  if (!tests.length) throw new Error('Geen regressietests aangetroffen.');
  run('Alle regressietests (ook voedingsaudit, porties, boodschappen en maaltijdplanning)', ['--test', ...tests]);
  console.log('\nPREFLIGHT GESLAAGD. De volledige CI, browsertests en publicatiecontrole blijven vereist.');
}

if (require.main === module) {
  try {
    runPreflight(parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error('PREFLIGHT AFGEKEURD:', error.message);
    process.exitCode = 1;
  }
}
module.exports = { parseArgs, verifyBase, syntaxFiles };
