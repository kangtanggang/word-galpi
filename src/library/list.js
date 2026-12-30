import { allCards } from '../domain/cards.js';
import { recentAnalysis } from '../analysis/recent.js';
import { languages } from '../domain/language.js';
import { searchIndex, exampleGroups } from '../domain/search.js';
import { unique } from '../domain/text.js';
import { tagsOf, matchingSenses, wordView } from '../domain/tags.js';
import { esc, options, check } from '../ui/view.js';
import { searchBar, searchHints, highlight, showExamples } from './search-view.js';

const pageSize=30;
function wordSummary(w,senses,search){
    const {lang}=w;
    const mark=value=>highlight(value,search.query);
    const readings=lang==='ja'||lang==='zh'?senses.map(s=>s.reading?.trim()||''):[];
    const separate=readings.some(value=>value!==readings[0]);
    const reading=value=>value?` <small lang="${esc(lang)}">${mark(value)}</small>`:'';
    const star=w.star?'<span role="img" aria-label="즐겨찾기">★</span>':'';
    const title=`<span><b class="term" lang="${esc(lang)}">${mark(w.term)}</b>${separate?'':reading(readings[0])}</span>`;
    const meanings=separate
        ?senses.map((s,i)=>`<span>${mark(s.meaning)}${reading(readings[i])}</span>`).join('')
        :`<span>${senses.map(s=>mark(s.meaning)).join(' · ')}</span>`;
    const preview=search.preview(w,senses);
    return `<span class="wordTitle">${title}${star}</span>${meanings}${preview?`<span class="searchPreview">${mark(preview)}</span>`:''}`;
}
export async function showLibrary(a) {
    const {db,cfg,$,all,show,status,guard}=a;
    status('단어장을 불러오고 있어요…');
    const map=await db.load();
    if(!a.dialog.open)return;
    const words=[...map.values()].sort((a,b)=>b.added-a.added);
    const state=a.filter??={lang:'',filter:'',mode:'word',query:'',tags:new Set(),page:0};
    const custom=cfg.custom||[];
    const counts=new Map();
    for(const w of words)for(const tag of tagsOf(w))counts.set(tag,(counts.get(tag)||0)+1);
    const names=unique([...custom.filter(t=>t.pin).map(t=>t.name),...counts.keys(),...custom.map(t=>t.name)]);
    for(const t of state.tags)if(!names.includes(t))state.tags.delete(t);
    if(!cfg.study&&['new','due'].includes(state.filter))state.filter='';
    const old=a.context().extensionSettings.galpiNotebook?.cards?.length;
    const recent=recentAnalysis();
    show(`<div class="bar"><h2>내 단어장 <small>${words.length}</small></h2>
        <div class="row">${recent?'<button class="plain" id="recent">최근 분석</button>':''}<button class="plain" id="manual">＋ 직접 추가</button><button id="files" class="plain">파일</button></div></div>
        ${old?`<button class="wide" id="migrate">이전 버전 카드 ${old}개 가져오기</button>`:''}
        ${searchBar(state)}
        <div class="two"><select id="language" aria-label="언어">${options({'':'모든 언어',...languages},state.lang)}</select>
        <select id="filter" aria-label="보기">${options({'':'최근 저장순',stars:'즐겨찾기',...(cfg.study?{due:'오늘 복습',new:'새 카드'}:{}),az:'가나다 · ABC'},state.filter)}</select></div>
        <div class="bar"><button class="plain" id="filters">태그 필터</button><button class="plain" id="manage">태그 관리</button><button class="plain" id="clear">필터 초기화</button></div>
        <div id="filtersPanel" hidden><p class="hint">공통 태그와 같은 뜻의 자동 태그를 조합해 찾아요. 난이도와 시험 관련성은 AI 추정이에요.</p><div id="taglist" class="tagrow"></div></div>
        <div class="bar"><small id="matches"></small><button id="multi" class="plain">선택</button></div>
        <div class="list"></div>
        <div class="bar" id="pages"><button class="plain" id="prev">〈 이전</button><small id="page"></small><button class="plain" id="next">다음 〉</button></div>
        <div id="bulk" hidden><div class="bar"><button id="pickAll" class="plain">검색 결과 전체 선택</button><small id="selected"></small></div>
            <div class="tagrow"><button id="bulkTags">태그 편집</button><button id="star">즐겨찾기</button>
            ${cfg.study?'<button id="cards">카드 관리</button>':''}<button id="del" class="danger">삭제</button></div></div>
        <div class="actions">${cfg.study?'<button id="review" class="primary">복습</button>':''}<button id="export">내보내기</button></div>`,'library');
    if(recent)$('#recent').onclick=guard(async()=>{
        const { results }=await import('../analysis/results.js');
        if(a.dialog.open)await results(a,recent);
    });
    const picked=new Set(),index=searchIndex();
    let matches=[],results,multi=false,timer,search,filters=[];
    function scope(w){
        const senses=filters.length?matchingSenses(w,filters):w.senses;
        if(!search.query&&search.mode!=='example')return senses;
        return senses.filter(s=>search.matches(w,s));
    }
    const selection=(requirePicked=false)=>{
        if(timer){clearTimeout(timer);timer=0;render();}
        if(requirePicked&&!picked.size)throw Error('편집할 표현을 선택하세요.');
        return picked.size?matches.filter(w=>picked.has(w.id)):matches;
    };
    // A filtered view is never passed to a writer. JSON and edits keep the complete record.
    const visibleWords=()=>selection().map(w=>wordView(w,scope(w)));
    function count(){
        $('#selected').textContent=picked.size+'개 선택';
        $('#pickAll').textContent=matches.length&&matches.every(w=>picked.has(w.id))?'선택 해제':'검색 결과 전체 선택';
        if(cfg.study)$('#review').textContent='복습 · '+(picked.size||matches.length)+'개';
    }
    function refreshMatches(){
        search=index(state.mode,state.query);
        filters=[...state.tags];
        matches=words.filter(w=>{
            if(state.lang&&w.lang!==state.lang)return false;
            if(state.filter==='stars'&&!w.star)return false;
            const senses=scope(w);
            if(state.filter==='due')return allCards({senses}).some(c=>c.due<=Date.now());
            if(state.filter==='new')return allCards({senses}).some(c=>!c.due);
            return senses.length>0;
        });
        if(picked.size){
            const visible=new Set(matches.map(w=>w.id));
            for(const id of picked)if(!visible.has(id))picked.delete(id);
        }
        if(state.filter==='az')matches.sort((a,b)=>a.term.localeCompare(b.term));
        results=search.mode==='example'?exampleGroups(matches,scope,search.query):matches;
    }
    function render(reset=true){
        if(timer){clearTimeout(timer);timer=0;reset=true;}
        if(reset)state.page=0;
        if(reset||!results)refreshMatches();
        const examples=search.mode==='example';
        const pages=Math.ceil(results.length/pageSize);
        state.page=Math.max(0,Math.min(state.page,pages-1));
        const rows=results.slice(state.page*pageSize,(state.page+1)*pageSize);
        $('#matches').textContent=(examples?results.length+'개 예문 · ':'')+matches.length+'개 표현';
        $('#pages').hidden=pages<=1;
        $('#page').textContent=(state.page+1)+' / '+pages;
        $('#prev').disabled=!state.page;
        $('#next').disabled=state.page>=pages-1;
        $('#filters').textContent=state.tags.size?'태그 · '+[...state.tags].join(', '):'태그 필터';
        $('#bulk').hidden=!multi;
        $('#multi').textContent=multi?'완료':'선택';
        $('.list').scrollTop=0;
        if(rows.length&&examples){
            showExamples($('.list'),rows,search.query,multi,picked,openWord,count);
            count();
            return;
        }
        $('.list').innerHTML=rows.map((w,i)=>`<div class="wordrow">${multi?check('select'+i,'',picked.has(w.id),'aria-label="선택"'):''}
           <button class="item">${wordSummary(w,scope(w),search)}</button></div>`).join('')||
           `<p class="box">${words.length?(examples?'조건에 맞는 원문 예문이 없어요.':'조건에 맞는 표현이 없어요.'):'채팅 원문을 선택하고 책 버튼을 눌러 첫 표현을 저장하세요.'}</p>`;
        all('.item').forEach((button,i)=>{
            const w=rows[i];
            if(multi)$('#select'+i).onchange=e=>{if(e.target.checked)picked.add(w.id);else picked.delete(w.id);count();};
            button.onclick=()=>multi?$('#select'+i).click():openWord(w);
        });
        count();
    }
    function taglist(){
        $('#taglist').innerHTML=names.map(t=>{
            const info=custom.find(o=>o.name===t);
            const color=/^#[\da-f]{6}$/i.test(info?.color)?'border-left:4px solid '+info.color:'';
            return `<button class="tag ${state.tags.has(t)?'picked':''}" style="${color}">${info?.pin?'★ ':''}${esc(t)} · ${counts.get(t)||0}</button>`;
        }).join('')||'<small>저장된 태그가 없어요.</small>';
        all('#taglist button').forEach((btn,i)=>btn.onclick=()=>{
            if(!state.tags.delete(names[i]))state.tags.add(names[i]);
            taglist();render();
        });
    }
    $('#filters').onclick=()=>{$('#filtersPanel').hidden=!$('#filtersPanel').hidden;taglist();};
    $('#clear').onclick=guard(async()=>{a.filter=null;await a.library();});
    $('#prev').onclick=()=>{state.page--;render(false);};
    $('#next').onclick=()=>{state.page++;render(false);};
    $('#multi').onclick=()=>{multi=!multi;picked.clear();render(false);};
    $('#pickAll').onclick=()=>{
        const yes=!matches.every(w=>picked.has(w.id));
        for(const w of matches)if(yes)picked.add(w.id);else picked.delete(w.id);
        render(false);
    };
    const field=$('#search');
    field.oninput=()=>{
        state.query=field.value;clearTimeout(timer);
        timer=setTimeout(()=>{timer=0;if(field.isConnected)render();},130);
    };
    $('#searchMode').onchange=e=>{
        state.mode=e.target.value;
        field.placeholder=searchHints[state.mode];
        render();
    };
    $('#language').onchange=e=>{state.lang=e.target.value;render();};
    $('#filter').onchange=e=>{state.filter=e.target.value;render();};
    function openWord(word,senses=scope(word)){
        return guard(async()=>{
            const { showWord }=await import('./detail.js');
            if(a.dialog.open)showWord(a,word,senses);
        })();
    }
    $('#manual').onclick=guard(async()=>{
        const { editWord }=await import('./edit.js');
        if(a.dialog.open)editWord(a,null);
    });
    $('#manage').onclick=guard(async()=>{
        const { manage }=await import('./bulk.js');
        if(a.dialog.open)manage(a,words,names);
    });
    for(const id of ['files','export','migrate']){
        if($('#'+id))$('#'+id).onclick=guard(async()=>{
            const mod=await import('../transfer/screen.js');
            if(a.dialog.open)mod.transfer(a,id==='export'?visibleWords():words,words);
        });
    }
    if(cfg.study)$('#review').onclick=guard(async()=>{
        const mod=await import('../review.js');
        if(a.dialog.open)mod.startStudy(a,visibleWords());
    });
    for(const id of ['bulkTags','star','cards','del']){
        if(!$('#'+id))continue;
        $('#'+id).onclick=guard(async()=>{
            const chosen=selection(true);
            if(id==='bulkTags'||id==='cards'){
                const { bulk }=await import('./bulk.js');
                const common=id==='cards'?[]:unique([...custom.map(t=>t.name),...words.flatMap(w=>w.tags)]);
                if(a.dialog.open)bulk(a,chosen,common,id==='cards',scope);
                return;
            }
            if(id==='del'){
                if(!confirm('선택한 표현 '+chosen.length+'개의 모든 뜻과 복습 카드를 삭제할까요?'))return;
                await db.commit([],chosen.map(w=>w.id));
            }else{
                const star=!chosen.every(w=>w.star);
                await db.commit(chosen.map(w=>({...w,star})));
            }
            await a.library();
        },true);
    }
    render(false);
}
