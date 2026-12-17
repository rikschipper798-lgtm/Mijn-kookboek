'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { parseArgs, verifyBase, syntaxFiles } = require('../scripts/recipe-preflight.cjs');
const { readNutritionAudits } = require('../scripts/nutrition-audit-files.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kookboek-preflight-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cwd = path.join(root, 'repo');
  fs.mkdirSync(cwd);
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (name, data) => {
    fs.mkdirSync(path.dirname(path.join(cwd, name)), { recursive: true });
    fs.writeFileSync(path.join(cwd, name), data);
  };
  git('init', '-b', 'main');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Test');
  git('config', 'commit.gpgsign', 'false');
  write('recepten.json', '[]');
  git('add', '.');
  git('commit', '-m', 'basis');
  return { root, cwd, git, write, sha: git('rev-parse', 'HEAD') };
}

test('Preflight accepteert alleen de gedocumenteerde argumenten', () => {
  assert.deepEqual(parseArgs([]), {});
  assert.deepEqual(parseArgs(['--base', 'HEAD^']), { base: 'HEAD^' });
  for (const args of [['--base'], ['--base', '--help'], ['--all'], ['--base', 'HEAD', 'extra']]) {
    assert.throws(() => parseArgs(args), /Gebruik/);
  }
});

test('Preflight accepteert een aanwezige voorouder maar geen afwijkende basis', t => {
  const { cwd, git, write, sha } = fixture(t);
  git('checkout', '-b', 'recept');
  write('recepten.json', '[1]');
  git('add', '.');
  git('commit', '-m', 'recept');
  assert.equal(verifyBase({ cwd, base: sha }), sha);
  git('checkout', 'main');
  write('recepten.json', '[2]');
  git('add', '.');
  git('commit', '-m', 'ander recept');
  git('checkout', 'recept');
  assert.throws(() => verifyBase({ cwd, base: 'main' }), /Synchroniseer/);
  assert.throws(() => verifyBase({ cwd, base: 'niet-bestaand' }));
});

test('Preflight leest opnieuw de werkelijke remote main en blokkeert een achterlopende branch', t => {
  const { root, cwd, git, write, sha } = fixture(t);
  const remote = path.join(root, 'remote.git');
  git('clone', '--bare', '.', remote);
  git('remote', 'add', 'origin', remote);
  git('checkout', '-b', 'recept');
  assert.equal(verifyBase({ cwd }), sha);
  git('checkout', 'main');
  write('ander.txt', 'nieuw op main');
  git('add', '.');
  git('commit', '-m', 'nieuw op main');
  const latest = git('rev-parse', 'HEAD');
  git('push', 'origin', 'main');
  git('checkout', 'recept');
  assert.throws(() => verifyBase({ cwd }), /Synchroniseer/);
  assert.equal(git('rev-parse', 'HEAD'), sha, 'de preflight verandert de branch niet');
  git('merge', '--ff-only', 'origin/main');
  assert.equal(verifyBase({ cwd }), latest);
});

test('Preflight blokkeert als het ophalen van main mislukt', t => {
  const { cwd } = fixture(t);
  assert.throws(() => verifyBase({ cwd }), /Geen actuele basis geverifieerd/);
});

test('Preflight wijst een echt onopgelost mergeconflict af', t => {
  const { cwd, git, write, sha } = fixture(t);
  git('checkout', '-b', 'recept');
  write('recepten.json', '[1]');
  git('add', '.');
  git('commit', '-m', 'een');
  git('checkout', 'main');
  write('recepten.json', '[2]');
  git('add', '.');
  git('commit', '-m', 'twee');
  git('checkout', 'recept');
  assert.throws(() => git('merge', 'main'));
  assert.throws(() => verifyBase({ cwd, base: sha }), /onopgeloste mergeconflicten/);
});

test('Preflight voert alle lokale controles uit in de bedoelde volgorde en stopt na een fout', t => {
  const { cwd, write } = fixture(t);
  fs.mkdirSync(path.join(cwd, 'scripts'));
  fs.copyFileSync(path.join(__dirname, '../scripts/recipe-preflight.cjs'), path.join(cwd, 'scripts/recipe-preflight.cjs'));
  const step = label => "require('node:fs').appendFileSync('volgorde.txt', " + JSON.stringify(label + '\n') + ");";
  write('scripts/validate-recipes.cjs', step('validatie'));
  write('scripts/check-recipe-revisions.cjs', step('revisies'));
  write('tests/nieuw-recept.test.cjs', "require('node:test').test('test draait',()=>{" + step('regressies') + '});');
  write('module.js', 'const a = 1;');
  assert.ok(syntaxFiles(cwd).includes('tests/nieuw-recept.test.cjs'));
  // De fixture start een eigen test-runner, niet een child van de huidige runner.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = () => spawnSync(process.execPath, ['scripts/recipe-preflight.cjs', '--base', 'HEAD'], { cwd, env, encoding: 'utf8' });
  let result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PREFLIGHT GESLAAGD/);
  assert.equal(fs.readFileSync(path.join(cwd, 'volgorde.txt'), 'utf8'), 'validatie\nrevisies\nregressies\n');
  write('volgorde.txt', '');
  write('scripts/validate-recipes.cjs', step('validatie') + 'process.exitCode = 1;');
  result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Receptvalidatie en afbeeldingen mislukt/);
  assert.equal(fs.readFileSync(path.join(cwd, 'volgorde.txt'), 'utf8'), 'validatie\n');
  write('volgorde.txt', '');
  write('scripts/validate-recipes.cjs', step('validatie'));
  write('tests/nieuw-recept.test.cjs', "require('node:test').test('fout',()=>{throw new Error('testfout');});");
  result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Alle regressietests .*mislukt/);
});

test('Nieuwe losse voedingsaudits worden automatisch ontdekt; andere bestanden niet', t => {
  const { cwd, write } = fixture(t);
  const audit = id => JSON.stringify({ sources: { bron: {} }, recipes: { [id]: {} } });
  write('docs/voedingswaarden-a.json', audit('a'));
  write('docs/notitie.json', '{}');
  const dir = path.join(cwd, 'docs');
  assert.deepEqual(readNutritionAudits(dir).map(entry => entry.name), ['voedingswaarden-a.json']);
  write('docs/voedingswaarden-nieuw-recept.json', audit('nieuw'));
  assert.deepEqual(readNutritionAudits(dir).map(entry => Object.keys(entry.audit.recipes)[0]), ['a', 'nieuw']);
  write('docs/voedingswaarden-z.json', '{}');
  assert.throws(() => readNutritionAudits(dir), /voedingswaarden-z.json/);
});
