import { typeTag } from './grammar.js';
import { levels, types, situations, exams } from './language.js';
import { autoTags, previousTags } from './tags.js';
import { readingKey } from './search.js';

const groups={level:Object.values(levels).flat(),type:types,usage:situations,exam:Object.values(exams).flat(),custom:[]};
const category=new Map(Object.entries(groups).flatMap(([id,names])=>names.map(name=>[name,id])));
const groupOf=name=>category.get(name)||'custom';

// Keep legacy labels in the backup, but base live filters on the edited POS.
const oldUsage=new Map([['일상회화','구어'],['문어체','문어'],['격식체','격식']]);
const retired=new Set('감정묘사 행동묘사 외모묘사 대화 연애 갈등 전투 판타지 JLPT JPT EJU HSK HSKK BCT'.split(' '));
function filterLabels(tags,pos=''){
    const labels=tags.filter(t=>!retired.has(t)&&(!pos||!types.includes(t))).map(t=>oldUsage.get(t)||t);
    if(pos)labels.push(pos);
    return labels;
}
function senseLabels(w,s){
    return filterLabels(autoTags(w,s),typeTag(w.lang,s.pos||''));
}

export function tagCatalog(words,custom){
    const counts=Object.fromEntries(Object.keys(groups).map(id=>[id,new Map()]));
    function add(id,name){
        const map=counts[id];
        map.set(name,(map.get(name)||0)+1);
    }
    for(const w of words){
        const tags=new Set([...filterLabels(previousTags(w)),...w.senses.flatMap(s=>senseLabels(w,s))]);
        for(const name of tags)if(groupOf(name)!=='custom'||!w.tags.includes(name))add(groupOf(name),name);
        for(const name of new Set(w.tags))add('custom',name);
    }
    const pins=new Set(custom.filter(t=>t.pin).map(t=>t.name));
    const catalog={};
    for(const [id,map] of Object.entries(counts)){
        const names=id==='custom'?[...map.keys()]:groups[id].filter(name=>map.has(name));
        if(id==='custom')names.sort((a,b)=>Number(pins.has(b))-Number(pins.has(a)));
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
        if(checks.length===1&&previousTags(w).length){
            const old=filterLabels(previousTags(w));
            if(checks[0].some(t=>old.includes(t)))return w.senses;
        }
        return w.senses.filter(s=>{
            const tags=senseLabels(w,s);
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
    for(const {groups} of Object.values(library.views)){
        if(!groups.custom.includes(old))continue;
        groups.custom=groups.custom.filter(t=>t!==old);
        if(name&&!groups.custom.includes(name))groups.custom.push(name);
    }
}
