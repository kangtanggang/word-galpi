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

// No entry in changes means each word keeps its original membership.
export function commonTagDraft(words){
    const counts=commonTagCounts(words),changes=new Map();
    const total=words.length;
    function count(name){
        if(changes.has(name))return changes.get(name)?total:0;
        return counts.get(name)||0;
    }
    function set(name,on){
        if((counts.get(name)||0)===(on?total:0))changes.delete(name);
        else changes.set(name,on);
    }
    function toggle(name){
        const current=count(name);
        if(current===0&&counts.has(name)&&counts.get(name)<total)changes.delete(name);
        else set(name,current!==total);
    }
    function changedWords(){
        if(!changes.size)return [];
        const result=[];
        for(const w of words){
            const tags=new Set(w.tags);
            let changed=false;
            for(const [name,on] of changes){
                if(tags.has(name)===on)continue;
                if(on)tags.add(name);
                else tags.delete(name);
                changed=true;
            }
            if(changed)result.push({...w,tags:[...tags]});
        }
        return result;
    }
    return {count,toggle,add:name=>set(name,true),changedWords};
}
