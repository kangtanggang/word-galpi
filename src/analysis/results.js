import { selectedRow } from './recent.js';
import { saveLegend, learningInfo, bindSaveOptions } from './save-options.js';
import { savedSpellings } from '../domain/chinese.js';
import { wordKey, unique, splitTags } from '../domain/text.js';
import { makeWord, appendRow } from '../domain/words.js';
import { esc, input, tagPicker } from '../ui/view.js';

export async function results(a,session){
    const {rows,items}=session;
    const {$,all,db,show,guard,cfg,status}=a;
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
    const spellings=savedSpellings(rows,db.keys());
    const existing=rows.map(r=>previous.get(wordKey(r)));
    const html=rows.map((r,i)=>{
        const old=existing[i];
        const other=spellings.get(r);
        const notice=other?`<p class="hint"><span lang="zh">${esc(other.join(', '))}</span> 표기도 단어장에 있어요. 예문과 복습 기록은 따로 저장해요.</p>`:'';
        const dup=old?`<label class="destination">이미 저장된 표현 · 저장할 위치
            <select id="dest${i}"><option value="">기존 뜻 또는 새 뜻 선택</option>
            ${old.senses.map((s,j)=>`<option value="${s.id}">${j+1}. ${esc(s.meaning)} · 예문 ${s.examples.length}개</option>`).join('')}
            <option value="new">＋ 새로운 의미로 추가</option><option value="skip">저장하지 않음</option></select></label>
            <p class="hint destinationHint"></p>`:'';
        return `<div class="result page"><input class="choose" id="pick${i}" aria-label="${esc(r.term)} 선택" type="checkbox" ${items[i].picked?'checked':''}>
        <details><summary><span class="term" lang="${esc(r.lang)}">${esc(r.term)}</span> <small>${esc(r.pos)}<span class="resultLevel"> ${esc(r.level)}</span>${r.componentOf?' · '+esc(r.componentOf)+' 구성 어휘':''}</small>
        ${old?'<span class="tag">저장됨</span>':''}<span class="definition">${items[i].optional.length?saveLegend:''}${esc(r.meaning)}</span></summary>
        ${notice}${learningInfo(r,items[i],i)}
        </details>${dup}</div>`;
    }).join('');
    show(`<div class="bar"><h2>분석한 표현 <small>${rows.length}</small></h2><button class="plain" id="selectAll">전체 선택</button></div>
       <p class="hint">선택한 부분의 표현과 구성 어휘가 먼저 나와요. 다음 분석이 성공하거나 새로고침하기 전까지 단어장 → 최근 분석에서 다시 볼 수 있어요.</p>${html}
       <div id="userTags" class="tagrow"></div>${input('tags','공통 태그 추가 · 쉼표로 구분')}
       <div class="actions sticky"><button id="save" class="primary"></button></div>`,'',()=>results(a,session));
    const selected=tagPicker(a,session.selectedTags);
    $('#tags').value=session.tags;
    $('#tags').oninput=e=>{session.tags=e.target.value;};
    const picked=()=>items.flatMap((item,i)=>item.picked?[i]:[]);
    const controls=all('.result').map((el,i)=>{
        const item=items[i],dest=$('#dest'+i),pick=$('#pick'+i);
        // A sense might have been removed while the notebook was open.
        if(dest&&Array.from(dest.options).some(o=>o.value===item.destination))dest.value=item.destination;
        el.querySelectorAll('details').forEach((panel,j)=>{
            panel.open=!!item.open[j];
            panel.ontoggle=()=>{item.open[j]=panel.open;};
        });
        function setPicked(on){
            pick.checked=on;
            if(on&&dest?.value==='skip')dest.value='';
            item.picked=on;
            item.destination=dest?.value||'';
        }
        const sync=bindSaveOptions(el,i,rows[i],item,existing[i],()=>{
            setPicked(true);
            refresh();
        });
        setPicked(pick.checked&&dest?.value!=='skip');
        sync(item.destination);
        pick.onchange=()=>{setPicked(pick.checked);refresh();};
        if(dest)dest.onchange=()=>{
            setPicked(dest.value!=='skip');
            sync(item.destination);
            refresh();
        };
        return setPicked;
    });
    function refresh(){
        const n=picked().length;
        $('#save').textContent='선택한 '+n+'개 저장';
        $('#selectAll').textContent=n===rows.length?'전체 해제':'전체 선택';
    }
    $('#selectAll').onclick=()=>{
        const on=picked().length!==rows.length;
        controls.forEach(setPicked=>setPicked(on));
        refresh();
    };
    refresh();
    $('#save').onclick=guard(async()=>{
        const ids=picked();
        if(!ids.length)throw Error('저장할 표현을 선택하세요.');
        const common=unique([...selected,...splitTags($('#tags').value)]);
        const changes=ids.map(i=>{
            const r=selectedRow(rows[i],items[i]),old=existing[i],dest=old?items[i].destination:'new';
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
        show(`<section class="flash"><h2>${changes.length}개 표현을 저장했어요</h2><p>${changes.map(w=>`<span lang="${esc(w.lang)}">${esc(w.term)}</span>`).join(' · ')}</p></section>
          <div class="actions"><button id="savedList">단어장 보기</button><button class="primary" id="read">채팅으로</button></div>`);
        $('#savedList').onclick=guard(()=>a.library());
        $('#read').onclick=()=>a.dialog.close();
    },true);
}
