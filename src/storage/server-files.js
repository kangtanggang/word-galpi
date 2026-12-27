import { indexFile, isPage } from './notebook.js';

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
            if(name===indexFile && r.status===404){
                const url=fileURL(indexFile);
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
