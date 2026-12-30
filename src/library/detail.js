import { languages, levels, types } from '../domain/language.js';
import { detailValue } from '../domain/words.js';
import { autoTags, previousTags } from '../domain/tags.js';
import { esc, tags, extras, exampleHTML } from '../ui/view.js';

function senseHTML(w,s,index,sharedReading){
    const pos=detailValue(w.lang,s,'pos');
    const labels=autoTags(w,s);
    const metadata=labels.filter(t=>levels[w.lang].includes(t)||(!pos&&types.includes(t)));
    const other=labels.filter(t=>!metadata.includes(t)&&!types.includes(t));
    const info=[pos,...metadata.filter(t=>!pos.split(' · ').includes(t))].filter(Boolean);
    const examples=s.examples.map(ex=>ex.sentence||ex.translation||ex.literal||ex.source
        ?exampleHTML(w.lang,ex):ex.form?`<p class="hint">${esc(ex.form)}</p>`:'').join('');
    return `<section class="sense">
        <h2>${w.senses.length>1?(index+1)+'. ':''}${esc(s.meaning)}</h2>
        ${info.length?`<span class="hint">${esc(info.join(' · '))}</span>`:''}
        ${extras(w.lang,sharedReading?{...s,reading:''}:s)}
        ${examples}
        ${other.length?`<div>${tags(other)}</div>`:''}
    </section>`;
}

export function showWord(a,w,senses=w.senses){
    const {$,show,guard}=a;
    const reading=senses[0].reading;
    const shared=reading&&senses.every(s=>s.reading===reading);
    const previous=previousTags(w);
    show(`<div class="bar"><small>${languages[w.lang]}</small>
        <button class="plain" id="editWord">편집</button></div>
        <div class="page wordPage"><h1 lang="${esc(w.lang)}">${esc(w.term)}${w.star?' <span class="wordStar" role="img" aria-label="즐겨찾기">★</span>':''}</h1>
        ${shared?`<div class="hint"${w.lang==='ja'?' lang="ja"':''}>${esc(reading)}</div>`:''}
        ${senses.map(s=>senseHTML(w,s,w.senses.indexOf(s),shared)).join('')}
        ${senses.length<w.senses.length?'<button class="wide plain" id="allSenses">모든 뜻 보기</button>':''}
        ${w.tags.length?`<div class="fact"><b>공통 태그</b>${tags(w.tags)}</div>`:''}
        ${previous.length?`<div class="fact"><b>이전 태그 · 뜻 미지정</b>${tags(previous)}</div>`:''}</div>
        <div class="actions"><button id="toList">목록으로</button></div>`,'library');
    if($('#allSenses'))$('#allSenses').onclick=()=>showWord(a,w);
    $('#toList').onclick=guard(a.library);
    $('#editWord').onclick=guard(async()=>{
        const { editWord }=await import('./edit.js');
        if(a.dialog.open)editWord(a,w,()=>showWord(a,w,senses));
    });
}
