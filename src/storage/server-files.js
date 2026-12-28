export const settingsFile='Galpi_settings.json';
export const promptsFile='Galpi_prompts.json';
export const isPage=name=>/^Galpi_v2_[0-9a-z]+-[0-9a-z]+-[0-9a-z]+\.txt$/.test(name);

export function settingsData(file){
    if(file?.format!=='galpi-settings-v1'||typeof file.settings?.enabled!=='boolean')
        throw Error('Galpi_settings.json 형식을 확인해 주세요. 파일은 변경하지 않았어요.');
    return file.settings;
}

const fileURL=name=>'/user/files/'+name;
const utf8=new TextEncoder();

async function encode(text,compress) {
    let data=utf8.encode(text);
    if(compress && data.length>4096 && typeof CompressionStream==='function' && typeof DecompressionStream==='function'){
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
        async read(name,optional=false) {
            const r=await fetch(fileURL(name),{cache:'no-store'});
            if(optional && r.status===404 && !r.redirected){
                const url=fileURL(name);
                const check=await (await post('verify',{urls:[url]})).json();
                if(check[url]===false)return null;
            }
            if(!r.ok||r.redirected)throw Error(name+' 파일을 읽지 못했어요. 다시 열어 주세요.');
            const raw=new Uint8Array(await r.arrayBuffer());
            if(name.endsWith('.json')){
                try {
                    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
                    if(data && typeof data==='object' && !Array.isArray(data))return data;
                }catch{}
                throw Error(name+' 파일이 올바른 JSON이 아니에요. 동기화 상태를 확인해 주세요.');
            }
            if(raw[0]===31 && raw[1]===139){
                if(typeof DecompressionStream!=='function')throw Error('압축을 지원하는 최신 브라우저로 열어 주세요.');
                return JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
            }
            return JSON.parse(new TextDecoder().decode(raw));
        },
        async write(name,value){
            const plain=name.endsWith('.json');
            const data=await encode(JSON.stringify(value,null,plain?2:0),!plain);
            const saved=await (await post('upload',{name,data})).json();
            if(saved.path!==fileURL(name)&&saved.path!==fileURL(name).slice(1))throw Error('서버가 다른 저장 경로를 반환했어요.');
        },
        async retire(name){
            if(isPage(name))await post('delete',{path:fileURL(name)});
        }
    };
}
