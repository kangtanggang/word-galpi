import { commonTagDraft } from '../domain/tags.js';
import { key, splitTags, unique } from '../domain/text.js';
import { esc } from '../ui/view.js';

export function editCommonTags(a,words,names,cancel){
    const {$,show,guard}=a;
    const total=words.length,draft=commonTagDraft(words);
    show(`<div class="bar"><h2>태그 편집</h2><small>${total}개 표현</small></div>
        <input id="findTag" type="search" aria-label="태그 검색" placeholder="태그 검색">
        <div id="bulkTagList" class="list" role="group" aria-label="공통 태그"></div>
        <div class="tagLine"><button class="tagAdd" id="addTag" aria-controls="newTagForm" aria-expanded="false">＋ 새 태그</button></div>
        <div class="tagMenu" id="newTagForm" hidden>
            <form class="row"><input id="newTag" aria-label="새 태그 이름" placeholder="새 태그 이름 · 쉼표로 구분" autocomplete="off">
            <button class="plain" type="submit">＋ 만들기</button></form>
        </div>
        <div class="actions"><button id="cancel">취소</button><button class="primary" id="apply">적용</button></div>`);

    const list=$('#bulkTagList'),search=$('#findTag'),field=$('#newTag'),add=$('#addTag');
    function update(row,name){
        const count=draft.count(name);
        const box=row.querySelector('input');
        box.checked=count===total;
        box.indeterminate=count>0&&count<total;
        row.querySelector('small').textContent=count+'/'+total;
    }
    function render(){
        const query=key(search.value);
        const visible=query?names.filter(name=>key(name).includes(query)):names;
        list.innerHTML=visible.map(name=>`<label class="row check"><input type="checkbox"><span>${esc(name)}</span><small></small></label>`).join('');
        if(!visible.length){
            list.innerHTML=`<p class="hint">${query?'검색 결과가 없어요.':'새 태그를 만들어 선택한 표현에 붙여 보세요.'}</p>`;
            return;
        }
        list.querySelectorAll('label').forEach((row,i)=>{
            const name=visible[i];
            update(row,name);
            row.querySelector('input').onchange=()=>{
                draft.toggle(name);
                update(row,name);
            };
        });
        list.scrollTop=0;
    }
    function setOpen(open){
        $('#newTagForm').hidden=!open;
        add.setAttribute('aria-expanded',String(open));
        add.textContent=open?'닫기':'＋ 새 태그';
        if(open)field.focus();
        else{field.value='';add.focus({preventScroll:true});}
    }
    search.oninput=render;
    add.onclick=()=>setOpen($('#newTagForm').hidden);
    $('#newTagForm form').onsubmit=e=>{
        e.preventDefault();
        const created=splitTags(field.value);
        if(!created.length)return;
        created.forEach(draft.add);
        names=unique([...created,...names]);
        search.value='';
        setOpen(false);
        render();
    };
    $('#cancel').onclick=guard(cancel);
    $('#apply').onclick=guard(async()=>{
        splitTags(field.value).forEach(draft.add);
        const changed=draft.changedWords();
        if(changed.length)await a.db.commit(changed);
        await a.library();
    },true);
    render();
}
