import { key, normalize } from '../domain/text.js';
import { esc, options } from '../ui/view.js';

const modes={word:'단어',example:'예문',all:'전체'};
export const searchHints={word:'단어, 뜻, 발음·병음 검색',example:'저장한 원문 검색',all:'단어, 예문, 상세 정보 검색'};

export function searchBar(state){
    return `<div class="row searchBar">
        <select id="searchMode" aria-label="검색 범위">${options(modes,state.mode)}</select>
        <input id="search" type="search" placeholder="${searchHints[state.mode]}" aria-label="검색" value="${esc(state.query)}">
    </div>`;
}

export function highlight(value,query){
    if(!query)return esc(value);
    const text=normalize(value),folded=key(text);
    if(!folded.includes(query))return esc(text);
    // A compatibility character can expand to multiple letters when normalized.
    const display=folded.length===text.length?text:text.normalize('NFKC');
    let result='',start=0;
    for(let i=folded.indexOf(query);i!==-1;i=folded.indexOf(query,start)){
        const end=i+query.length;
        result+=esc(display.slice(start,i))+'<mark>'+esc(display.slice(i,end))+'</mark>';
        start=end;
    }
    return result+esc(display.slice(start));
}

export function showExamples(list,rows,query,multi,picked,openWord,count){
    const targets=[];
    list.innerHTML=rows.map(row=>`<div class="sentenceHit">
        <p class="example" lang="${esc(row.links[0].word.lang)}">${highlight(row.sentence,query)}</p>
        <div class="sentenceLinks">${row.links.map(link=>{
            targets.push(link);
            return `<button type="button" class="tag" lang="${esc(link.word.lang)}">${esc(link.word.term)}</button>`;
        }).join('')}</div></div>`).join('');
    const buttons=list.querySelectorAll('.sentenceLinks button');
    function sync(){
        buttons.forEach((button,i)=>{
            const selected=picked.has(targets[i].word.id);
            button.classList.toggle('picked',selected);
            button.setAttribute('aria-pressed',String(selected));
        });
    }
    buttons.forEach((button,i)=>{
        const {word,senses}=targets[i];
        button.onclick=()=>{
            if(!multi)return openWord(word,senses);
            if(!picked.delete(word.id))picked.add(word.id);
            sync();
            count();
        };
    });
    if(multi)sync();
}
