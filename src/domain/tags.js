import { unique } from './text.js';

// Old v2 records had only word.auto. An explicit sense.auto (even empty)
// distinguishes an edited record with unresolved tags from a single old sense.
const singleLegacy=w=>w.senses.length===1&&w.senses[0].auto===undefined;
export const previousTags=w=>singleLegacy(w)?[]:w.auto;
export const autoTags=(w,s)=>s.auto??(singleLegacy(w)?w.auto:[]);
export const tagsOf=w=>unique([...w.auto,...w.tags,...w.senses.flatMap(s=>s.auto||[])]);

// Only call on a draft, before adding or removing meanings.
export function prepareTags(w){
    if(singleLegacy(w)){
        w.senses[0].auto=w.auto;
        w.auto=[];
    }
    for(const s of w.senses)s.auto??=[];
}

// Filtering an old word down to one result must not reassign its legacy tags.
export function wordView(w,senses){
    if(senses.length===w.senses.length)return w;
    return {...w,senses:senses.map(s=>s.auto?s:{...s,auto:[]})};
}

export function commonTagCounts(words){
    const counts=new Map();
    for(const w of words){
        for(const name of new Set(w.tags))counts.set(name,(counts.get(name)||0)+1);
    }
    return counts;
}

export function renameCommonTag(w,old,name){
    w.tags=unique(w.tags.map(t=>t===old?name:t));
}
