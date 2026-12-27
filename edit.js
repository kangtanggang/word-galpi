import {languages,normalize,key,makeWord,blank,fieldsFor,detailKeys,uid,unique,splitTags,tagsOf,kinds,addCards} from './core.js';
import {esc,options,input,check} from './view.js';

export function bulk(a,words,names,cards){
    const {show,$,guard}=a;
    const items=cards?Object.values(kinds):names;
    show(`<h2>${cards?'복습 카드 관리':'태그 편집'} <small>${words.length}개 표현</small></h2>
        <p class="hint">${cards?'동일한 카드는 중복 생성하지 않아요. 빈칸은 원문 표현을 찾을 수 있는 예문마다 만들어요.':'일부에만 있는 태그는 그대로 두면 바뀌지 않아요.'}</p>
        ${cards?'':'<input id="findTag" type="search" placeholder="태그 검색">'}
        <div class="list">${items.map((n,i)=>check('t'+i,n)).join('')}</div>
        ${cards?'':input('newTag','새 태그 · 쉼표로 구분')}<div class="actions">
        ${cards?'<button id="removeCards" class="danger">카드만 삭제</button>':''}<button class="primary" id="apply">${cards?'카드 생성':'적용'}</button></div>`);
    const changes=new Map();
    const counts=new Map();
    for(const w of words)for(const tag of tagsOf(w))counts.set(tag,(counts.get(tag)||0)+1);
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
                for(const w of draft)for(const s of w.senses){
                    if(!del)count+=addCards(s,types);
                    else{count+=s.cards.filter(c=>types.includes(c.type)).length;s.cards=s.cards.filter(c=>!types.includes(c.type));}
                }
            }else{
                const added=splitTags($('#newTag').value);
                for(const w of draft){
                    w.tags=unique([...w.tags,...added]);
                    for(const [name,on] of changes){
                        if(on){if(!tagsOf(w).includes(name))w.tags.push(name);}
                        else for(const field of ['tags','auto'])w[field]=w[field].filter(t=>t!==name);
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

export function manage(a,words,names){
    const {$,cfg,show,guard}=a;
    show(`<h2>태그 관리</h2><label>태그 선택<select id="which"><option value="">새 태그</option>${options(names,-1)}</select></label>
        ${input('tagName','이름')}<label>필터 표시색<input type="color" id="color" value="#586c98"></label>
        ${check('pin','필터 상단에 고정')}
        <p class="hint">이름 변경과 삭제는 이 태그를 쓰는 모든 표현에 적용돼요. 단어는 삭제되지 않아요.</p>
        <div class="actions"><button id="deleteTag" class="danger">삭제</button><button class="primary" id="apply">저장</button></div>`);
    const current=()=>names[$('#which').value]||'';
    $('#which').onchange=()=>{
        const tag=cfg.custom?.find(o=>o.name===current());
        $('#tagName').value=current();$('#pin').checked=!!tag?.pin;$('#color').value=tag?.color||'#586c98';
        $('#deleteTag').hidden=!current();
    };
    $('#which').onchange();
    function action(del){
        return guard(async()=>{
            const old=current(),name=del?'':normalize($('#tagName').value);
            if(!del&&(!name||name.length>40||/[,，#]/.test(name)))throw Error('쉼표나 # 없이 1~40자로 입력하세요.');
            if(del&&!confirm('이 태그를 삭제할까요?'))return;
            if(old&&old!==name){
                const changed=structuredClone(words.filter(w=>tagsOf(w).includes(old)));
                for(const w of changed){
                    for(const f of ['auto','tags'])w[f]=w[f].filter(t=>t!==old);
                    if(name&&!tagsOf(w).includes(name))w.tags.push(name);
                }
                await a.db.commit(changed);
            }
            cfg.custom=(cfg.custom||[]).filter(o=>o.name!==old&&o.name!==name);
            if(name)cfg.custom.push({name,pin:$('#pin').checked,color:$('#color').value});
            a.persist();await a.library();
        },true);
    }
    $('#apply').onclick=action(false);$('#deleteTag').onclick=action(true);
}

export function editWord(a,original){
    const {$,all,show,guard,cfg}=a;
    const w=original?structuredClone(original):makeWord({term:'',lang:a.filter.lang||'en'});
    const newEx=()=>({id:uid(),form:'',sentence:'',translation:'',literal:'',source:''});
    const newSense=()=>({id:uid(),pos:'',meaning:'',examples:[newEx()],cards:[]});
    if(!original)w.senses.push(newSense());
    function render(){
        const fields=fieldsFor(w.lang);
        show(`<div class="bar"><h2>${original?'표현 편집':'직접 추가'}</h2>${check('fav','즐겨찾기',w.star)}</div>
            <div class="two">${input('term','표제어',w.term)}<label>언어<select id="lang" ${original?'disabled':''}>${options(languages,w.lang)}</select></label></div>
            ${input('tags','태그 · 쉼표로 구분',tagsOf(w).join(', '))}
            ${w.senses.map((s,i)=>`<section class="sense"><div class="bar"><b>뜻 ${i+1}</b>
            ${w.senses.length>1?'<button class="plain removeSense danger">이 뜻 삭제</button>':''}</div>
            ${input('meaning'+i,'기본 뜻',s.meaning)}${input('pos'+i,'품사·유형',s.pos)}
            ${s.examples.map((e,j)=>`<details ${j===0?'open':''}><summary>예문 ${j+1} · ${esc(e.form||w.term)}</summary>
            ${['form','sentence','translation','literal','source'].map((id,n)=>input('ex'+i+'-'+j+id,['원문에 나온 형태','원문','번역','직역','화자'][n],e[id],n>0&&n<4)).join('')}
            <button class="plain danger removeEx" data-j="${j}">예문 삭제</button></details>`).join('')}
            <button class="plain addEx">＋ 예문</button>
            <details><summary>상세 정보 편집</summary>${detailKeys(w.lang).map(id=>input(id+i,fields[id],s[id],id!=='reading')).join('')}</details>
            </section>`).join('')}
            <button class="plain" id="addSense">＋ 새 뜻 추가</button>
            <div class="actions sticky"><button id="back">취소</button><button id="save" class="primary">저장</button></div>${original?'<button class="wide plain danger" id="remove">이 표현 삭제</button>':''}`);
        function read(){
            w.term=normalize($('#term').value);w.star=$('#fav').checked;
            const allTags=splitTags($('#tags').value);
            w.auto=w.auto.filter(t=>allTags.includes(t));w.tags=allTags.filter(t=>!w.auto.includes(t));
            w.senses.forEach((s,i)=>{
                for(const id of ['meaning','pos',...detailKeys(w.lang)])s[id]=normalize($('#'+id+i).value);
                s.examples.forEach((e,j)=>{
                    for(const id of ['form','sentence','translation','literal','source'])e[id]=normalize($('#ex'+i+'-'+j+id).value);
                });
            });
        }
        $('#lang').onchange=()=>{read();w.lang=$('#lang').value;render();};
        $('#addSense').onclick=()=>{read();w.senses.push(newSense());render();};
        all('.sense').forEach((el,i)=>{
            const s=w.senses[i];
            el.querySelector('.addEx').onclick=()=>{read();s.examples.push(newEx());render();};
            const remove=el.querySelector('.removeSense');
            if(remove)remove.onclick=()=>{read();w.senses.splice(i,1);render();};
            el.querySelectorAll('.removeEx').forEach(btn=>btn.onclick=()=>{read();s.examples.splice(+btn.dataset.j,1);render();});
        });
        $('#back').onclick=guard(a.library);
        if(original)$('#remove').onclick=guard(async()=>{
            if(!confirm('이 표현과 연결된 모든 복습 카드를 삭제할까요?'))return;
            await a.db.commit([],[w.id]);await a.library();
        },true);
        $('#save').onclick=guard(async()=>{
            read();
            if(!w.term||w.senses.some(s=>!s.meaning))throw Error('표제어와 각 뜻을 입력하세요.');
            for(const s of w.senses){
                s.examples=s.examples.filter(e=>e.sentence||e.translation||e.form);
                for(const e of s.examples)e.form||=w.term;
                const before=original?.senses.find(o=>o.id===s.id);
                s.cards=s.cards.filter(c=>c.type!=='gap'||s.examples.some(e=>e.id===c.ref&&blank(e)!==null));
                if(cfg.study&&cfg.auto){
                    if(!before)addCards(s,cfg.types);
                    else if(cfg.types.includes('gap'))for(const ex of s.examples){
                        if(!before.examples.some(e=>e.id===ex.id))addCards({...s,examples:[ex]},['gap']);
                    }
                }
            }
            if(original&&allCount(original)>allCount(w)&&!confirm('삭제한 뜻이나 바뀐 예문에 연결된 복습 카드도 삭제됩니다. 저장할까요?'))return;
            await a.db.commit([w]);await a.library();
        },true);
    }
    const allCount=item=>item.senses.reduce((n,s)=>n+s.cards.length,0);
    render();
}
