import { alternateMatch, simplified } from './chinese.js';
import { detailKeys } from './language.js';
import { detailValue } from './words.js';
import { autoTags, previousTags } from './tags.js';
import { key, normalize } from './text.js';

// Reading aliases are for lookup only. Keep the spelling and tones in the notebook.
export function readingKey(lang,value){
    if(lang==='ja')return value.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
    if(lang==='zh')return value.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c\s]/g,'').normalize('NFC').replaceAll('ü','v');
    return value;
}

function otherFields(w,s){
    return [...s.examples.flatMap(e=>[e.translation,e.literal,e.source,e.form]),
        detailValue(w.lang,s,'pos'),...w.tags,...previousTags(w),...autoTags(w,s),
        ...detailKeys(w.lang).map(id=>detailValue(w.lang,s,id))].filter(Boolean);
}

// Build only the part of the index used in this search, and discard it on leaving the list.
export function searchIndex(){
    const cache=new WeakMap();
    return (mode,text)=>{
        const query=key(text);
        const folded=mode!=='example'&&/\p{Script=Han}/u.test(query)?simplified(query):'';
        const aliases={ja:readingKey('ja',query),zh:readingKey('zh',query)};
        function matches(w,s){
            if(!query&&mode!=='example')return true;
            if(!cache.has(s))cache.set(s,{});
            const entry=cache.get(s);
            if(mode!=='example'){
                entry.word??=[w.term,s.meaning,s.reading,s.romaji].filter(Boolean).map(key);
                if(entry.word.some(value=>value.includes(query)))return true;
                if(folded&&w.lang==='zh'&&alternateMatch(entry.word[0],s.variants,query,folded))return true;
                if(aliases[w.lang]&&s.reading){
                    entry.reading??=readingKey(w.lang,key(s.reading));
                    if(entry.reading.includes(aliases[w.lang]))return true;
                }
                if(mode==='word')return false;
            }
            entry.sentences??=s.examples.map(e=>key(e.sentence)).filter(Boolean);
            if(entry.sentences.some(value=>value.includes(query)))return true;
            if(mode==='example')return false;
            entry.other??=otherFields(w,s).map(key);
            return entry.other.some(value=>value.includes(query));
        }
        function preview(w,senses){
            if(mode!=='all'||!query)return '';
            for(const s of senses){
                const hit=s.examples.find(e=>key(e.sentence).includes(query));
                if(hit)return hit.sentence;
            }
            for(const s of senses){
                const hit=otherFields(w,s).find(v=>key(v).includes(query)&&v!==s.reading);
                if(hit)return hit;
            }
            return '';
        }
        return {mode,query,matches,preview};
    };
}

// Group before pagination. The same sentence can lead to several words or senses.
export function exampleGroups(words,scope,query){
    const groups=new Map();
    for(const word of words)for(const sense of scope(word))for(const ex of sense.examples){
        const sentence=normalize(ex.sentence);
        if(!sentence||!key(sentence).includes(query))continue;
        if(!groups.has(sentence))groups.set(sentence,{sentence,links:[]});
        const links=groups.get(sentence).links;
        if(links.at(-1)?.word!==word)links.push({word,senses:[]});
        const senses=links.at(-1).senses;
        if(senses.at(-1)!==sense)senses.push(sense);
    }
    return [...groups.values()];
}
