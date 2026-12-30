import { key, normalize } from './text.js';
import { hanPairs } from './chinese-forms.js';

// A script match never determines word identity or a review card.
let lookup;
export function simplified(text){
    if(!/\p{Script=Han}/u.test(text))return text;
    if(!lookup){
        lookup=new Map();
        for(let i=0;i<hanPairs.length;i+=2)lookup.set(hanPairs[i],hanPairs[i+1]);
    }
    return text.replace(/\p{Script=Han}/gu,c=>lookup.get(c)??c);
}

export function otherSpelling(term,value){
    if(typeof value!=='string')return '';
    const alt=normalize(value).replace(/^(?:简体|繁体|簡體|繁體|간체|번체)\s*[:：]\s*/u,'');
    if(!alt||key(alt)===key(term)||alt.length!==term.length||!/^[\p{Script=Han}…· ]+$/u.test(alt))return '';
    // A different Chinese word is not a spelling. Do not accept a pair of
    // distinct traditional forms that merely share a simplified character.
    return simplified(term)===alt||simplified(alt)===term?alt:'';
}

// Prefer the exact contextual variant (e.g. 髮 vs 發). Older entries may
// only have one spelling. Compare in one direction, never 髮 against 發.
export function alternateMatch(term,variant,query,folded){
    if(variant)return key(variant).includes(query);
    return (query!==folded&&term.includes(folded))||simplified(term).includes(query);
}

export function savedSpellings(rows,keys){
    const matches=new Map();
    // Index the short request, not the entire vocabulary. Use exact spellings
    // when supplied and compare fallback candidates only for matching lengths.
    const exact=new Map(),fallback=new Map();
    function add(map,id,value){
        if(!map.has(id))map.set(id,[]);
        map.get(id).push(value);
    }
    for(const r of rows){
        if(r.lang!=='zh')continue;
        if(r.variants)add(exact,key(r.variants),r);
        else{
            const t=key(r.term);
            add(fallback,t.length,{r,t,folded:simplified(t)});
        }
    }
    if(!exact.size&&!fallback.size)return matches;
    for(const id of keys){
        if(!id.startsWith('zh|'))continue;
        const t=id.slice(3);
        for(const r of exact.get(t)||[])add(matches,r,t);
        const candidates=fallback.get(t.length);
        if(!candidates)continue;
        const folded=simplified(t);
        for(const item of candidates){
            if(item.t!==t&&(item.t===folded||item.folded===t))add(matches,item.r,t);
        }
    }
    return matches;
}
