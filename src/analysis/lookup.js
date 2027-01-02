import { sentenceAt } from '../domain/quotation.js';
import { languages, modes, ranges, detect } from '../domain/language.js';
import { key } from '../domain/text.js';
import { esc, options, input, marked } from '../ui/view.js';
import { showFailure, retryStatus } from './feedback.js';
import { analyze, promptPreview } from './model.js';
import { presetAt, presetOptions } from '../prompts/presets.js';
import { profiles } from './profiles.js';
import { results } from './results.js';
import { rememberAnalysis } from './recent.js';

export async function lookup(a,reverse=/\p{Script=Hangul}/u.test(a.selection.term)){
    const {selection,signal}=a;
    const {$,cfg,show,context,status,guard,demo}=a;
    selection.sentence??=sentenceAt(selection.paragraph,selection.offset,selection.term);
    const {term,paragraph,sentence,message,source}=selection;
    const bilingual=!reverse&&[selection.display,selection.original,message].some(s=>typeof s==='string'&&s.length<=100000&&/\p{Script=Hangul}/u.test(s));
    const translation=reverse||bilingual?await import('./translation.js'):null;
    if(signal.aborted)return;
    const match=reverse?translation.sourceFor(selection):null;
    const guide=bilingual?translation.guideFor(selection):null;
    const lang=detect(reverse?match.paragraph:/[\u3040-\u30ff\p{Script=Han}]/u.test(term)?paragraph:term);
    const ps=profiles(context());
    const profile=cfg.profile||context().extensionSettings.connectionManager?.selectedProfile;
    const areas=[sentence,paragraph,message];
    const canSwitch=reverse||/\p{Script=Hangul}/u.test(paragraph);
    const shownLang=reverse?'ko':lang;
    show(`<section class="sheet"><div class="bar"><span class="label">${reverse?'원문 찾기':esc(source||'선택한 표현')}</span>
       ${canSwitch?`<button class="plain" id="direction">${reverse?'원문 직접 분석':'번역문에서 원문 찾기'}</button>`:'<small>→ 한국어</small>'}</div>
       <div class="grid"><h1 lang="${shownLang}">${esc(term)}</h1><div class="example" lang="${shownLang}">${marked(sentence,term)}</div></div></section>
       ${reverse?translation.sourceFields(match):''}
       <div class="two"><label>학습 언어<select id="lang">${options(languages,lang)}</select></label>
       <label>연결 프로필<select id="profile"><option value="">프로필 선택</option>${options(Object.fromEntries(ps.map(p=>[p.id,p.name])),profile)}</select></label></div>
       <div class="two"><label>분석 범위<select id="mode">${options(modes,cfg.mode)}</select></label>
       <label>참고 문맥<select id="range">${options(ranges,reverse?1:cfg.range)}</select></label></div>
       <label>이번 분석 프리셋<select id="lookupPreset">${presetOptions(cfg.prompts)}</select></label>
       <p class="hint" id="summary"></p>
       <details id="previewText"><summary>${reverse?'번역문 확인 및 수정':guide?'전송할 원문·번역문 확인 및 수정':'전송할 원문 확인 및 수정'}</summary>
       ${input('focus','선택 표현',term)}${reverse?input('translated','번역문',sentence,true):input('scope','분석 대상','',true)+input('text','참고 문맥','',true)}
       ${guide?input('exampleGuide','예문 발췌용 번역문 · 비우면 보내지 않아요','',true):''}
       ${reverse?'':'<p class="hint">범위를 바꾸면 해당 원문을 다시 불러와요.</p>'}</details>
       ${guide?'<p class="hint" id="guideNotice">예문 발췌용 번역문도 함께 보내요.</p>':''}
       <details id="previewPrompt"><summary>최종 프롬프트 미리보기</summary>
       <p class="hint">갈피가 연결 프로필에 넘길 내용이에요. 프로필 자체의 추가 지시는 제외돼요.</p>
       <pre class="promptPreview"></pre></details>
       <p class="hint">${demo?'체험용 예시만 사용해요. 외부 전송이 없어요.':'분석할 때 '+(reverse?'선택 표현, 번역문, 원문':'위 원문')+'과 언어별 분석 지시를 선택한 프로필로 보내요. 모델 사용료가 들 수 있어요.'}</p>
       <div class="actions"><button id="cancel">취소</button><button class="primary" id="analyze">${demo?'예시 분석':'분석하기'}</button></div>`);
    function summary(){
        const l=cfg.langs[$('#lang').value];
        $('#summary').textContent='내 수준 · '+(l.level||'미설정')+'　'+(+$('#mode').value?'추가 추천 · '+(cfg.limit?cfg.limit+'개 이내':'제한 없음'):'선택한 부분의 표현과 구성 어휘');
    }
    if(canSwitch)$('#direction').onclick=guard(()=>lookup(a,!reverse));
    const translatedRange=reverse?translation.bindSource(a,match):null;
    const updateGuide=reverse||guide?translation.bindGuide(a,guide,reverse):null;
    if(guide){
        $('#text').addEventListener('input',updateGuide);
        $('#exampleGuide').addEventListener('input',updateGuide);
    }
    function range(){
        if(reverse){translatedRange();updateGuide();summary();return;}
        const i=+$('#mode').value;
        const min=Math.max(0,i-1);
        for(const o of $('#range').options)o.disabled=+o.value<min;
        if(+$('#range').value<min)$('#range').value=min;
        $('#scope').value=i?areas[i-1]:$('#focus').value;
        $('#text').value=areas[+$('#range').value];
        updateGuide?.();
        summary();
    }
    range();
    $('#mode').onchange=$('#range').onchange=range;
    $('#lang').onchange=()=>{
        if(reverse)$('#text').lang=$('#lang').value;
        else a.all('.grid [lang]').forEach(el=>{el.lang=$('#lang').value;});
        summary();
    };
    if(!reverse)$('#focus').oninput=()=>{if(!+$('#mode').value)$('#scope').value=$('#focus').value;};
    $('#cancel').onclick=()=>a.dialog.close();
    function request(){
        const val=id=>$('#'+id).value.trim();
        const req={mode:+val('mode'),lang:val('lang'),profile:val('profile'),focus:val('focus'),scope:reverse?val('text'):val('scope'),context:val('text'),sentence:reverse?undefined:sentence,limit:cfg.limit,retries:cfg.retries,maxTokens:cfg.maxTokens,reasoning:cfg.reasoning,source};
        if(reverse){
            req.translated=val('translated');
            if(val('range')==='2')req.scope=val('scope');
        }
        if(guide&&!$('#exampleGuide').disabled)req.exampleGuide=val('exampleGuide')||undefined;
        const preset=presetAt(cfg.prompts,$('#lookupPreset')?.value);
        return {req,opts:{...cfg.langs[req.lang],base:preset.base,edits:preset.edits}};
    }
    function preview(){
        if(!$('#previewPrompt')?.open)return;
        const {req,opts}=request();
        $('.promptPreview').textContent=promptPreview(req,opts);
    }
    $('#previewPrompt').ontoggle=preview;
    $('main').oninput=preview;
    $('main').onchange=preview;
    $('#analyze').onclick=guard(async()=>{
        const {req,opts}=request();
        if(reverse)translation.validateSource(req);
        else if(!req.focus||!key(req.scope).includes(key(req.focus))||!key(req.context).includes(key(req.scope)))
            throw Error('참고 문맥 안에 분석 대상과 선택 표현이 모두 있어야 해요.');
        if(!req.profile)throw Error('연결 프로필을 선택하세요. 목록이 비어 있다면 연결 관리자에서 지원되는 프로필을 저장해 주세요.');
        status('선택한 표현을 분석하고 있어요…');
        const controller=new AbortController();
        const stop=()=>controller.abort();
        signal.addEventListener('abort',stop,{once:true});
        let rows;
        try{
            rows=await analyze(context(),req,opts,controller.signal,(...args)=>retryStatus(a,controller,...args));
        }catch(error){
            if(signal.aborted||!a.dialog.open)return;
            if(controller.signal.aborted){
                status('재시도를 중지했어요.');
                $('#analyze').textContent='다시 분석';
            }
            else if(error.details)showFailure(a,error);
            else throw error;
            return;
        }finally{
            signal.removeEventListener('abort',stop);
        }
        if(signal.aborted||!a.dialog.open)return;
        await results(a,rememberAnalysis(rows,opts));
    });
}
