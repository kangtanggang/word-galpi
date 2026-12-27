import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const manifest=JSON.parse(read('manifest.json'));
const files=readdirSync(root).filter(s=>s.endsWith('.js'));

test('manifest, module syntax and lazy startup',()=>{
    assert.ok(files.includes(manifest.js));
    assert.match(manifest.version,/^\d+\.\d+\.\d+/);
    const immediate=new Set();
    function walk(f){
        if(immediate.has(f))return;
        immediate.add(f);
        for(const m of read(f).matchAll(/^import .+ from ['"]\.\/([^'"]+)['"]/gm))walk(m[1]);
    }
    walk(manifest.js);
    assert.deepEqual([...immediate].sort(),['index.js','selection.js']);
    for(const f of files){
        execFileSync(process.execPath,['--check',fileURLToPath(new URL(f,root))]);
        for(const [,name] of read(f).matchAll(/(?:from\s+|import\()['"]\.\/([^'"]+)['"]/g))
            assert.ok(files.includes(name),f+' -> '+name);
    }
});
test('local documentation links and release notes',()=>{
    assert.ok(read('CHANGELOG.md').includes(manifest.version));
    for(const dir of ['','docs/']){
        for(const f of readdirSync(new URL(dir,root)).filter(p=>p.endsWith('.md'))){
            for(const [,link] of read(dir+f).matchAll(/\]\(([^)\s]+)\)/g)){
                if(/^(https?:|#)/.test(link))continue;
                const dest=new URL(link,new URL(dir+f,root));
                assert.ok(dest.href.startsWith(root.href)&&existsSync(dest),f+' -> '+link);
            }
        }
    }
});
