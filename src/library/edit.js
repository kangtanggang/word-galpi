import { addCards, blank } from '../domain/cards.js';
import { languages, fieldsFor, detailKeys, types, situations, levels, exams } from '../domain/language.js';
import { normalize, uid, splitTags } from '../domain/text.js';
import { prepareTags } from '../domain/tags.js';
import { makeWord, detailValue, editDetail } from '../domain/words.js';
import { esc, options, check, input } from '../ui/view.js';
import { tagEditor } from './tag-editor.js';

export function editWord(a,original,cancel=a.library){
    const {$,all,show,guard,cfg}=a;
    const w=original?structuredClone(original):makeWord({term:'',lang:a.filter.lang||'en'});
    const newEx=()=>({id:uid(),form:'',sentence:'',translation:'',literal:'',source:''});
    prepareTags(w);
    const newSense=()=>({id:uid(),pos:'',meaning:'',auto:[],examples:[newEx()],cards:[]});
    if(!original)w.senses.push(newSense());
    let common;
    const commonNames=()=>common??=[...(cfg.custom||[]).map(t=>t.name),...[...a.db.byKey.values()].flatMap(word=>word.tags)];
    const senseNames=()=>[...levels[w.lang],...types,...situations,...exams[w.lang],...w.auto,...w.senses.flatMap(s=>s.auto)];
    function render(){
        const fields=fieldsFor(w.lang);
        show(`<div class="bar"><h2>${original?'표현 편집':'직접 추가'}</h2>${check('fav','즐겨찾기',w.star)}</div>
            <div class="two">${input('term','표제어',w.term)}<label>언어<select id="lang" ${original?'disabled':''}>${options(languages,w.lang)}</select></label></div>
            <div id="tags"></div>
            ${w.auto.length?`${input('previousTags','이전 태그 · 뜻 미지정',w.auto.join(', '))}
            <p class="hint">뜻을 아는 태그는 이 칸에서 지우고 해당 뜻의 자동 태그 칸에 옮겨 주세요.</p>`:''}
            ${w.senses.map((s,i)=>`<section class="sense"><div class="bar"><b>뜻 ${i+1}</b>
            ${w.senses.length>1?'<button class="plain removeSense danger">이 뜻 삭제</button>':''}</div>
            ${input('meaning'+i,'기본 뜻',s.meaning)}${input('pos'+i,'품사·유형',detailValue(w.lang,s,'pos'))}
            <div id="autoTags${i}"></div>
            ${s.examples.map((e,j)=>`<details ${j===0?'open':''}><summary>예문 ${j+1} · ${esc(e.form||w.term)}</summary>
            ${['form','sentence','translation','literal','source'].map((id,n)=>input('ex'+i+'-'+j+id,['원문에 나온 형태','원문','번역','직역','화자'][n],e[id],n>0&&n<4)).join('')}
            <button class="plain danger removeEx" data-j="${j}">예문 삭제</button></details>`).join('')}
            <button class="plain addEx">＋ 예문</button>
            <details><summary>상세 정보 편집</summary>${detailKeys(w.lang).map(id=>input(id+i,fields[id],detailValue(w.lang,s,id),id!=='reading')).join('')}</details>
            </section>`).join('')}
            <button class="plain" id="addSense">＋ 새 뜻 추가</button>
            <div class="actions sticky"><button id="back">취소</button><button id="save" class="primary">저장</button></div>${original?'<button class="wide plain danger" id="remove">이 표현 삭제</button>':''}`);
        tagEditor($('#tags'),'공통 태그',w.tags,commonNames);
        function read(){
            w.term=normalize($('#term').value);w.star=$('#fav').checked;
            if($('#previousTags')&&$('#previousTags').value!==w.auto.join(', '))w.auto=splitTags($('#previousTags').value);
            w.senses.forEach((s,i)=>{
                for(const id of ['meaning','pos',...detailKeys(w.lang)])editDetail(w.lang,s,id,$('#'+id+i).value);
                s.examples.forEach((e,j)=>{
                    for(const id of ['form','sentence','translation','literal','source'])e[id]=normalize($('#ex'+i+'-'+j+id).value);
                });
            });
        }
        $('#lang').onchange=()=>{read();w.lang=$('#lang').value;render();};
        $('#addSense').onclick=()=>{read();w.senses.push(newSense());render();};
        all('.sense').forEach((el,i)=>{
            const s=w.senses[i];
            tagEditor($('#autoTags'+i),'이 뜻의 자동 태그',s.auto,senseNames);
            el.querySelector('.addEx').onclick=()=>{read();s.examples.push(newEx());render();};
            const remove=el.querySelector('.removeSense');
            if(remove)remove.onclick=()=>{read();w.senses.splice(i,1);render();};
            el.querySelectorAll('.removeEx').forEach(btn=>btn.onclick=()=>{read();s.examples.splice(+btn.dataset.j,1);render();});
        });
        $('#back').onclick=guard(cancel);
        if(original)$('#remove').onclick=guard(async()=>{
            if(!confirm('이 표현과 연결된 모든 복습 카드를 삭제할까요?'))return;
            await a.db.commit([],[w.id]);await a.library();
        },true);
        $('#save').onclick=guard(async()=>{
            read();
            if(!w.term||w.senses.some(s=>!s.meaning))throw Error('표제어와 각 뜻을 입력하세요.');
            for(const s of w.senses){
                s.examples=s.examples.filter(e=>e.sentence||e.translation||e.form);
                for(const e of s.examples)e.form||=w.term;
                const before=original?.senses.find(o=>o.id===s.id);
                s.cards=s.cards.filter(c=>c.type!=='gap'||s.examples.some(e=>e.id===c.ref&&blank(e)!==null));
                if(cfg.study&&cfg.auto){
                    if(!before)addCards(s,cfg.types);
                    else if(cfg.types.includes('gap'))for(const ex of s.examples){
                        if(!before.examples.some(e=>e.id===ex.id))addCards({...s,examples:[ex]},['gap']);
                    }
                }
            }
            if(original&&allCount(original)>allCount(w)&&!confirm('삭제한 뜻이나 바뀐 예문에 연결된 복습 카드도 삭제됩니다. 저장할까요?'))return;
            await a.db.commit([w]);await a.library();
        },true);
    }
    const allCount=item=>item.senses.reduce((n,s)=>n+s.cards.length,0);
    render();
}
