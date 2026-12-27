// Package the tracked extension from one committed snapshot, even in a dirty workspace.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
if (git('rev-parse','--show-prefix')) throw Error('Run this in a dedicated word-galpi Git checkout.');
const ref = git('rev-parse', 'HEAD');
const {version, js} = JSON.parse(git('show', ref+':manifest.json'));
if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw Error('Unexpected manifest version');
const files = git('ls-tree','--name-only',ref).split('\n');
const runtime = files.filter(f => /^[A-Za-z0-9_-]+\.js$/.test(f));
if (!runtime.includes(js)) throw Error('Missing entry point');
const payload = ['manifest.json', ...runtime, 'USAGE.md','UPDATES.md','DEVELOPMENT.md'];
if (git('status','--porcelain')) console.warn('Packaging HEAD only. Uncommitted changes are excluded.');
mkdirSync(new URL('../dist/',import.meta.url), {recursive:true});
const target = 'dist/word-galpi-'+version+'.zip';
git('archive','--format=zip','--prefix=word-galpi/','--output='+target,ref,'--',...payload);
console.log(ref.slice(0,10),target);
