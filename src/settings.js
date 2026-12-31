import { profiles, defaultMaxTokens } from './analysis/profiles.js';
import { presetAt } from './prompts/presets.js';
import { kinds } from './domain/cards.js';
import { fontLanguages, fontOptions, fontChoices } from './domain/fonts.js';
import { themes, themeChoice } from './domain/themes.js';
import { languages, exams, levels, analysisFields, tagKeys, modes, ranges, maxRetries } from './domain/language.js';
import { esc, options, choices, check } from './ui/view.js';
import { useFont } from './ui/fonts.js';

const instructionLimit=3000;
const fontSamples={ko:'오래 머무르다',en:'one more glimpse',ja:'気にしないで',zh:'忍不住笑了'};
const lengthOf=text=>Array.from(text).length;
const validLimit=(value,min=0)=>value!==''&&Number.isSafeInteger(+value)&&+value>=min;

// Use a modal inside the notebook so settings, scroll and theme stay intact.
function askToLeave(dialog,proceed){
    if(dialog.querySelector('#leaveSettings'))return;
    const prompt=document.createElement('dialog');
    prompt.id='leaveSettings';
    prompt.setAttribute('aria-labelledby','leaveTitle');
    prompt.setAttribute('aria-describedby','leaveText');
    prompt.innerHTML=`<h2 id="leaveTitle">변경한 설정을 저장할까요?</h2>
        <p id="leaveText">저장하지 않으면 변경 사항이 사라져요.</p>
        <form method="dialog">
            <button value="edit" autofocus>계속 편집</button>
            <button class="primary" value="save">저장하고 나가기</button>
            <button class="plain danger" value="discard">저장하지 않고 나가기</button>
        </form>`;
    prompt.onclose=()=>{
        prompt.remove();
        if(!dialog.open)return;
        if(prompt.returnValue==='save')proceed(true);
        if(prompt.returnValue==='discard')proceed(false);
    };
    dialog.append(prompt);
    prompt.showModal();
}

