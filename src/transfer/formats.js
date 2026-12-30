import { languages, prefs } from '../domain/language.js';
import { normalize, key, wordKey, uid, unique } from '../domain/text.js';
import { tagsOf, autoTags } from '../domain/tags.js';
import { makeWord, appendRow, validateWord, detailValue } from '../domain/words.js';

export const columns={Word:'표제어',Meaning:'뜻',Reading:'발음',PartOfSpeech:'유형',Example:'예문',Translation:'번역',Nuance:'뉘앙스',Language:'언어',Tags:'태그'};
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
        const values={Word:w.term,Language:languages[w.lang]};
        const tagList=items=>items.map(t=>t.replace(/\s+/g,'_')).join(' ');
        const backs=[];
        for(const s of w.senses){
            const row={...values,Tags:tagList(unique([...w.tags,...autoTags(w,s)])),GalpiID:w.id+'-'+s.id,Meaning:s.meaning,Reading:s.reading,PartOfSpeech:detailValue(w.lang,s,'pos'),Nuance:detailValue(w.lang,s,'nuance'),
                Example:s.examples.map(e=>e.sentence).filter(Boolean).join(' / '),Translation:s.examples.map(e=>e.translation).filter(Boolean).join(' / ')};
            if(simple)backs.push(fields.filter(id=>!['Word','Tags'].includes(id)).map(k=>row[k]).filter(Boolean).join(' · '));
            else lines.push(order.map(k=>tsvCell(row[k])).join('\t'));
        }
        if(simple){
            const note={Front:w.term,Back:backs.join(' ／ '),Tags:tagList(tagsOf(w))};
            lines.push(order.map(k=>tsvCell(note[k])).join('\t'));
        }
    }
    return lines.join('\n')+'\n';
}

export function legacy(cards) {
    const words=new Map();
    for(const c of cards){
        if(typeof c.term!=='string'||!c.term.trim()||typeof c.meaning!=='string'||!c.meaning.trim()||typeof c.sentence!=='string')throw Error('이전 백업에 잘못된 항목이 있어요.');
        const row={...c,lang:'en',pos:c.form||'기타',form:c.term,pairs:c.chunk||''};
        const k=wordKey(row);
        const w=words.get(k)||makeWord(row);
        const dest=w.senses.find(s=>key(s.meaning)===key(row.meaning))?.id||'new';
        const s=appendRow(w,row,dest,prefs(),['translation','nuance','pairs']);
        s.cards[0].due=Number(c.due)||0;
        s.cards[0].interval=[0,1,3,7,14,30,60][c.level]||0;
        words.set(k,w);
    }
    return [...words.values()];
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
