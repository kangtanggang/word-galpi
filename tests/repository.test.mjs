import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runtimeFiles, resolveModule} from '../tools/modules.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const manifest=JSON.parse(read('manifest.json'));
const files=runtimeFiles(manifest.js);

function dependencies(file,includeLazy){
    const source=read(file);
    const imports=[...source.matchAll(/^import .+ from ['"]([^'"]+)['"]/gm)];
    if(includeLazy)imports.push(...source.matchAll(/\bimport\(['"]([^'"]+)['"]\)/g));
    return imports.map(m=>resolveModule(file,m[1]));
}

function graph(includeLazy){
    const visited=new Set(),stack=[];
    function visit(file){
        assert.ok(!stack.includes(file),'Import cycle: '+[...stack,file].join(' -> '));
        if(visited.has(file))return;
        assert.ok(files.includes(file),stack.at(-1)+' -> '+file);
        stack.push(file);
        for(const next of dependencies(file,includeLazy))visit(next);
        stack.pop();
        visited.add(file);
    }
    visit(manifest.js);
    return [...visited].sort();
}

test('manifest, module paths, cycles and lazy startup',async()=>{
    assert.match(manifest.version,/^\d+\.\d+\.\d+$/);
    assert.deepEqual(readdirSync(root).filter(name=>name.endsWith('.js')),[manifest.js]);
    assert.deepEqual(graph(false),[manifest.js,'src/selection.js','src/storage/server-files.js']);
    assert.deepEqual(graph(true),files);
    // The entry mounts the launcher. All other modules must import without a DOM or server.
    execFileSync(process.execPath,['--check',manifest.js],{cwd:root});
    for(const file of files.slice(1))await import(new URL(file,root));
});

test('domain, storage and shared UI have one-way dependencies',()=>{
    for(const file of files){
        const layer=file.split('/')[1];
        if(!['domain','storage','ui'].includes(layer))continue;
        for(const next of dependencies(file,true)){
            assert.ok(next.startsWith('src/domain/')||next.startsWith('src/'+layer+'/'),file+' -> '+next);
        }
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
