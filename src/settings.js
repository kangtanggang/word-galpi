import { profiles } from './analysis/profiles.js';
import { kinds } from './domain/cards.js';
import { languages, exams, levels, fieldsFor, tagKeys, modes, ranges } from './domain/language.js';
import { esc, options, choices, check, input } from './ui/view.js';

export function showSettings(a){
    const {$,cfg,show,guard,persist,status}=a;
    const ps=profiles(a.context());
    const missingProfile=cfg.profile && !ps.some(p=>p.id===cfg.profile);
    const draft=structuredClone(cfg.langs);
    let editor;
    let current='en';
    show(`<nav aria-label="설정 메뉴">
        <button id="generalTab" class="active" aria-pressed="true">사용 설정</button>
        <button id="promptTab" aria-pressed="false">프롬프트</button></nav>
        <section id="generalPanel">
        ${check('enabled','채팅에서 선택한 글에 갈피 버튼 표시',cfg.enabled)}
        <label>기본 연결 프로필<select id="profile"><option value="">현재 선택된 프로필</option>${missingProfile?`<option selected value="${esc(cfg.profile)}">이 기기에 없는 프로필</option>`:''}${options(Object.fromEntries(ps.map(p=>[p.id,p.name])),cfg.profile)}</select></label>
        <div class="two"><label>분석 범위<select id="mode">${options(modes,cfg.mode)}</select></label>
        <label>참고 문맥<select id="range">${options(ranges,cfg.range)}</select></label></div>
        <label>추가 추천 개수 · 0은 제한 없음<input type="number" min="0" step="1" id="limit" value="${esc(cfg.limit)}"></label>
        <details open><summary>언어별 분석 설정</summary>
        <div class="two"><label>언어<select id="lang">${options(languages,'en')}</select></label><label>내 어휘력<select id="level"></select></label></div>
        <p class="hint">직접 고른 표현은 항상 포함해요. 그 외에는 내 수준보다 어려운 표현을 추천해요.</p>
        <div id="fields"></div></details>
        <details id="studyOpts"><summary>복습 설정</summary>
        ${check('study','자체 복습 사용',cfg.study)}
        ${check('auto','표현 저장 시 복습 카드 자동 생성',cfg.auto)}
        <div class="tagrow">${Object.entries(kinds).map(([k,v])=>check('card'+k,v,cfg.types.includes(k))).join('')}</div>
        ${check('typing','답 직접 입력란 표시',cfg.typing)}
        <p class="hint">기존 카드는 유지돼요. 직접 입력한 답은 원문과 비교해 스스로 평가하세요.</p></details>
        </section>
        <section id="promptPanel" hidden></section>
        <div class="actions sticky"><button class="primary" id="apply">설정 저장</button></div>`,'settings');
    function switchTab(prompts){
        $('#generalPanel').hidden=prompts;
        $('#promptPanel').hidden=!prompts;
        for(const [id,active] of [['#generalTab',!prompts],['#promptTab',prompts]]){
            $(id).classList.toggle('active',active);
            $(id).setAttribute('aria-pressed',String(active));
        }
    }
    $('#generalTab').onclick=()=>switchTab(false);
    $('#promptTab').onclick=guard(async()=>{
        read();
        if(!editor){
            const { promptEditor }=await import('./prompts/editor.js');
            if(!a.dialog.open)return;
            editor=promptEditor(a,draft,current);
        }
        switchTab(true);
        editor.preview();
    });
    function limitRange(){
        const min=Math.max(0,+$('#mode').value-1);
        for(const item of $('#range').options)item.disabled=+item.value<min;
        if(+$('#range').value<min)$('#range').value=min;
    }
    $('#mode').onchange=limitRange;
    limitRange();
    function render(){
        const l=draft[current],fields=fieldsFor(current);
        const keys=Object.keys(fields);
        const row=(k,label)=>`<div class="prefrow"><span>${label}</span>
          ${['ask','save'].map((col,i)=>`<input type="checkbox" aria-label="${fields[k]} ${i?'저장':'분석'}" id="${col}-${k}" ${l[i?'save':'analyze'].includes(k)?'checked':''}>`).join('')}</div>`;
        $('#level').innerHTML='<option value="">미설정</option>'+choices(['입문',...levels[current]],l.level);
        $('#fields').innerHTML=`<p class="hint">표제어, 원문 표현, 품사, 기본 뜻, 원문은 항상 저장해요.</p>
          <div class="fieldRows"><div class="prefrow prefHead"><b>선택 항목</b><b>분석</b><b>저장</b></div>
          ${keys.filter(k=>!tagKeys.includes(k)).map(k=>row(k,fields[k])).join('')}
          <div class="prefrow">
            <button type="button" class="plain" id="tagToggle" aria-expanded="false" aria-controls="autoTags">자동 태그 <small id="tagCount"></small></button>
            <input type="checkbox" aria-label="자동 태그 분석" id="ask-tags">
            <input type="checkbox" aria-label="자동 태그 저장" id="save-tags">
          </div>
          <div id="autoTags" hidden>
            ${tagKeys.map(k=>row(k,fields[k].replace(' 태그',''))).join('')}
            <div id="exams" hidden><div class="two">${exams[current].map((name,i)=>check('exam'+i,name,l.exams.includes(name))).join('')}</div>
            <p class="hint">시험 관련성은 AI 추정이며 실제 출제 빈도와 다를 수 있어요.</p></div>
          </div></div>
          ${input('instructions','추가 분석 지시 · 모든 프리셋에 공통 적용',l.prompt,true)}`;
        const ask=k=>$('#ask-'+k),save=k=>$('#save-'+k);
        const panel=$('#autoTags'),toggle=$('#tagToggle');
        toggle.onclick=()=>{
            panel.hidden=!panel.hidden;
            toggle.setAttribute('aria-expanded',String(!panel.hidden));
        };
        function syncRow(k){
            save(k).disabled=!ask(k).checked;
            if(save(k).disabled)save(k).checked=false;
        }
        const selectedTags=()=>tagKeys.filter(k=>ask(k).checked);
        function syncTags(){
            const active=selectedTags(),saved=active.filter(k=>save(k).checked);
            ask('tags').checked=active.length>0;
            save('tags').disabled=!active.length;
            save('tags').checked=!!active.length&&saved.length===active.length;
            save('tags').indeterminate=!!saved.length&&saved.length!==active.length;
            $('#tagCount').textContent=active.length+'/'+tagKeys.length;
            $('#exams').hidden=!ask('exam').checked;
        }
        for(const k of keys){
            ask(k).onchange=()=>{syncRow(k);syncTags();};
            if(tagKeys.includes(k))save(k).onchange=syncTags;
            syncRow(k);
        }
        // Restore the previous subset if the group was switched off by mistake.
        let previous=['level','type','usage'],saved=[];
        ask('tags').onchange=()=>{
            const on=ask('tags').checked;
            if(!on){
                previous=selectedTags();
                saved=previous.filter(k=>save(k).checked);
            }
            for(const k of tagKeys){
                ask(k).checked=on&&previous.includes(k);
                save(k).checked=on&&saved.includes(k);
                syncRow(k);
            }
            syncTags();
        };
        save('tags').onchange=()=>{
            for(const k of selectedTags())save(k).checked=save('tags').checked;
            syncTags();
        };
        syncTags();
    }
    function read(){
        const keys=Object.keys(fieldsFor(current));
        draft[current]={level:$('#level').value,analyze:keys.filter(k=>$('#ask-'+k).checked),save:keys.filter(k=>$('#save-'+k).checked),
            exams:exams[current].filter((_,i)=>$('#exam'+i).checked),prompt:$('#instructions').value.trim().slice(0,3000)};
    }
    $('#lang').onchange=()=>{read();current=$('#lang').value;render();};
    render();
    $('#apply').onclick=guard(async()=>{
        read();
        const types=Object.keys(kinds).filter(k=>$('#card'+k).checked);
        const limit=Number($('#limit').value);
        if(!$('#limit').value||!Number.isSafeInteger(limit)||limit<0)throw Error('추천 개수는 0 이상의 정수로 지정하세요.');
        if($('#auto').checked&&$('#study').checked&&!types.length)throw Error('자동 생성할 카드 유형을 하나 이상 고르세요.');
        const next={...cfg,langs:draft,limit,profile:$('#profile').value,mode:+$('#mode').value,range:+$('#range').value,types};
        if(editor)next.prompts=editor.value();
        for(const id of ['enabled','study','auto','typing'])next[id]=$('#'+id).checked;
        status('설정을 저장하고 있어요…');
        await persist(next);
        if(a.selection)await a.lookup();
        else await a.library();
        status('설정을 저장했어요.');
    },true);
}
