import { languages, libraryView } from '../domain/language.js';
import { tagCatalog } from '../domain/filters.js';
import { esc, options } from '../ui/view.js';

const labels={level:'난이도',type:'어휘 유형',usage:'사용 상황',exam:'시험',custom:'사용자 지정'};
export const filterBar=`<div class="two">
    <select id="language" aria-label="언어">${options({'':'모든 언어',...languages},'')}</select>
    <select id="sort" aria-label="정렬">${options({recent:'최근 저장순',oldest:'오래된 순',dictionary:'사전순'},'recent')}</select></div>
    <div class="bar filterBar">
        <button class="plain" id="favorites" aria-pressed="false">☆ 즐겨찾기</button>
        <button class="plain" id="filters" aria-controls="filtersPanel" aria-expanded="false">필터 ▾</button>
        <button class="plain" id="multi">선택</button></div>
    <div id="filtersPanel" hidden>
        <div id="taglist"></div>
        <div class="bar"><button class="plain" id="manage">태그 관리</button><span id="resetSlot"></span></div>
    </div>
    <div class="tagLine" id="activeTags" hidden></div>
    <button class="plain" id="clear" hidden>초기화</button>`;

export function bindFilters(a,state,words,render){
    const {$,cfg}=a;
    const library=structuredClone(cfg.library||{lang:'',views:{}});
    const custom=new Map((cfg.custom||[]).map(t=>[t.name,t]));
    const panel=$('#filtersPanel'),list=$('#taglist'),chips=$('#activeTags'),clear=$('#clear');
    let view,catalog,buttons;
    function load(){
        state.lang=library.lang;
        $('#language').value=state.lang;
        view=library.views[state.lang||'all']??=libraryView();
        state.view=view;
        $('#sort').value=view.sort;
        state.words=state.lang?words.filter(w=>w.lang===state.lang):words;
        catalog=null;
        if(Object.values(view.groups).some(names=>names.length)){
            catalog=tagCatalog(state.words,cfg.custom||[]);
            for(const [id,names] of Object.entries(view.groups)){
                view.groups[id]=names.filter(t=>catalog[id].has(t));
            }
        }
        buttons=null;
        draw();
    }
    function change(){
        draw();
        render();
        a.rememberLibrary(library);
    }
    function toggle(id,name){
        const names=view.groups[id];
        if(names.includes(name))names.splice(names.indexOf(name),1);
        else names.push(name);
        change();
    }
    function build(){
        catalog??=tagCatalog(state.words,cfg.custom||[]);
        list.replaceChildren();
        buttons=[];
        for(const [id,tags] of Object.entries(catalog)){
            if(!tags.size)continue;
            const group=document.createElement('section');
            group.innerHTML=`<div class="bar"><b>${labels[id]}</b>${id==='custom'&&tags.size>1?
                `<select id="tagMode" aria-label="사용자 지정 태그 조건">${options({any:'하나라도',all:'모두 포함'},view.tagMode)}</select>`:''}</div>
                <div class="tagChoices"></div>`;
            const row=group.lastElementChild;
            for(const [name,count] of tags){
                const info=custom.get(name);
                const button=document.createElement('button');
                button.className='tag';
                button.textContent=(info?.pin?'★ ':'')+name+' · '+count;
                if(info)button.style.borderLeft='3px solid '+info.color;
                button.onclick=()=>toggle(id,name);
                buttons.push({button,id,name});
                row.append(button);
            }
            list.append(group);
        }
        if(!buttons.length)list.innerHTML='<small>저장된 태그가 없어요.</small>';
        const mode=$('#tagMode');
        if(mode)mode.onchange=()=>{view.tagMode=mode.value;change();};
    }
    function draw(){
        const selected=Object.entries(view.groups).flatMap(([id,names])=>names.map(name=>[id,name]));
        const open=!panel.hidden;
        $('#favorites').setAttribute('aria-pressed',String(view.star));
        $('#favorites').textContent=(view.star?'★':'☆')+' 즐겨찾기';
        $('#filters').textContent='필터'+(selected.length?' ('+selected.length+')':'')+(open?' ▴':' ▾');
        $('#filters').setAttribute('aria-expanded',String(open));
        chips.hidden=open||(!selected.length&&!view.star);
        clear.hidden=chips.hidden&&!open;
        if(open){
            if(!buttons)build();
            for(const {button,id,name} of buttons){
                const on=view.groups[id].includes(name);
                button.classList.toggle('picked',on);
                button.setAttribute('aria-pressed',String(on));
            }
            $('#resetSlot').append(clear);
        }else{
            chips.replaceChildren();
            for(const [id,name] of selected){
                const chip=document.createElement('button');
                chip.className='tagRemove';
                chip.setAttribute('aria-label',labels[id]+' '+name+' 해제');
                chip.innerHTML=`<span>${esc(name)}</span><span aria-hidden="true">×</span>`;
                chip.onclick=()=>toggle(id,name);
                chips.append(chip);
            }
            chips.append(clear);
        }
    }
    $('#filters').onclick=()=>{panel.hidden=!panel.hidden;draw();};
    $('#favorites').onclick=()=>{view.star=!view.star;change();};
    $('#language').onchange=e=>{
        library.lang=e.target.value;
        state.query=$('#search').value='';
        load();
        list.scrollTop=0;
        render();
        a.rememberLibrary(library);
    };
    $('#sort').onchange=e=>{view.sort=e.target.value;change();};
    clear.onclick=()=>{
        view.star=false;
        view.groups=libraryView().groups;
        change();
    };
    load();
}
