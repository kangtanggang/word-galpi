import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
const path=s=>new URL(s,import.meta.url);
const read=s=>readFileSync(path(s),'utf8');
const modules=readdirSync(path('../')).filter(s=>s.endsWith('.js')).map(file=>{
    const src=read('../'+file);
    const names=[...src.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(m=>m[1]);
    const code=src.replace(/^import (\{[^}]+\}) from '(.+)';$/gm,'const $1=load("$2");').replace(/^export /gm,'').replaceAll('import(', 'lazy(');
    return `"./${file}":()=>{\n${code}\n return {${names.join(',')}};}`;
});
const js=`(()=>{const modules={${modules.join(',\n')}};const cache={};function load(id){return cache[id]??=modules[id]();}async function lazy(id){return load(id);}load('./index.js');})();`;
mkdirSync(path('../dist/'),{recursive:true});
const {version}=JSON.parse(read('../manifest.json'));
writeFileSync(path('../dist/word-galpi-demo.html'),read('../demo/template.html').replace('{{VERSION}}',version).replace('/*EXTENSION*/',()=>js));
