import { kinds, addCards, blank } from './cards.js';
import { languages, fieldsFor, detailKeys, tagKeys } from './language.js';
import { posLabel } from './grammar.js';
import { key, uid, unique, normalize } from './text.js';
import { prepareTags } from './tags.js';

// Read legacy galpi-v2 fields without changing the record during review or export.
const oldNuance=['register','caution'];
const oldRelations=['synonyms','antonyms'];
const legacyKeys=['related','inflection','count','transitivity','classifier','separable','polyphone','honorific',...oldNuance,...oldRelations];
// Older separable entries can contain free-form examples as well as plain labels.
function separableLabel(lang,sense){
    return lang==='zh'&&sense.pos==='동사'&&sense.separable==='이합사';
}
function previousKey(lang,id){
    if(id==='pos')return lang==='en'?'count':lang==='ja'?'transitivity':'classifier';
    if(id==='pairs')return 'related';
    if(id==='family'&&lang!=='zh')return 'inflection';
    return null;
}
export function detailValue(lang,sense,id){
    if(id==='nuance'){
        const notes=[sense.nuance,...oldNuance.map(k=>sense[k])];
        if(lang==='zh'){
            if(!separableLabel(lang,sense))notes.push(sense.separable);
            if(sense.polyphone)notes.push('다른 독음 '+sense.polyphone);
        }
        return unique(notes).join(' / ');
    }
    if(id==='relations')return unique([sense.relations,
        sense.synonyms&&'유의어 '+sense.synonyms,sense.antonyms&&'반의어 '+sense.antonyms]).join(' / ');
    const key=previousKey(lang,id);
    const value=sense[id]||'',old=key&&sense[key];
    if(key==='count'){
        const labelFromPos=posLabel(lang,value);
        if(!old||value!=='명사'&&value!=='')return labelFromPos;
        const label=old.replace(/^\[(.+)\]$/,'$1');
        return posLabel(lang,(value+' ['+label+']').trim());
    }
    if(key==='classifier'){
        if(separableLabel(lang,sense))return '동사 · 이합사';
        if(value==='명사'&&old)return '명사 · 양사 '+old.replace(/^양사\s*[:：]?\s*/,'');
        return value;
    }
    if(!old||value===old)return value;
    if(key==='transitivity')return value==='동사'||!value?old:value+' · '+old;
    return [...new Set([old,value].filter(Boolean))].join(' / ');
}
export function editDetail(lang,sense,id,text){
    if(normalize(detailValue(lang,sense,id))===normalize(text))return;
    const old=previousKey(lang,id);
    if(lang==='zh'){
        if(id==='pos'&&separableLabel(lang,sense))delete sense.separable;
        if(id==='nuance'){
            if(!separableLabel(lang,sense))delete sense.separable;
            delete sense.polyphone;
        }
    }
    if(old)delete sense[old];
    if(id==='nuance')for(const key of oldNuance)delete sense[key];
    if(id==='relations')for(const key of oldRelations)delete sense[key];
    sense[id]=normalize(text);
}

export function makeWord(row) {
    return {id:uid(),term:row.term,lang:row.lang,star:false,added:Date.now(),tags:[],auto:[],senses:[]};
}
export function hasExample(sense,row){
    return sense.examples.some(x=>key(x.sentence)===key(row.sentence)&&key(x.form)===key(row.form));
}
export function appendRow(w,row,destination,settings,keep,tags=[]) {
    let sense=w.senses.find(s=>s.id===destination);
    if(!sense && destination!=='new')throw Error('저장할 뜻을 선택하세요.');
    prepareTags(w);
    if(!sense){
        sense={id:uid(),meaning:row.meaning,pos:row.pos,auto:[],examples:[],cards:[]};
        const fields=fieldsFor(w.lang);
        for(const id of detailKeys(w.lang))if(Object.hasOwn(fields,id)&&keep.includes(id)&&row[id])sense[id]=row[id];
        w.senses.push(sense);
    }
    if(w.lang==='zh'&&!sense.variants&&row.variants&&key(row.variants)!==key(w.term))sense.variants=row.variants;
    if(!hasExample(sense,row)){
        sense.examples.push({id:uid(),form:row.form,sentence:row.sentence,source:row.source||'',
            translation:keep.includes('translation')?row.translation||'':'',literal:keep.includes('literal')?row.literal||'':''});
    }
    const auto=tagKeys.filter(id=>keep.includes(id)).flatMap(id=>row[id]||[]);
    sense.auto=unique([...sense.auto,...auto]);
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
        if(s?.auto!==undefined&&!list(s.auto))invalid();
        if(!validId(s?.id)||!str(s.meaning)||!key(s.meaning)||!str(s.pos)||!Array.isArray(s.cards)||!Array.isArray(s.examples))invalid();
        for(const ex of s.examples)if(!validId(ex?.id)||![ex.form,ex.sentence,ex.translation,ex.literal,ex.source].every(str))invalid();
        for(const card of s.cards)if(!Object.hasOwn(kinds,card.type)||!Number.isFinite(card.due)||!Number.isFinite(card.interval)
            ||(card.learningMinutes!==undefined&&(![1,6,10].includes(card.learningMinutes)||card.interval!==0||!card.due))
            ||(card.type==='gap'&&!s.examples.some(ex=>ex.id===card.ref&&blank(ex)!==null)))invalid();
        for(const id of [...detailKeys(w.lang),...legacyKeys])if(s[id]!=null&&!str(s[id]))invalid();
    }
    return w;
}
