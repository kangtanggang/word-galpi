import { detailValue } from './domain/words.js';
import { kinds, blank, grade } from './domain/cards.js';
import { key, wordKey } from './domain/text.js';
import { esc, options, check, input, marked, extras } from './ui/view.js';

const grades=['다시','어려움','보통','쉬움'];
const delay=d=>!d?'10분':d<1?Math.round(d*24)+'시간':Number(d.toFixed(1))+'일';

export function startStudy(a,words,manageCards){
    const {$,show,all,guard,cfg}=a;
    const cards=[];
    for(const w of words)for(const s of w.senses)for(const c of s.cards){
        cards.push({word:wordKey(w),sense:s.id,type:c.type,ref:c.ref,due:c.due,last:c.last});
    }
    const header='<div class="bar"><h2>카드 복습</h2><button class="plain" id="cards">카드 관리</button></div>';
    if(!cards.length){
        show(header+'<p class="box">선택한 표현에 복습 카드가 없어요. 카드 관리에서 만들어 주세요.</p>');
        $('#cards').onclick=manageCards;
        return;
    }
    const due=cards.filter(c=>c.due<=Date.now()).length;
    show(`${header}<div class="box">선택 범위 · ${words.length}개 표현<br>오늘 복습 ${due}장 / 전체 ${cards.length}장</div>
        <label>복습 대상<select id="target">${options({due:'오늘 복습',new:'새 카드',hard:'다시 · 어려움',all:'전체 카드'},due?'due':'all')}</select></label>
        ${Object.entries(kinds).map(([id,name])=>check(id,name+' · '+cards.filter(c=>c.type===id).length,true)).join('')}
        <label>한 번에 공부할 카드 수<input id="amount" type="number" min="1" value="20"></label>
        ${check('typeAnswer','직접 입력',cfg.typing)}
        <p class="hint">평가하면 다음 복습일이 갱신돼요. 평가 전에는 옆으로 밀어 다른 카드를 볼 수 있어요.</p>
        <div class="actions"><button id="start" class="primary">복습 시작</button></div>`);
    $('#cards').onclick=manageCards;
    $('#start').onclick=guard(()=>{
        const target=$('#target').value;
        const eligible=c=>({due:c.due<=Date.now(),all:true,new:!c.due,hard:c.last===0||c.last===1})[target];
        const queue=cards.filter(c=>$('#'+c.type).checked&&eligible(c)).sort((a,b)=>a.due-b.due).slice(0,+$('#amount').value);
        if(!queue.length)throw Error('해당하는 카드가 없어요. 유형과 수량을 확인하세요.');
        play(a,queue,$('#typeAnswer').checked);
    });
}
function play(a,queue,typing){
    const {$,show,guard,db}=a;
    let current=0,done=0;
    const total=queue.length;
    function draw(){
        if(!queue.length){
            show(`<div class="flash"><h2>복습을 마쳤어요</h2><p>${done}장 평가 완료</p></div><div class="actions"><button id="done" class="primary">단어장으로</button></div>`);
            $('#done').onclick=guard(a.library);
            return;
        }
        current=(current+queue.length)%queue.length;
        const job=queue[current],w=db.byKey.get(job.word);
        const s=w.senses.find(o=>o.id===job.sense);
        const c=s.cards.find(c=>c.type===job.type&&c.ref===job.ref);
        const ex=(job.ref?s.examples.find(e=>e.id===job.ref):s.examples[c.seen%s.examples.length]||s.examples[0])||{};
        const gap=c.type==='gap',back=c.type==='back';
        const answer=gap?ex.form:back?w.term:s.meaning;
        const question=gap?blank(ex):back?s.meaning:w.term;
        show(`<div class="bar"><b>${kinds[c.type]}</b><small>${done} / ${total} 완료</small></div>
        <progress value="${done}" max="${total}"></progress>
        <div class="flash"><h1 class="${gap||back?'short':''}">${esc(question)}</h1>
          ${gap?`<details><summary>힌트 보기</summary>${esc(s.meaning)}<p>${esc(ex.translation)}</p></details>`:
            back?esc(ex.translation):`<div class="example">${marked(ex.sentence||'',ex.form||'')}</div>`}
          ${typing?input('typed','내 답'):''}
          <div id="answer" hidden><hr><h2>${esc(answer)}</h2><small>${esc(detailValue(w.lang,s,'pos'))}</small>
          <p class="hint" id="comparison"></p>
          ${gap?`<p class="term">${esc(w.term)}</p>${esc(s.meaning)}`:''}
          ${(gap||back)&&ex.sentence?`<p class="example">${marked(ex.sentence,ex.form)}</p>`:''}
          ${!back?`<p>${esc(ex.translation)}</p>`:''}${extras(w.lang,s)}</div>
        </div>
        <div class="bar" id="before"><button id="previous" class="plain">〈 이전</button>
          <button id="reveal" class="primary">정답 확인</button><button id="next" class="plain">다음 〉</button></div>
        <div class="rating" hidden>${grades.map((v,i)=>`<button id="grade${i}"><small>${delay(grade(c,i).interval)}</small>${v}</button>`).join('')}</div>`);
        const move=n=>{current+=n;draw();};
        $('#previous').onclick=()=>move(-1);
        $('#next').onclick=()=>move(1);
        let touch;
        $('.flash').ontouchstart=e=>{touch=e.touches[0];};
        $('.flash').ontouchend=e=>{
            if(!touch||!$('#answer').hidden||e.target.closest('input'))return;
            const end=e.changedTouches[0],dx=end.clientX-touch.clientX;
            if(Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(end.clientY-touch.clientY))move(dx<0?1:-1);
        };
        $('#reveal').onclick=()=>{
            if(typing){
                $('#typed').readOnly=true;
                $('#comparison').textContent=key($('#typed').value)===key(answer)?'저장한 답과 일치해요.':'저장한 답과 비교해 직접 평가하세요.';
            }
            $('#answer').hidden=false;$('#before').hidden=true;$('.rating').hidden=false;
            $('.rating').scrollIntoView({block:'nearest'});
        };
        if(typing)$('#typed').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#reveal').click();};
        grades.forEach((_,i)=>$('#grade'+i).onclick=guard(async()=>{
            const copy=structuredClone(w);
            const target=copy.senses.find(o=>o.id===s.id).cards.find(o=>o.type===c.type&&o.ref===c.ref);
            Object.assign(target,grade(c,i),{last:i,seen:(c.seen||0)+1});
            await db.commit([copy]);
            queue.splice(current,1);done++;draw();
        },true));
    }
    draw();
}
