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
const runtime = git('ls-tree','-r','--name-only',ref,'--','src').split('\n').filter(f => f.endsWith('.js'));
if (!runtime.length) throw Error('Missing source modules');
git('cat-file','-e',ref+':'+js);
// Fonts must always ship together with their licenses.
for (const path of ['fonts/licenses', 'docs/FONTS.md']) git('cat-file','-e',ref+':'+path);
const payload = ['manifest.json', js, ...runtime, 'fonts', 'docs/FONTS.md', 'docs/USAGE.md', 'docs/CHANGELOG.md', 'docs/ROADMAP.md'];
if (git('status','--porcelain')) console.warn('Packaging HEAD only. Uncommitted changes are excluded.');
mkdirSync(new URL('../dist/',import.meta.url), {recursive:true});
const target = 'dist/word-galpi-'+version+'.zip';
git('archive','--format=zip','--prefix=word-galpi/','--output='+target,ref,'--',...payload);
console.log(ref.slice(0,10),target);
