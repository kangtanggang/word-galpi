import {prefs,languages,wordKey,fieldsFor,splitTags,unique,key,makeWord,appendRow} from './core.js';
import {theme} from './theme.js';
import {notebook,serverFiles} from './store.js';
import {modes,ranges,profiles,detect,analyze} from './analyze.js';
import {esc,options,input,check,marked,tags,extras,exampleHTML,tagPicker} from './view.js';

export function openNotebook({ui,context,selection,sync}) {
    const $=s=>ui.querySelector(s);
    const all=s=>[...ui.querySelectorAll(s)];
    if(!$('#sheetStyle')){
        const style=document.createElement('style');
        style.id='sheetStyle';
        style.textContent=theme;
        ui.append(style);
    }
    const dialog=document.createElement('dialog');
    dialog.lang='ko';
    dialog.setAttribute('aria-label','갈피 단어장');
    ui.append(dialog);
    const demo=!!globalThis.GALPI_OFFLINE_DEMO;
    const db=notebook(demo?globalThis.GALPI_OFFLINE_DEMO.files:serverFiles(context));
    const current=context().extensionSettings;
    const cfg=prefs(current.galpi2??{enabled:current.galpiNotebook?.enabled!==false});
    const controller=new AbortController();
    function persist(){
        context().extensionSettings.galpi2=structuredClone(cfg);
        context().saveSettingsDebounced();
        sync();
    }
    let busy=false, saving=false;
    function status(msg,bad=false){
        const el=dialog.querySelector('.status');
        if(!el)return;
        el.textContent=msg;
        el.classList.toggle('error',bad);
        if(bad)el.scrollIntoView({block:'nearest'});
    }
    function guard(fn,write=false){
        return async ev=>{
            if(busy||!dialog.open)return;
            busy=true;saving=write;
            const btn=ev?.currentTarget;
            const form=$('main');
            if(btn)btn.disabled=true;
            form.inert=true;
            dialog.setAttribute('aria-busy','true');
            try {await fn(ev);}
            catch(e){if(dialog.open)status(e.message||'작업 중 문제가 생겼어요.',true);}
            finally {
                busy=saving=false;
                if(btn)btn.disabled=false;
                form.inert=false;
                dialog.removeAttribute('aria-busy');
            }
        };
    }
    function show(html,highlight=''){
        if(controller.signal.aborted)return;
        const date=new Date();
        const today=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' / ');
        dialog.innerHTML=`<div class="rings" aria-hidden="true"></div>
        <header><div class="row"><strong>갈피</strong><time>${today}</time></div>
        <div class="row"><button id="library" class="plain ${highlight==='library'?'on':''}">단어장</button><button class="plain ${highlight==='settings'?'on':''}" id="settings">설정</button>
        <button id="close" class="plain" aria-label="닫기">×</button></div></header>
        <main>${html}</main><div class="status" role="status"></div>`;
        $('#close').onclick=()=>{if(!saving)dialog.close();};
        $('#library').onclick=guard(()=>library());
        $('#settings').onclick=guard(()=>settings());
        dialog.scrollTop=0;
    }
    async function library(){
        const mod=await import('./library.js');
        if(dialog.open)await mod.showLibrary(a);
    }
    async function settings(){
        const mod=await import('./settings.js');
        if(dialog.open)mod.showSettings(a);
    }
    const a={$,all,show,status,guard,db,dialog,context,cfg,persist,demo,library,settings,selection,lookup:()=>lookup(a,selection)};
    dialog.oncancel=e=>{if(saving)e.preventDefault();};
    dialog.onclose=()=>{controller.abort();dialog.replaceChildren();dialog.remove();};
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.showModal();
    show('<p class="box">단어장을 열고 있어요…</p>');
    if(selection)lookup(a,selection,controller.signal);
    else guard(library)();
    a.signal=controller.signal;
}

