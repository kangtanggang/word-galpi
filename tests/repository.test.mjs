import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runtimeFiles, resolveModule} from '../tools/modules.mjs';
import {createHash} from 'node:crypto';
import {bundledFonts, fontOptions} from '../src/domain/fonts.js';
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

test('release notes and installation docs match the manifest version',()=>{
    const latest=read('docs/CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)$/m);
    assert.equal(latest?.[1],manifest.version);
    for(const name of ['README','USAGE','DEVELOPMENT','SPEC','HANDOFF','DATA_SCHEMA']){
        const firstVersion=read('docs/'+name+'.md').match(/\b\d+\.\d+\.\d+\b/);
        assert.equal(firstVersion?.[0],manifest.version,name);
    }
    for(const name of ['USAGE','DEVELOPMENT']){
        const zip=read('docs/'+name+'.md').match(/word-galpi-(\d+\.\d+\.\d+)\.zip/);
        assert.equal(zip?.[1],manifest.version,name+' ZIP');
    }
});

test('local documentation links',()=>{
    for(const dir of ['','docs/','.github/ISSUE_TEMPLATE/']){
        for(const f of readdirSync(new URL(dir,root)).filter(p=>p.endsWith('.md'))){
            for(const [,link] of read(dir+f).matchAll(/\]\(([^)\s]+)\)/g)){
                if(/^(https?:|#)/.test(link))continue;
                const dest=new URL(link,new URL(dir+f,root));
                assert.ok(dest.href.startsWith(root.href)&&existsSync(dest),f+' -> '+link);
            }
        }
    }
});

test('bundled fonts are registered, documented and ship with their license',()=>{
    const names=Object.values(bundledFonts).flatMap(font=>Object.keys(font.files)).map(name=>name+'.woff2');
    assert.deepEqual(readdirSync(new URL('fonts/',root)).filter(name=>name!=='licenses').sort(),names.sort());
    assert.deepEqual(readdirSync(new URL('fonts/licenses/',root)).sort(),Object.keys(bundledFonts).map(id=>id+'.txt').sort());
    for(const id of Object.keys(bundledFonts)){
        const license=read('fonts/licenses/'+id+'.txt');
        assert.match(license,/^Copyright/);
        assert.match(license,/SIL OPEN FONT LICENSE Version 1\.1/);
        assert.doesNotMatch(license,/with Reserved Font Name/i);
        assert.ok(Object.values(fontOptions).some(choices=>Object.hasOwn(choices,id)),id);
    }
    const document=read('docs/FONTS.md');
    for(const name of names){
        const data=readFileSync(new URL('fonts/'+name,root));
        assert.equal(data.subarray(0,4).toString(),'wOF2',name);
        assert.ok(document.includes(createHash('sha256').update(data).digest('hex')),name+' checksum');
    }
});