export function showSettings(a,afterSave){
    const {$,cfg,show,guard,persist,status}=a;
    const ps=profiles(a.context());
    const missingProfile=cfg.profile && !ps.some(p=>p.id===cfg.profile);
    const draft=structuredClone(cfg.langs);
    const fonts=fontChoices(cfg.fonts);
    let editor;
    let current='en',base=presetAt(cfg.prompts).base;
    show(`<nav aria-label="설정 메뉴">
        <button id="generalTab" class="active" aria-pressed="true">사용 설정</button>
        <button id="promptTab" aria-pressed="false">프롬프트</button></nav>
        <section id="generalPanel">
        ${check('enabled','채팅에서 선택한 글에 갈피 버튼 표시',cfg.enabled)}
        <label>기본 연결 프로필<select id="profile"><option value="">현재 선택된 프로필</option>${missingProfile?`<option selected value="${esc(cfg.profile)}">이 기기에 없는 프로필</option>`:''}${options(Object.fromEntries(ps.map(p=>[p.id,p.name])),cfg.profile)}</select></label>
        <fieldset id="requestOptions">
            <legend>AI 요청 설정</legend>
            <div class="row">
                ${check('reasoning','추론 사용',cfg.reasoning,'aria-describedby="reasoningHint"')}
                <small id="reasoningHint">일부 모델은 추론을 끌 수 없어요.</small>
            </div>
            <div class="two">
                <label>최대 출력 토큰<input id="maxTokens" type="text" inputmode="numeric" aria-label="최대 출력 토큰" aria-describedby="tokenHint"><small id="tokenHint">비우면 기본값 복원</small></label>
                <label>자동 재시도<select id="retries" aria-label="자동 재시도" aria-describedby="retryHint">${options(Array.from({length:maxRetries+1},(_,i)=>i+'회'),cfg.retries)}</select><small id="retryHint">추가 비용 발생 가능</small></label>
            </div>
        </fieldset>
        <div class="two"><label>분석 범위<select id="mode">${options(modes,cfg.mode)}</select></label>
        <label>참고 문맥<select id="range">${options(ranges,cfg.range)}</select></label></div>
        <label class="limitRow"><span>추가 추천 개수 <small id="limitHint"></small></span>
            <input type="number" min="0" step="1" id="limit" value="${esc(cfg.limit)}" aria-label="추가 추천 개수" aria-describedby="limitHint"></label>
        <details open><summary>언어별 분석 설정</summary>
        <div class="two"><label>언어<select id="lang">${options(languages,'en')}</select></label><label>내 어휘력<select id="level"></select></label></div>
        <p class="hint">직접 고른 표현은 항상 포함해요. 그 외에는 내 수준보다 어려운 표현을 추천해요.</p>
        <div id="fields"></div></details>
        <details id="studyOpts"><summary>복습 설정</summary>
        ${check('study','자체 복습 사용',cfg.study)}
        <fieldset id="studyFields" aria-label="복습 세부 설정">
        ${check('auto','표현 저장 시 복습 카드 자동 생성',cfg.auto)}
        <label>한 번에 공부할 카드 수<input id="studyLimit" type="number" min="1" step="1" inputmode="numeric" value="${esc(cfg.studyLimit)}"></label>
        <div class="tagrow">${Object.entries(kinds).map(([k,v])=>check('card'+k,v,cfg.types.includes(k))).join('')}</div>
        <p class="hint">선택한 유형만 복습에 나와요. 자동 생성도 이 선택을 따라요. 기존 카드와 기록은 유지돼요.</p>
        ${check('typing','답 직접 입력란 표시',cfg.typing)}
        </fieldset></details>
        <details id="lookOpts"><summary>테마와 글꼴</summary>
        <label class="themeRow">테마<select id="theme">${options(themes,themeChoice(cfg.theme))}</select></label>
        <p class="hint">한국어 글꼴은 메뉴와 뜻풀이에, 나머지는 표제어와 원문에 적용돼요.</p>
        ${Object.entries(fontLanguages).map(([lang,name])=>`<div class="fontRow"><label for="font-${lang}">${name}</label>
            <span class="fontSample" id="fontSample-${lang}" lang="${lang}">${fontSamples[lang]}</span>
            <select id="font-${lang}">${options(fontOptions[lang],fonts[lang])}</select></div>`).join('')}
        <p class="hint">기본과 고딕은 기기에 있는 글꼴을 써서 기기마다 다르게 보일 수 있어요.</p>
        </details>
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
    $('#generalTab').onclick=()=>{
        if(editor&&editor.base()!==base){
            base=editor.base();
            render();
        }
        switchTab(false);
    };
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
    for(const lang of Object.keys(fontLanguages)){
        const field=$('#font-'+lang);
        const preview=()=>{$('#fontSample-'+lang).style.fontFamily=useFont(lang,field.value);};
        field.onchange=preview;
        preview();
    }
    $('#theme').onchange=e=>{a.dialog.dataset.theme=e.target.value;};
    const tokenField=$('#maxTokens');
    // Keep an explicit number fixed when the scope or recommendation count changes.
    let customTokens=cfg.maxTokens>0;
    function showDefaultTokens(){
        if(customTokens)return;
        const count=$('#limit').value;
        tokenField.value=defaultMaxTokens(+$('#mode').value,validLimit(count)?+count:cfg.limit);
    }
    tokenField.value=cfg.maxTokens||'';
    tokenField.oninput=()=>{
        customTokens=tokenField.value.trim()!=='';
        tokenField.removeAttribute('aria-invalid');
    };
    tokenField.onblur=showDefaultTokens;
    $('#limit').oninput=showDefaultTokens;
    function limitRange(){
        const min=Math.max(0,+$('#mode').value-1);
        const limit=$('#limit');
        limit.disabled=$('#mode').value==='0';
        $('#limitHint').textContent=limit.disabled?'문장·문단 분석에서 사용':'0은 제한 없음';
        if(limit.disabled&&!validLimit(limit.value))limit.value=cfg.limit;
        showDefaultTokens();
        for(const item of $('#range').options)item.disabled=+item.value<min;
        if(+$('#range').value<min)$('#range').value=min;
    }
    $('#mode').onchange=limitRange;
    limitRange();
    function syncStudy(){
        $('#studyFields').disabled=!$('#study').checked;
        const field=$('#studyLimit');
        if($('#studyFields').disabled&&!validLimit(field.value,1))field.value=cfg.studyLimit;
    }
    $('#study').onchange=syncStudy;
    syncStudy();
    function render(){
        const l=draft[current],fields=analysisFields(current,base);
        const keys=Object.keys(fields),activeTags=tagKeys.filter(k=>keys.includes(k));
        const row=(k,label)=>`<div class="prefrow"><span>${label}</span>
          ${['ask','save'].map((col,i)=>`<input type="checkbox" aria-label="${fields[k]} ${i?'저장':'분석'}" id="${col}-${k}" ${l[i?'save':'analyze'].includes(k)?'checked':''}>`).join('')}</div>`;
        $('#level').innerHTML='<option value="">미설정</option>'+choices(['입문',...levels[current]],l.level);
        $('#fields').innerHTML=`<p class="hint">표제어, 원문 표현, 품사, 기본 뜻, 원문은 항상 저장해요.${current==='zh'?' 다른 표기가 있으면 간체·번체도 함께 저장해요.':''}</p>
          <div class="fieldRows"><div class="prefrow prefHead"><b>선택 항목</b><b>분석</b><b>저장</b></div>
          ${keys.filter(k=>!tagKeys.includes(k)).map(k=>row(k,fields[k])).join('')}
          <div class="prefrow">
            <button type="button" class="plain" id="tagToggle" aria-expanded="false" aria-controls="autoTags">자동 태그 <small id="tagCount"></small></button>
            <input type="checkbox" aria-label="자동 태그 분석" id="ask-tags">
            <input type="checkbox" aria-label="자동 태그 저장" id="save-tags">
          </div>
          <div id="autoTags" hidden>
            ${activeTags.map(k=>row(k,fields[k].replace(' 태그',''))).join('')}
            ${current==='en'?`<div id="exams" hidden><div class="two">${exams[current].map((name,i)=>check('exam'+i,name,l.exams.includes(name))).join('')}</div>
            </div>`:''}
            <p class="hint">난이도${current==='en'?'와 시험 관련성은':'는'} AI 추정이에요.${current==='en'?' 실제 출제 빈도와 다를 수 있어요.':''}</p>
          </div></div>
          <label><span class="bar"><span>추가 분석 지시 · ${languages[current]} 프리셋 공통</span>
            <small id="instructionCount"></small></span>
            <textarea id="instructions" rows="2" aria-describedby="instructionCount" placeholder="예) 비슷한 표현의 차이를 한 문장으로 설명해 줘."></textarea></label>`;
        const instructions=$('#instructions'),count=$('#instructionCount');
        instructions.value=l.prompt;
        function updateCount(){
            const length=lengthOf(instructions.value);
            const over=length>instructionLimit;
            if(!over&&instructions.getAttribute('aria-invalid')==='true')status('');
            count.textContent=length+' / '+instructionLimit+'자'+(over?' · '+(length-instructionLimit)+'자 초과':'');
            count.classList.toggle('error',over);
            instructions.setAttribute('aria-invalid',String(over));
        }
        instructions.oninput=updateCount;
        updateCount();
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
        const selectedTags=()=>activeTags.filter(k=>ask(k).checked);
        function syncTags(){
            const active=selectedTags(),saved=active.filter(k=>save(k).checked);
            ask('tags').checked=active.length>0;
            save('tags').disabled=!active.length;
            save('tags').checked=!!active.length&&saved.length===active.length;
            save('tags').indeterminate=!!saved.length&&saved.length!==active.length;
            $('#tagCount').textContent=active.length+'/'+activeTags.length;
            if(ask('exam'))$('#exams').hidden=!ask('exam').checked;
        }
        for(const k of keys){
            ask(k).onchange=()=>{syncRow(k);syncTags();};
            if(tagKeys.includes(k))save(k).onchange=syncTags;
            syncRow(k);
        }
        // Restore the previous subset if the group was switched off by mistake.
        let previous=['level','usage'],saved=[];
        ask('tags').onchange=()=>{
            const on=ask('tags').checked;
            if(!on){
                previous=selectedTags();
                saved=previous.filter(k=>save(k).checked);
            }
            for(const k of activeTags){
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
        const keys=Object.keys(analysisFields(current,base));
        // A hidden option may still be enabled for one-off use of an older preset.
        const selected=(col,previous)=>[...keys.filter(k=>$('#'+col+'-'+k).checked),...previous.filter(k=>!keys.includes(k))];
        draft[current]={level:$('#level').value,analyze:selected('ask',draft[current].analyze),save:selected('save',draft[current].save),
            exams:exams[current].filter((_,i)=>$('#exam'+i).checked),prompt:$('#instructions').value};
    }
    $('#lang').onchange=()=>{read();current=$('#lang').value;render();};
    render();
    function controls(){
        const types=Object.keys(kinds).filter(k=>$('#card'+k).checked);
        const next={limit:$('#limit').value,profile:$('#profile').value,mode:+$('#mode').value,range:+$('#range').value,types};
        next.retries=+$('#retries').value;
        next.maxTokens=customTokens?tokenField.value.trim():'';
        next.studyLimit=Number($('#studyLimit').value);
        next.theme=$('#theme').value;
        next.fonts=Object.fromEntries(Object.keys(fontLanguages).map(lang=>[lang,$('#font-'+lang).value]));
        for(const id of ['enabled','reasoning','study','auto','typing'])next[id]=$('#'+id).checked;
        return next;
    }
    // Compare only on exit. Language and tab switches can reorder the same choices.
    function snapshot(){
        read();
        const langs=Object.values(draft).map(l=>[l.level,l.prompt,[...l.analyze].sort(),[...l.save].sort(),[...l.exams].sort()]);
        return JSON.stringify([controls(),langs]);
    }
    const initial=snapshot();
    a.watchChanges(()=>snapshot()!==initial||editor?.changed(),next=>{
        askToLeave(a.dialog,save=>guard(async()=>{
            if(save)await saveSettings();
            await next();
        },true)());
    });
    async function saveSettings(){
        read();
        const values=controls();
        const limit=Number(values.limit);
        if(!validLimit(values.limit))throw Error('추천 개수는 0 이상의 정수로 지정하세요.');
        if(values.maxTokens&&(!/^\d+$/.test(values.maxTokens)||!validLimit(values.maxTokens,1))){
            switchTab(false);
            tokenField.setAttribute('aria-invalid','true');
            tokenField.focus();
            throw Error('최대 출력 토큰은 1 이상의 정수로 입력하세요.');
        }
        values.maxTokens=Number(values.maxTokens);
        const invalidCount=!validLimit(values.studyLimit,1);
        if(invalidCount||(values.study&&!values.types.length)){
            switchTab(false);
            $('#studyOpts').open=true;
            $('#studyOpts').scrollIntoView({block:'nearest'});
            if(invalidCount)throw Error('한 번에 공부할 카드 수를 1 이상의 정수로 지정하세요.');
            throw Error('복습할 카드 유형을 하나 이상 고르세요.');
        }
        const langs=structuredClone(draft);
        for(const [lang,opts] of Object.entries(langs)){
            if(lengthOf(opts.prompt)>instructionLimit){
                switchTab(false);
                $('#lang').value=current=lang;
                $('#fields').closest('details').open=true;
                render();
                $('#instructions').scrollIntoView({block:'center'});
                throw Error(languages[lang]+' 추가 분석 지시를 '+instructionLimit+'자 이내로 줄여 주세요.');
            }
            opts.prompt=opts.prompt.trim();
        }
        const next={...cfg,...values,langs,limit};
        if(editor)next.prompts=editor.value();
        status('설정을 저장하고 있어요…');
        await persist(next);
        a.watchChanges();
    }
    $('#apply').onclick=guard(async()=>{
        await saveSettings();
        if(afterSave)return afterSave();
        if(a.selection)await a.lookup();
        else await a.library();
        status('설정을 저장했어요.');
    },true);
}