function lookup(a,selection,signal=a.signal){
    const {$,cfg,show,context,status,guard,demo}=a;
    const {term,paragraph,sentence,message,source}=selection;
    const lang=detect(/[\u3040-\u30ff\p{Script=Han}]/u.test(term)?paragraph:term);
    const ps=profiles(context());
    const profile=cfg.profile||context().extensionSettings.connectionManager?.selectedProfile;
    const areas=[sentence,paragraph,message];
    show(`<section class="sheet"><div class="bar"><span class="label">${esc(source||'선택한 표현')}</span><small>→ 한국어</small></div>
       <div class="grid"><h1>${esc(term)}</h1><div class="example">${marked(sentence,term)}</div></div></section>
       <div class="two"><label>학습 언어<select id="lang">${options(languages,lang)}</select></label>
       <label>연결 프로필<select id="profile"><option value="">프로필 선택</option>${options(Object.fromEntries(ps.map(p=>[p.id,p.name])),profile)}</select></label></div>
       <div class="two"><label>분석 범위<select id="mode">${options(modes,cfg.mode)}</select></label>
       <label>참고 문맥<select id="range">${options(ranges,cfg.range)}</select></label></div>
       <p class="hint" id="summary"></p>
       <details id="previewText"><summary>전송할 원문 확인 및 수정</summary>
       ${input('focus','선택 표현',term)}${input('scope','분석 대상','',true)}${input('text','참고 문맥','',true)}
       <p class="hint">범위를 바꾸면 해당 원문을 다시 불러와요.</p></details>
       <p class="hint">${demo?'체험용 예시만 사용해요. 외부 전송이 없어요.':'분석할 때 위 원문과 언어별 분석 지시를 선택한 프로필로 보내요. 모델 사용료가 들 수 있어요.'}</p>
       <div class="actions"><button id="cancel">취소</button><button class="primary" id="analyze">${demo?'예시 분석':'분석하기'}</button></div>`);
    function summary(){
        const l=cfg.langs[$('#lang').value];
        $('#summary').textContent='내 수준 · '+(l.level||'미설정')+'　'+(+$('#mode').value?'추가 추천 · '+(cfg.limit?cfg.limit+'개 이내':'제한 없음'):'선택한 의미 단위만 분석');
    }
    function range(){
        const i=+$('#mode').value;
        const min=Math.max(0,i-1);
        for(const o of $('#range').options)o.disabled=+o.value<min;
        if(+$('#range').value<min)$('#range').value=min;
        $('#scope').value=i?areas[i-1]:$('#focus').value;
        $('#text').value=areas[+$('#range').value];
        summary();
    }
    range();
    $('#mode').onchange=$('#range').onchange=range;
    $('#lang').onchange=summary;
    $('#focus').oninput=()=>{if(!+$('#mode').value)$('#scope').value=$('#focus').value;};
    $('#cancel').onclick=()=>a.dialog.close();
    $('#analyze').onclick=guard(async()=>{
        const val=id=>$('#'+id).value.trim();
        const req={mode:+val('mode'),lang:val('lang'),profile:val('profile'),focus:val('focus'),scope:val('scope'),context:val('text'),limit:cfg.limit,source};
        if(!req.focus||!key(req.scope).includes(key(req.focus))||!key(req.context).includes(key(req.scope)))
            throw Error('참고 문맥 안에 분석 대상과 선택 표현이 모두 있어야 해요.');
        if(!req.profile)throw Error('연결 프로필을 선택하세요. 목록이 비어 있다면 연결 관리자에서 지원되는 프로필을 저장해 주세요.');
        const opts=cfg.langs[req.lang];
        status('선택한 표현을 분석하고 있어요…');
        const rows=await analyze(context(),req,opts,signal);
        if(signal.aborted)return;
        await results(a,rows,opts);
    });
}

async function results(a,rows,opts){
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
        $('#retryFile').onclick=guard(()=>results(a,rows,opts));
        return;
    }
    if(!a.dialog.open)return;
    const existing=rows.map(r=>previous.get(wordKey(r)));
    const html=rows.map((r,i)=>{
        const old=existing[i];
        const dup=old?`<label class="destination">이미 저장된 표현 · 저장할 위치
            <select id="dest${i}"><option value="">기존 뜻 또는 새 뜻 선택</option>
            ${old.senses.map((s,j)=>`<option value="${s.id}">${j+1}. ${esc(s.meaning)} · 예문 ${s.examples.length}개</option>`).join('')}
            <option value="new">＋ 새로운 의미로 추가</option><option value="skip">저장하지 않음</option></select></label>
            <p class="hint">기존 뜻을 고르면 예문과 선택한 태그만 추가돼요.</p>`:'';
        return `<div class="result"><input class="choose" id="pick${i}" aria-label="${esc(r.term)} 선택" type="checkbox" ${!i?'checked':''}>
        <details ${!i?'open':''}><summary><span class="term">${esc(r.term)}</span> <small>${esc(r.pos)} ${esc(r.level)}</small>
        ${old?'<span class="tag">저장됨</span>':''}<span class="definition">${esc(r.meaning)}</span></summary>
        ${exampleHTML(r)}${extras(lang,r)}${tags([...(r.usage||[]),...(r.exam||[])])}
        ${r.level||r.exam?.length?'<p class="hint">난이도와 시험 관련성은 AI 추정이에요.</p>':''}
        <details><summary>저장할 정보 선택</summary>${opts.analyze.filter(id=>fields[id]&&r[id]?.length).map(id=>check('keep'+i+'_'+id,fields[id],opts.save.includes(id))).join('')}</details>
        </details>${dup}</div>`;
    }).join('');
    show(`<div class="bar"><h2>분석한 표현 <small>${rows.length}</small></h2><button class="plain" id="selectAll">전체 선택</button></div>
       <p class="hint">첫 번째는 직접 선택한 표현이에요. 저장하지 않은 결과는 창을 떠나면 사라져요.</p>${html}
       <div id="userTags" class="tagrow"></div>${input('tags','공통 태그 추가 · 쉼표로 구분')}
       <div class="actions sticky"><button id="save" class="primary"></button></div>`);
    const selected=tagPicker(a);
    const picked=()=>rows.map((_,i)=>i).filter(i=>$('#pick'+i).checked&&$('#dest'+i)?.value!=='skip');
    function refresh(){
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
            const keep=opts.analyze.filter(id=>$('#keep'+i+'_'+id)?.checked);
            appendRow(w,r,dest,cfg,keep,common);
            return w;
        });
        status('저장 중…');
        await db.commit(changes);
        if(!a.dialog.open)return;
        show(`<section class="flash"><h2>${changes.length}개 표현을 저장했어요</h2><p>${changes.map(w=>esc(w.term)).join(' · ')}</p></section>
          <div class="actions"><button id="savedList">단어장 보기</button><button class="primary" id="read">채팅으로</button></div>`);
        $('#savedList').onclick=guard(()=>a.library());
        $('#read').onclick=()=>a.dialog.close();
    },true);
}
