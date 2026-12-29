import { types } from './language.js';

const countLabels={
    C:'명사 · 셀 수 있음',
    U:'명사 · 셀 수 없음',
    'C/U':'명사',
    'U/C':'명사'
};

// Normalize both old saved labels and responses from older prompt copies.
export function posLabel(lang,pos){
    if(lang==='en'){
        if(pos==='명사 · 셀 수 있는 용법과 없는 용법 모두 가능')return '명사';
        const match=pos.match(/^(?:명사\s*(?:·\s*)?)?\[?\s*([CU](?:\s*\/\s*[CU])?)\s*\]?$/i);
        if(match){
            const code=match[1].replace(/\s/g,'').toUpperCase();
            return countLabels[code]??pos;
        }
    }
    if(lang==='zh'){
        if(pos==='이합사')return '동사 · 이합사';
        const classifier=pos.match(/^(.+?)\s*·\s*양사\s*(.*)$/);
        if(classifier){
            const [,base,value]=classifier;
            return base==='명사'&&value?'명사 · 양사 '+value:base;
        }
    }
    return pos;
}

// Grammar hints belong to the sense, not to the set of searchable type tags.
export function typeTag(lang,pos){
    if(lang==='ja'&&['자동사','타동사'].includes(pos))return '동사';
    const base=pos.split(' · ',1)[0];
    return types.includes(base)?base:'';
}
