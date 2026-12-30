import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { runtimeFiles, resolveModule } from './modules.mjs';

const path = name => new URL('../' + name, import.meta.url);
const read = name => readFileSync(path(name), 'utf8');
const { version, js: entry } = JSON.parse(read('manifest.json'));
const files = runtimeFiles(entry);

// The offline demo uses module factories so it also works from a local HTML file.
function factory(file) {
    const src = read(file);
    const names = [...src.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(m => m[1]);
    function id(specifier) {
        const target = resolveModule(file, specifier);
        if (!files.includes(target)) throw Error(file + ' -> ' + target);
        return JSON.stringify(target);
    }
    const code = src
        .replace(/^import (\{[^}]+\}) from ['"]([^'"]+)['"];$/gm,
            (_, bindings, spec) => 'const ' + bindings + '=load(' + id(spec) + ');')
        .replace(/^export /gm, '')
        .replace(/\bimport\.meta\.url\b/g, 'new URL(' + JSON.stringify(file) + ',document.baseURI)')
        .replace(/\bimport\(['"]([^'"]+)['"]\)/g, (_, spec) => 'lazy(' + id(spec) + ')');
    return `${JSON.stringify(file)}:()=>{\n${code}\nreturn {${names.join(',')}};}`;
}

const js = `(()=>{
    const modules={${files.map(factory).join(',\n')}};
    const cache={};
    function load(id){return cache[id]??=modules[id]();}
    async function lazy(id){return load(id);}
    load(${JSON.stringify(entry)});
})();`;
mkdirSync(path('dist/'), { recursive: true });
rmSync(path('dist/fonts/'), { recursive: true, force: true });
cpSync(path('fonts/'), path('dist/fonts/'), { recursive: true });
writeFileSync(path('dist/word-galpi-demo.html'), read('demo/template.html')
    .replace('{{VERSION}}', version).replace('/*EXTENSION*/', () => js));
