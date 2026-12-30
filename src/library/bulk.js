import { kinds, addCards } from '../domain/cards.js';
import { normalize, key, unique, splitTags } from '../domain/text.js';
import { commonTagCounts, renameCommonTag } from '../domain/tags.js';
import { updateTagViews } from '../domain/filters.js';
import { options, check, input } from '../ui/view.js';

export function bulk(a,words,names,cards,scope){
    const {show,$,guard}=a;
    const items=cards?Object.values(kinds):names;
    show(`<h2>${cards?'복습 카드 관리':'태그 편집'} <small>${words.length}개 표현</small></h2>
        <p class="hint">${cards?'목록에 표시된 뜻의 카드만 변경해요. 같은 카드는 중복 생성하지 않아요.':'공통 태그만 변경해요. 뜻별 자동 태그는 표현 편집에서 바꿀 수 있어요.'}</p>
        ${cards?'':'<input id="findTag" type="search" placeholder="태그 검색">'}
        <div class="list">${items.map((n,i)=>check('t'+i,n)).join('')}</div>
        ${cards?'':input('newTag','새 태그 · 쉼표로 구분')}<div class="actions">
        ${cards?'<button id="removeCards" class="danger">카드만 삭제</button>':''}<button class="primary" id="apply">${cards?'카드 생성':'적용'}</button></div>`);
    const changes=new Map();
    const counts=cards?null:commonTagCounts(words);
    items.forEach((n,i)=>{
        const el=$('#t'+i);
        if(cards){el.checked=a.cfg.types.includes(Object.keys(kinds)[i]);return;}
        const num=counts.get(n)||0;
        el.indeterminate=num>0&&num<words.length;
        el.checked=num===words.length;
        el.onchange=()=>changes.set(n,el.checked);
    });
    if(!cards)$('#findTag').oninput=e=>names.forEach((n,i)=>$('#t'+i).parentElement.hidden=!key(n).includes(key(e.target.value)));
    function action(del){
        return guard(async()=>{
            const draft=structuredClone(words);
            let count=0;
            if(cards){
                const types=Object.keys(kinds).filter((k,i)=>$('#t'+i).checked);
                if(!types.length)throw Error('카드 유형을 선택하세요.');
                if(del&&!confirm('선택한 유형의 카드와 복습 기록만 삭제할까요?'))return;
                for(const w of draft)for(const s of scope(w)){
                    if(!del)count+=addCards(s,types);
                    else{count+=s.cards.filter(c=>types.includes(c.type)).length;s.cards=s.cards.filter(c=>!types.includes(c.type));}
                }
            }else{
                const added=splitTags($('#newTag').value);
                for(const w of draft){
                    w.tags=unique([...w.tags,...added]);
                    for(const [name,on] of changes){
                        if(on){if(!w.tags.includes(name))w.tags.push(name);}
                        else w.tags=w.tags.filter(t=>t!==name);
                    }
                }
            }
            if(!cards||count)await a.db.commit(draft);
            await a.library();
            if(cards)a.status('카드 '+count+'개를 '+(del?'삭제':'생성')+'했어요.');
        },true);
    }
    $('#apply').onclick=action(false);
    if(cards)$('#removeCards').onclick=action(true);
}

export function manage(a,words){
    const {$,cfg,show,guard}=a;
    const counts=commonTagCounts(words);
    const saved=new Map((cfg.custom||[]).map(t=>[t.name,t]));
    const names=unique([...saved.keys(),...counts.keys()]);
    names.sort((a,b)=>Number(!!saved.get(b)?.pin)-Number(!!saved.get(a)?.pin)||a.localeCompare(b,'ko'));
    const labels=names.map(name=>name+' ('+(counts.get(name)||0)+')');
    show(`<h2>태그 관리</h2><label>태그 선택<select id="which"><option value="">새 태그</option>${options(labels,-1)}</select></label>
        ${input('tagName','이름')}
        ${check('pin','필터 상단에 고정')}
        <p class="hint">사용자 지정 태그만 관리해요. 괄호 안은 모든 언어에서 이 태그를 쓰는 표현 수예요.</p>
        <div class="actions"><button id="deleteTag" class="danger">삭제</button><button class="primary" id="apply">저장</button></div>`);
    const current=()=>names[$('#which').value]||'';
    $('#which').onchange=()=>{
        const tag=saved.get(current());
        $('#tagName').value=current();$('#pin').checked=!!tag?.pin;
        $('#deleteTag').hidden=!current();
    };
    $('#which').onchange();
    function action(del){
        return guard(async()=>{
            const old=current(),name=del?'':normalize($('#tagName').value);
            if(!del&&(!name||name.length>40||/[,，#]/.test(name)))throw Error('쉼표나 # 없이 1~40자로 입력하세요.');
            if(!old&&names.includes(name))throw Error('이미 있는 태그예요. 태그 선택에서 골라 주세요.');
            if(old&&old!==name){
                const count=counts.get(old)||0;
                const prompt=del?'“'+old+'” 태그를 삭제할까요? 표현은 남아요.'
                    :names.includes(name)?'“'+old+'” 태그를 기존 “'+name+'” 태그와 합칠까요?'
                    :'“'+old+'” 태그 이름을 “'+name+'”으로 바꿀까요?';
                if(!confirm(prompt+'\n모든 언어의 표현 '+count+'개에 적용돼요.'))return;
                const changed=structuredClone(words.filter(w=>w.tags.includes(old)));
                for(const w of changed)renameCommonTag(w,old,name);
                if(changed.length)await a.db.commit(changed);
            }
            const custom=(cfg.custom||[]).filter(o=>o.name!==old&&o.name!==name);
            if(name)custom.push({...(saved.get(name)||saved.get(old)),name,pin:$('#pin').checked});
            const next={...cfg,custom};
            if(old&&old!==name&&cfg.library){
                next.library=structuredClone(cfg.library);
                updateTagViews(next.library,old,name);
            }
            await a.persist(next);await a.library();
        },true);
    }
    $('#apply').onclick=action(false);$('#deleteTag').onclick=action(true);
}
