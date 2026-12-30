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

export function matchingSenses(w,selected){
    const required=selected.filter(t=>!w.tags.includes(t));
    if(!required.length)return w.senses;
    // An unassigned old tag can find the word, but cannot prove a combination.
    if(required.length===1&&previousTags(w).includes(required[0]))return w.senses;
    return w.senses.filter(s=>required.every(t=>autoTags(w,s).includes(t)));
}

// Filtering an old word down to one result must not reassign its legacy tags.
export function wordView(w,senses){
    if(senses.length===w.senses.length)return w;
    return {...w,senses:senses.map(s=>s.auto?s:{...s,auto:[]})};
}

export function renameTag(w,old,name){
    const replace=items=>unique(items.map(t=>t===old?name:t));
    w.tags=replace(w.tags);
    w.auto=replace(w.auto);
    for(const s of w.senses)if(s.auto)s.auto=replace(s.auto);
}
