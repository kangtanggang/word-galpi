import { fieldsFor, tagKeys } from '../domain/language.js';
import { wordKey, unique, splitTags } from '../domain/text.js';
import { makeWord, appendRow } from '../domain/words.js';
import { esc, check, input, tags, extras, exampleHTML, tagPicker } from '../ui/view.js';

export async function results(a,session){
    const {rows,items}=session;
    const {$,all,db,show,guard,cfg,status}=a;
    const lang=rows[0].lang;
    const fields=fieldsFor(lang);
    let previous;
    try {
        previous=await db.load(rows.map(wordKey));
    } catch (err) {
        if(!a.dialog.open)return;
        show(`<h2>분석이 끝났어요</h2><p class="box">단어장을 읽지 못했어요. 이 창에서 다시 불러오면 AI를 추가로 호출하지 않아요.</p>
            <div class="actions"><button class="primary" id="retryFile">단어장 다시 불러오기</button></div>`);
        status(err.message,true);
        $('#retryFile').onclick=guard(()=>results(a,session));
        return;
    }
    if(!a.dialog.open)return;
    const existing=rows.map(r=>previous.get(wordKey(r)));
    const html=rows.map((r,i)=>{
        const old=existing[i];
        const {available}=items[i];
        const keep=id=>check('keep'+i+'_'+id,fields[id],items[i].keep.has(id));
        const tagChoices=available.filter(id=>tagKeys.includes(id));
        const choices=available.filter(id=>!tagKeys.includes(id)).map(keep).join('')
            +(tagChoices.length?`<details><summary>자동 태그</summary>${tagChoices.map(keep).join('')}</details>`:'');
        const dup=old?`<label class="destination">이미 저장된 표현 · 저장할 위치
            <select id="dest${i}"><option value="">기존 뜻 또는 새 뜻 선택</option>
            ${old.senses.map((s,j)=>`<option value="${s.id}">${j+1}. ${esc(s.meaning)} · 예문 ${s.examples.length}개</option>`).join('')}
            <option value="new">＋ 새로운 의미로 추가</option><option value="skip">저장하지 않음</option></select></label>
            <p class="hint">기존 뜻을 고르면 예문과 선택한 태그만 추가돼요.</p>`:'';
        return `<div class="result"><input class="choose" id="pick${i}" aria-label="${esc(r.term)} 선택" type="checkbox" ${items[i].picked?'checked':''}>
        <details><summary><span class="term">${esc(r.term)}</span> <small>${esc(r.pos)} ${esc(r.level)}</small>
        ${old?'<span class="tag">저장됨</span>':''}<span class="definition">${esc(r.meaning)}</span></summary>
        ${exampleHTML(r)}${extras(lang,r)}${tags([...(r.usage||[]),...(r.exam||[])])}
        ${r.level||r.exam?.length?'<p class="hint">난이도와 시험 관련성은 AI 추정이에요.</p>':''}
        ${choices?'<details><summary>저장할 정보 선택</summary>'+choices+'</details>':''}
        </details>${dup}</div>`;
    }).join('');
    show(`<div class="bar"><h2>분석한 표현 <small>${rows.length}</small></h2><button class="plain" id="selectAll">전체 선택</button></div>
       <p class="hint">선택한 표현이 맨 위에 나와요. 다음 분석이 성공하거나 새로고침하기 전까지 단어장 → 최근 분석에서 다시 볼 수 있어요.</p>${html}
       <div id="userTags" class="tagrow"></div>${input('tags','공통 태그 추가 · 쉼표로 구분')}
       <div class="actions sticky"><button id="save" class="primary"></button></div>`,'',()=>results(a,session));
    const selected=tagPicker(a,session.selectedTags);
    $('#tags').value=session.tags;
    $('#tags').oninput=e=>{session.tags=e.target.value;};
    all('.result').forEach((el,i)=>{
        const item=items[i],dest=$('#dest'+i);
        // A sense might have been removed while the notebook was open.
        if(dest&&Array.from(dest.options).some(o=>o.value===item.destination))dest.value=item.destination;
        el.querySelectorAll('details').forEach((panel,j)=>{
            panel.open=!!item.open[j];
            panel.ontoggle=()=>{item.open[j]=panel.open;};
        });
        for(const id of item.available){
            $('#keep'+i+'_'+id).onchange=e=>{
                if(e.target.checked)item.keep.add(id);
                else item.keep.delete(id);
            };
        }
    });
    const picked=()=>items.flatMap((item,i)=>item.picked?[i]:[]);
    function refresh(){
        items.forEach((item,i)=>{
            item.destination=$('#dest'+i)?.value||'';
            item.picked=$('#pick'+i).checked&&item.destination!=='skip';
        });
        const n=picked().length;
        $('#save').textContent='선택한 '+n+'개 저장';
        $('#selectAll').textContent=n===rows.length?'전체 해제':'전체 선택';
    }
    all('.choose').forEach((el,i)=>el.onchange=()=>{
        const dest=$('#dest'+i);
        if(el.checked&&dest?.value==='skip')dest.value='';
        refresh();
    });
    all('.destination select').forEach(el=>el.onchange=()=>{$('#pick'+el.id.slice(4)).checked=el.value!=='skip';refresh();});
    $('#selectAll').onclick=()=>{
        const on=picked().length!==rows.length;
        all('.choose').forEach(el=>el.checked=on);
        all('.destination select').forEach(el=>{if(on&&el.value==='skip')el.value='';});
        refresh();
    };
    refresh();
    $('#save').onclick=guard(async()=>{
        const ids=picked();
        if(!ids.length)throw Error('저장할 표현을 선택하세요.');
        const common=unique([...selected,...splitTags($('#tags').value)]);
        const changes=ids.map(i=>{
            const r=rows[i],old=existing[i],dest=old?$('#dest'+i).value:'new';
            if(!dest)throw Error(r.term+'의 저장 위치를 선택하세요.');
            const w=old?structuredClone(old):makeWord(r);
            appendRow(w,r,dest,cfg,[...items[i].keep],common);
            return w;
        });
        status('저장 중…');
        await db.commit(changes);
        for(const i of ids){
            items[i].picked=false;
            items[i].destination='';
        }
        if(!a.dialog.open)return;
        show(`<section class="flash"><h2>${changes.length}개 표현을 저장했어요</h2><p>${changes.map(w=>esc(w.term)).join(' · ')}</p></section>
          <div class="actions"><button id="savedList">단어장 보기</button><button class="primary" id="read">채팅으로</button></div>`);
        $('#savedList').onclick=guard(()=>a.library());
        $('#read').onclick=()=>a.dialog.close();
    },true);
}
