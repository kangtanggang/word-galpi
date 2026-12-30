import { detailKeys, detailFields } from '../domain/language.js';
import { detailValue, editDetail } from '../domain/words.js';
import { esc, input } from '../ui/view.js';

// Keep drafts by sense, independent of the current order of senses and examples.
export function detailEditor(){
    const drafts=new WeakMap();
    function mount(root,lang,sense,index){
        const fields=detailFields(lang),keys=detailKeys(lang);
        const draft=drafts.get(sense)??new Map();
        drafts.set(sense,draft);
        for(const id of keys){
            const value=detailValue(lang,sense,id);
            if(!draft.has(id)&&value.trim())draft.set(id,value);
        }
        function render(){
            const visible=keys.filter(id=>draft.get(id)!=null);
            const missing=keys.filter(id=>draft.get(id)==null&&!['extra','romaji'].includes(id));
            root.innerHTML=visible.map(id=>`<div class="detailField">
                ${input(id+index,fields[id],draft.get(id),id!=='reading')}
                <button type="button" class="plain removeDetail" aria-label="${esc(fields[id])} 삭제" data-id="${id}">×</button>
                </div>`).join('')+(missing.length?`<details class="addDetail">
                <summary>＋ 항목 추가</summary>
                <div class="detailChoices">${missing.map(id=>`<button type="button" data-id="${id}">${esc(fields[id])}</button>`).join('')}</div>
                </details>`:'');
            for(const id of visible){
                const field=root.querySelector('#'+id+index);
                field.oninput=()=>draft.set(id,field.value);
            }
            for(const button of root.querySelectorAll('.removeDetail')){
                const id=button.dataset.id;
                button.onclick=()=>{
                    if((draft.get(id).trim()||detailValue(lang,sense,id).trim())&&
                        !confirm(`뜻 ${index+1}의 ‘${fields[id]}’ 항목을 삭제할까요?\n저장을 누르면 단어장에 반영돼요.`))return;
                    // null records a confirmed removal. Empty strings are still editable.
                    draft.set(id,null);
                    render();
                    root.querySelector('summary')?.focus({preventScroll:true});
                };
            }
            for(const button of root.querySelectorAll('.detailChoices button')){
                button.onclick=()=>{
                    const id=button.dataset.id;
                    draft.set(id,detailValue(lang,sense,id));
                    render();
                    root.querySelector('#'+id+index).focus();
                };
            }
        }
        render();
    }

    function apply(word){
        const {lang,senses}=word,fields=detailFields(lang),keys=detailKeys(lang);
        const cleared=[];
        senses.forEach((s,i)=>{
            for(const [id,value] of drafts.get(s)){
                if(keys.includes(id)&&value!==null&&!value.trim()&&detailValue(lang,s,id).trim()){
                    cleared.push(`뜻 ${i+1} · ${fields[id]}`);
                }
            }
        });
        if(cleared.length&&!confirm('내용을 비운 항목을 삭제하고 저장할까요?\n'+cleared.join('\n')))return false;
        for(const s of senses){
            for(const [id,value] of drafts.get(s)){
                if(keys.includes(id))editDetail(lang,s,id,value??'');
            }
        }
        return true;
    }
    return {mount,apply};
}
