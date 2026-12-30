import { detailValue } from './domain/words.js';
import { kinds, blank, grade } from './domain/cards.js';
import { key } from './domain/text.js';
import { studyPlan } from './domain/study.js';
import { esc, input, marked, extras } from './ui/view.js';

const grades=['다시','어려움','보통','쉬움'];
const delay=d=>!d?'10분':d<1?Math.round(d*24)+'시간':Number(d.toFixed(1))+'일';

const targets={fresh:'새 카드',review:'복습',retry:'재학습'};

export function startStudy(a,words,manageCards){
    const {$,show,guard,cfg}=a;
    const plan=studyPlan(words,cfg.types);
    const selected=new Set(Object.keys(targets));
    const signal=show(`<div class="bar"><h2>카드 복습</h2><button class="plain" id="cards">카드 관리</button></div>
        <div class="studyTargets" role="group" aria-label="복습 대상">
            ${Object.entries(targets).map(([id,label])=>`<button id="study-${id}" aria-pressed="false">
                <span>${label}</span><b>0</b></button>`).join('')}
        </div>
        <p id="studyHint" class="hint" hidden></p>
        <div class="actions"><button id="start" class="primary" aria-live="polite"></button></div>`);
    $('#cards').onclick=manageCards;
    const start=$('#start'),hint=$('#studyHint');
    const buttons=Object.keys(targets).map(id=>[id,$('#study-'+id)]);
    function render(){
        let available=0,count=0;
        for(const [id,button] of buttons){
            const n=plan.groups[id].length;
            const active=n>0&&selected.has(id);
            button.querySelector('b').textContent=n;
            button.disabled=!n;
            button.setAttribute('aria-pressed',String(active));
            available+=n;
            if(active)count+=n;
        }
        hint.hidden=available>0;
        if(!available){
            if(!plan.total)hint.textContent='복습 카드가 없어요. 카드 관리에서 만들어 주세요.';
            else if(!plan.enabled)hint.textContent='설정에서 선택한 유형의 카드가 없어요. 카드 관리에서 추가할 수 있어요.';
            else hint.textContent='지금 복습할 카드가 없어요.';
        }
        start.disabled=!count;
        start.textContent='복습 시작 ('+Math.min(cfg.studyLimit,count)+'장)';
    }
    for(const [id,button] of buttons)button.onclick=()=>{
        if(!selected.delete(id))selected.add(id);
        render();
    };
    // Refresh only at the next due time while this screen is open.
    let timer;
    function refresh(){
        const next=plan.release(Date.now());
        render();
        if(next!==undefined)timer=setTimeout(refresh,Math.min(2147483647,Math.max(1000,next-Date.now())));
    }
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    refresh();
    start.onclick=guard(()=>play(a,plan.queue(selected,cfg.studyLimit),cfg.typing));
}

function studyClue(lang,type,sense,ex){
    const original=type==='front',gap=type==='gap';
    const label=original?'원문':gap?'힌트':'번역문';
    const text=original?marked(ex.sentence||'',ex.form||''):esc(ex.translation);
    if(!gap&&!text.trim())return '';
    return `<div class="studyClue">
        <button type="button" id="clueToggle" aria-controls="clueText" aria-expanded="false">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>${label} 보기</span>
        </button>
        <div id="clueText" class="${original?'example':''}"${original?` lang="${esc(lang)}"`:''} aria-hidden="true">${gap?esc(sense.meaning)+(text?'<br>':''):''}${text}</div>
    </div>`;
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
        const lang=` lang="${esc(w.lang)}"`;
        show(`<div class="bar"><b>${kinds[c.type]}</b><small>${done} / ${total} 완료</small></div>
        <progress value="${done}" max="${total}"></progress>
        <div class="flash"><h1 class="${gap||back?'short':''}"${back?'':lang}>${esc(question)}</h1>
          ${studyClue(w.lang,c.type,s,ex)}
          ${typing?input('typed','내 답'):''}
          <div id="answer" hidden><hr><h2${gap||back?lang:''}>${esc(answer)}</h2><small>${esc(detailValue(w.lang,s,'pos'))}</small>
          <p class="hint" id="comparison"></p>
          ${gap?`<p class="term"${lang}>${esc(w.term)}</p>`:''}
          ${(gap||back)&&ex.sentence?`<p class="example"${lang}>${marked(ex.sentence,ex.form)}</p>`:''}
          ${!gap&&!back&&ex.translation?`<p>${esc(ex.translation)}</p>`:''}${extras(w.lang,s)}</div>
        </div>
        <div class="bar" id="before"><button id="previous" class="plain">〈 이전</button>
          <button id="reveal" class="primary">정답 확인</button><button id="next" class="plain">다음 〉</button></div>
        <div class="rating" hidden>${grades.map((v,i)=>`<button id="grade${i}"><small>${delay(grade(c,i).interval)}</small>${v}</button>`).join('')}</div>`);
        const toggle=$('#clueToggle'),clue=$('#clueText');
        if(toggle)toggle.onclick=()=>{
            const reveal=toggle.getAttribute('aria-expanded')!=='true';
            toggle.setAttribute('aria-expanded',String(reveal));
            clue.setAttribute('aria-hidden',String(!reveal));
            toggle.setAttribute('aria-label',reveal?'다시 가리기':toggle.textContent.trim());
        };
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
            if(toggle){
                toggle.remove();
                clue.removeAttribute('aria-hidden');
            }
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
