import { kinds, addCards, blank } from './cards.js';
import { languages, detailKeys } from './language.js';
import { key, uid, unique } from './text.js';

export function makeWord(row) {
    return {id:uid(),term:row.term,lang:row.lang,star:false,added:Date.now(),tags:[],auto:[],senses:[]};
}
export function appendRow(w,row,destination,settings,keep,tags=[]) {
    let sense=w.senses.find(s=>s.id===destination);
    if(!sense && destination!=='new')throw Error('저장할 뜻을 선택하세요.');
    if(!sense){
        sense={id:uid(),meaning:row.meaning,pos:row.pos,examples:[],cards:[]};
        for(const id of detailKeys(w.lang))if(keep.includes(id)&&row[id])sense[id]=row[id];
        w.senses.push(sense);
    }
    if(!sense.examples.some(x=>key(x.sentence)===key(row.sentence)&&key(x.form)===key(row.form))){
        sense.examples.push({id:uid(),form:row.form,sentence:row.sentence,source:row.source||'',
            translation:keep.includes('translation')?row.translation||'':'',literal:keep.includes('literal')?row.literal||'':''});
    }
    const auto=['level','type','exam','usage'].filter(id=>keep.includes(id)).flatMap(id=>row[id]||[]);
    w.auto=unique([...w.auto,...auto]);
    w.tags=unique([...w.tags,...tags]);
    if(settings.study&&settings.auto)addCards(sense,settings.types);
    return sense;
}

export function validateWord(w) {
    const str=v=>typeof v==='string';
    const validId=v=>str(v)&&/^[a-z0-9-]{3,80}$/.test(v);
    const list=v=>Array.isArray(v)&&v.every(str);
    const invalid=()=>{throw Error('단어 데이터의 형식이 잘못됐어요. 원본을 확인하세요.');};
    if(!validId(w?.id)||!Object.hasOwn(languages,w.lang)||!str(w.term)||!key(w.term)||!list(w.tags)||!list(w.auto)
        ||!Array.isArray(w.senses)||!w.senses.length||!Number.isFinite(w.added)) invalid();
    for(const s of w.senses){
        if(!validId(s?.id)||!str(s.meaning)||!key(s.meaning)||!str(s.pos)||!Array.isArray(s.cards)||!Array.isArray(s.examples))invalid();
        for(const ex of s.examples)if(!validId(ex?.id)||![ex.form,ex.sentence,ex.translation,ex.literal,ex.source].every(str))invalid();
        for(const card of s.cards)if(!Object.hasOwn(kinds,card.type)||!Number.isFinite(card.due)||!Number.isFinite(card.interval)
            ||(card.type==='gap'&&!s.examples.some(ex=>ex.id===card.ref&&blank(ex)!==null)))invalid();
        for(const id of detailKeys(w.lang))if(s[id]!=null&&!str(s[id]))invalid();
    }
    return w;
}
