import {uid,wordKey,validateWord} from './core.js';

// The small directory maps normalized headwords to immutable pages. The last write
// publishes the directory, so a failed page upload cannot corrupt the live version.
const root='Galpi_v2_index.txt';
const pageSize=128;
const isPage=name=>/^Galpi_v2_[0-9a-z]+-[0-9a-z]+-[0-9a-z]+\.txt$/.test(name);
const fileURL=name=>'/user/files/'+name;
const utf8=new TextEncoder();

async function encode(text) {
    let data=utf8.encode(text);
    if(data.length>4096 && typeof CompressionStream==='function' && typeof DecompressionStream==='function'){
        const stream=new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
        data=new Uint8Array(await new Response(stream).arrayBuffer());
    }
    let raw='';
    for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384));
    return btoa(raw);
}
export function serverFiles(context) {
    async function post(endpoint,payload){
        const r=await fetch('/api/files/'+endpoint,{method:'POST',headers:context().getRequestHeaders(),body:JSON.stringify(payload)});
        if(!r.ok || r.redirected)throw Error('서버 파일 요청 실패 ('+r.status+'). 로그인 상태와 저장 공간을 확인해 주세요.');
        return r;
    }
    return {
        async read(name) {
            const r=await fetch(fileURL(name),{cache:'no-store'});
            if(name===root && r.status===404){
                const url=fileURL(root);
                const check=await (await post('verify',{urls:[url]})).json();
                if(check[url]===false)return null;
            }
            if(!r.ok||r.redirected)throw Error('저장된 갈피 파일을 읽지 못했어요. 다시 열어 주세요.');
            const raw=new Uint8Array(await r.arrayBuffer());
            if(raw[0]===31 && raw[1]===139){
                if(typeof DecompressionStream!=='function')throw Error('압축을 지원하는 최신 브라우저로 열어 주세요.');
                return JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
            }
            return JSON.parse(new TextDecoder().decode(raw));
        },
        async write(name,value){
            const data=await encode(JSON.stringify(value));
            const saved=await (await post('upload',{name,data})).json();
            if(saved.path!==fileURL(name)&&saved.path!==fileURL(name).slice(1))throw Error('서버가 다른 저장 경로를 반환했어요.');
        },
        async retire(name){
            if(isPage(name))await post('delete',{path:fileURL(name)});
        }
    };
}
async function parallel(tasks) {
    let i=0;
    async function worker(){while(i<tasks.length)await tasks[i++]();}
    await Promise.all(Array.from({length:Math.min(tasks.length,4)},worker));
}
export function notebook(files) {
    const loaded=new Map(), byKey=new Map(), slots=new Map();
    let index=null;
    const conflict='다른 창에서 단어장이 바뀌었어요. 단어장을 다시 열고 확인해 주세요.';
    async function directory(){
        const obj=await files.read(root);
        if(obj===null)return {version:2,rev:'',pages:[]};
        if(obj.version!==2||typeof obj.rev!=='string'||!Array.isArray(obj.pages)
            ||!obj.pages.every(p=>isPage(p.name)&&Array.isArray(p.keys)))throw Error('지원하지 않는 갈피 저장 형식이에요.');
        return obj;
    }
    function setPage(name,rows) {
        loaded.set(name,rows);
        for(const w of rows){byKey.set(wordKey(w),w);slots.set(w.id,name);}
    }
    async function load(keys=null) {
        index??=await directory();
        const wanted=keys&&new Set(keys);
        const targets=index.pages.filter(p=>!loaded.has(p.name)&&(!wanted||p.keys.some(k=>wanted.has(k))));
        await parallel(targets.map(p=>async()=>{
            const rows=await files.read(p.name);
            if(!Array.isArray(rows)||rows.length!==p.keys.length||rows.some((w,i)=>wordKey(validateWord(w))!==p.keys[i]))throw Error('단어장 일부를 읽을 수 없어요. 새로고침해 주세요.');
            setPage(p.name,rows);
        }));
        return byKey;
    }
    async function commit(changes,remove=[]) {
        if(!changes.length&&!remove.length)return;
        await load(changes.map(wordKey));
        const changed=new Map(), deleted=new Set(remove);
        const spare=index.pages.find(p=>p.keys.length<pageSize);
        if(spare&&!loaded.has(spare.name)&&changes.some(w=>!slots.has(w.id)))await load([spare.keys[0]]);
        for(const w of changes){
            validateWord(w);
            const match=byKey.get(wordKey(w));
            if(match && match.id!==w.id)throw Error('같은 언어에 이미 등록된 표현이에요.');
            changed.set(w.id,w);
        }
        const obsolete=[],next=[],batches=[];
        let fresh=[...changed.values()].filter(w=>!slots.has(w.id));
        for(const p of index.pages){
            const rows=loaded.get(p.name);
            if(!rows||!(rows.some(w=>changed.has(w.id)||deleted.has(w.id))||(fresh.length&&rows.length<pageSize))){
                next.push(p);continue;
            }
            obsolete.push(p.name);
            const updated=rows.filter(w=>!deleted.has(w.id)).map(w=>changed.get(w.id)||w);
            updated.push(...fresh.splice(0,pageSize-updated.length));
            if(updated.length)batches.push(updated);
        }
        for(let i=0;i<fresh.length;i+=pageSize)batches.push(fresh.slice(i,i+pageSize));
        const pages=batches.map(rows=>({name:'Galpi_v2_'+uid()+'.txt',keys:rows.map(wordKey)}));
        const proposed={version:2,rev:uid(),pages:next.concat(pages)};
        const keys=proposed.pages.flatMap(p=>p.keys);
        if(new Set(keys).size!==keys.length)throw Error('같은 표제어가 겹쳐요. 기존 단어를 확인하세요.');
        if((await directory()).rev!==index.rev)throw Error(conflict);
        await parallel(pages.map((p,i)=>()=>files.write(p.name,batches[i])));
        if((await directory()).rev!==index.rev)throw Error(conflict);
        await files.write(root,proposed);
        if((await directory()).rev!==proposed.rev)throw Error(conflict);
        index=proposed;
        for(const name of obsolete){
            for(const w of loaded.get(name)){byKey.delete(wordKey(w));slots.delete(w.id);}
            loaded.delete(name);
        }
        pages.forEach((p,i)=>setPage(p.name,batches[i]));
        // Only retire pages previously owned by this notebook, after publication.
        void parallel(obsolete.map(name=>()=>files.retire(name).catch(()=>{})));
    }
    return {load,commit,byKey};
}
