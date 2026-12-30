import { levels, types, situations, exams } from './language.js';
import { autoTags, previousTags } from './tags.js';
import { readingKey } from './search.js';

const groups={level:Object.values(levels).flat(),type:types,usage:situations,exam:Object.values(exams).flat(),custom:[]};
const category=new Map(Object.entries(groups).flatMap(([id,names])=>names.map(name=>[name,id])));
const groupOf=name=>category.get(name)||'custom';

export function tagCatalog(words,custom){
    const counts=Object.fromEntries(Object.keys(groups).map(id=>[id,new Map()]));
    function add(id,name){
        const map=counts[id];
        map.set(name,(map.get(name)||0)+1);
    }
    for(const w of words){
        const tags=new Set([...w.auto,...w.senses.flatMap(s=>s.auto||[])]);
        for(const name of tags)if(groupOf(name)!=='custom'||!w.tags.includes(name))add(groupOf(name),name);
        for(const name of new Set(w.tags))add('custom',name);
    }
    const pins=new Set(custom.filter(t=>t.pin).map(t=>t.name));
    const catalog={};
    for(const [id,map] of Object.entries(counts)){
        const names=id==='custom'?[...map.keys()]:groups[id].filter(name=>map.has(name));
        names.sort((a,b)=>Number(pins.has(b))-Number(pins.has(a)));
        catalog[id]=new Map(names.map(name=>[name,map.get(name)]));
    }
    return catalog;
}

// A tag on the word applies to all senses. Free-form tags on a sense still
// have to match that same sense, even when displayed under 사용자 지정.
export function senseFilter(selected,mode='any'){
    const required=Object.entries(selected).filter(([id,names])=>id!=='custom'&&names.length).map(([,names])=>names);
    const custom=selected.custom||[];
    if(!required.length&&!custom.length)return w=>w.senses;
    return w=>{
        let checks=required;
        if(custom.length){
            const missing=custom.filter(t=>!w.tags.includes(t));
            const free=missing.filter(t=>groupOf(t)==='custom');
            if(mode==='all'){
                if(missing.length!==free.length)return [];
                checks=required.concat(free.map(t=>[t]));
            }else if(missing.length===custom.length){
                if(!free.length)return [];
                checks=required.concat([free]);
            }
        }
        if(!checks.length)return w.senses;
        // Unassigned legacy tags can find the word, never establish a combination.
        if(checks.length===1&&checks[0].some(t=>previousTags(w).includes(t)))return w.senses;
        return w.senses.filter(s=>{
            const tags=autoTags(w,s);
            return checks.every(names=>names.some(t=>tags.includes(t)));
        });
    };
}

export function sortWords(words,order,scope){
    if(order!=='dictionary')return words.sort((a,b)=>order==='oldest'?a.added-b.added:b.added-a.added);
    const rank={en:0,ja:1,zh:2};
    const collators={en:new Intl.Collator('en',{sensitivity:'base'}),ja:new Intl.Collator('ja'),zh:new Intl.Collator('zh-CN')};
    const keys=new Map();
    for(const w of words){
        const reading=w.lang==='en'?'':scope(w).find(s=>s.reading?.trim())?.reading;
        keys.set(w,reading?readingKey(w.lang,reading.trim().toLowerCase()):w.term);
    }
    return words.sort((a,b)=>rank[a.lang]-rank[b.lang]||
        collators[a.lang].compare(keys.get(a),keys.get(b))||collators[a.lang].compare(a.term,b.term));
}

export function updateTagViews(library,old,name){
    for(const view of Object.values(library.views)){
        for(const [id,names] of Object.entries(view.groups)){
            if(!names.includes(old))continue;
            view.groups[id]=names.filter(t=>t!==old);
            const to=id==='custom'?'custom':groupOf(name);
            if(name&&!view.groups[to].includes(name))view.groups[to].push(name);
        }
    }
}
