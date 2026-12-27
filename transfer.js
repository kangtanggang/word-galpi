import {legacy,validateWord,wordKey,uid,tagsOf,languages,normalize} from './core.js';
import {check} from './view.js';

const columns={Word:'표제어',Meaning:'뜻',Reading:'발음',PartOfSpeech:'유형',Example:'예문',Translation:'번역',Nuance:'뉘앙스',Language:'언어',Tags:'태그'};
function tsvCell(value){
    const s=normalize(value);
    return /["\t\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}
export function tsv(words,fields=Object.keys(columns),simple=false){
    const order=simple?['Front','Back',...(fields.includes('Tags')?['Tags']:[])]:['GalpiID',...fields];
    const lines=['#separator:Tab','#html:false'];
    if(order.includes('Tags'))lines.push('#tags column:'+(order.indexOf('Tags')+1));
    lines.push('#columns:'+order.join('\t'));
    for(const w of words){
        const values={Word:w.term,Language:languages[w.lang],Tags:tagsOf(w).map(t=>t.replace(/\s+/g,'_')).join(' ')};
        const backs=[];
        for(const s of w.senses){
            const row={...values,GalpiID:w.id+'-'+s.id,Meaning:s.meaning,Reading:s.reading,PartOfSpeech:s.pos,Nuance:s.nuance,
                Example:s.examples.map(e=>e.sentence).filter(Boolean).join(' / '),Translation:s.examples.map(e=>e.translation).filter(Boolean).join(' / ')};
            if(simple)backs.push(fields.filter(id=>!['Word','Tags'].includes(id)).map(k=>row[k]).filter(Boolean).join(' · '));
            else lines.push(order.map(k=>tsvCell(row[k])).join('\t'));
        }
        if(simple)lines.push(order.map(k=>tsvCell(({Front:w.term,Back:backs.join(' ／ '),Tags:values.Tags})[k])).join('\t'));
    }
    return lines.join('\n')+'\n';
}
function download(file,raw){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([raw],{type:file.endsWith('json')?'application/json':'text/tab-separated-values;charset=utf-8'}));
    link.download=file;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
export function restore(data,words){
    const items=data?.format==='galpi-v1'&&Array.isArray(data.cards)?legacy(data.cards):data?.format==='galpi-v2'?data.words:null;
    if(!Array.isArray(items))throw Error('갈피 JSON 백업인지 확인해 주세요.');
    const seen=new Set(words.map(wordKey)),ids=new Set(words.map(w=>w.id)),fresh=[];
    for(const w of items){
        validateWord(w);
        if(seen.has(wordKey(w)))continue;
        if(ids.has(w.id))w.id=uid();
        seen.add(wordKey(w));ids.add(w.id);
        fresh.push(w);
    }
    return {fresh,skipped:items.length-fresh.length};
}
export function transfer(a,subset,words){
    const {$,show,guard,status}=a;
    const old=a.context().extensionSettings.galpiNotebook;
    show(`<h2>백업과 내보내기</h2>
        <div class="box"><b>갈피 백업 · 전체 ${words.length}개</b>
        <p class="hint">뜻, 원문, 화자, 태그, 복습 기록을 포함해요. 설정과 연결 프로필은 제외해요.</p>
        <div class="actions"><button id="backup">JSON 저장</button><button id="restore">불러오기</button></div>
        <input id="file" type="file" accept=".json,application/json" hidden>
        <p class="hint">시제품과 현재 버전의 백업을 지원해요. 같은 언어의 기존 표제어는 건너뛰어요.</p></div>
        ${old?.cards?.length?'<div class="box"><b>시제품에서 이전</b><p class="hint">이전 설정에 남은 카드를 먼저 백업하세요. 복사 후 별도 확인을 거쳐 이전 데이터를 정리할 수 있어요.</p><div class="actions"><button id="oldBackup">이전 백업</button><button id="oldImport">가져오기</button></div></div>':''}
        <hr><h2>Anki 내보내기</h2><p class="hint">선택 또는 검색 결과 ${subset.length}개 · 일정 동기화 없음</p>
        <label>형식<select id="layout"><option value="simple">기본 노트 · 앞면과 뒷면</option><option value="fields">필드별 · 의미마다 한 행</option></select></label>
        <div class="two">${Object.entries(columns).map(([id,label])=>check('out'+id,label,true,['Word','Meaning'].includes(id)?'disabled':'')).join('')}</div>
        <p class="hint">기본 노트는 첫 열이 같은 기존 단어와 겹칠 수 있어요. 가져올 때 중복 처리 설정을 확인하세요.</p>
        <div class="actions"><button class="primary" id="anki">Anki TSV 저장</button></div>`);
    const date=new Date().toISOString().slice(0,10);
    $('#anki').onclick=()=>{
        if(!subset.length)return status('내보낼 단어가 없어요.',true);
        download('Galpi-Anki-'+date+'.tsv',tsv(subset,Object.keys(columns).filter(id=>$('#out'+id).checked),$('#layout').value==='simple'));
    };
    $('#backup').onclick=()=>download('Galpi-'+date+'.json',JSON.stringify({format:'galpi-v2',words}));
    $('#restore').onclick=()=>$('#file').click();
    async function merge(data,migrate=false){
        const {fresh,skipped}=restore(data,words);
        if(!confirm(fresh.length+'개를 추가하고 기존 표제어 '+skipped+'개를 건너뛸까요?'))return;
        await a.db.commit(fresh);
        if(migrate&&!skipped&&confirm('이전이 끝났어요. 실리태번 설정에서 복사한 시제품 카드 목록을 비울까요?')){
            old.cards=[];a.persist();
        }
        await a.library();status(fresh.length+'개 추가 · '+skipped+'개 중복');
    }
    $('#file').onchange=guard(async e=>{
        const file=e.target.files[0];e.target.value='';
        if(!file)return;
        if(file.size>64*1024*1024)throw Error('64MB 이하의 백업을 선택하세요.');
        await merge(JSON.parse(await file.text()));
    },true);
    if(old?.cards?.length){
        const data={format:'galpi-v1',cards:old.cards};
        $('#oldBackup').onclick=()=>download('Galpi-v1-'+date+'.json',JSON.stringify(data));
        $('#oldImport').onclick=guard(()=>merge(data,true),true);
    }
}
