import { fieldsFor, tagKeys } from '../domain/language.js';
import { hasExample } from '../domain/words.js';
import { esc, check, tags, extras, exampleHTML } from '../ui/view.js';

export function learningInfo(row,item,index){
    const fields=fieldsFor(row.lang);
    const {available,optional,keep}=item;
    const action=id=>optional.includes(id)
        ?`<button type="button" class="addInfo" data-field="${id}" aria-label="${esc(fields[id])} 저장 선택"></button>`:'';
    const choice=id=>check('keep'+index+'_'+id,fields[id],keep.has(id));
    const tagChoices=available.filter(id=>tagKeys.includes(id));
    const choices=available.filter(id=>!tagKeys.includes(id)).map(choice).join('')
        +(tagChoices.length?`<details><summary>자동 태그</summary>${tagChoices.map(choice).join('')}</details>`:'');
    const badges=tagChoices.map(id=>{
        const values=tags([].concat(row[id]));
        if(!optional.includes(id))return id==='usage'||id==='exam'?values:'';
        return `<div class="bar"><span><small>${fields[id]}</small> ${values}</span>${action(id)}</div>`;
    }).join('');
    return exampleHTML(row,action)+extras(row.lang,row,action)+badges
        +(row.level||row.exam?.length?'<p class="hint">난이도와 시험 관련성은 AI 추정이에요.</p>':'')
        +(choices?'<details><summary>저장 항목 변경</summary>'+choices+'</details>':'');
}

// Both controls edit the same draft. The final save button is the only writer.
export function bindSaveOptions(el,index,row,item,word,include){
    const controls=item.available.map(id=>{
        const box=el.querySelector('#keep'+index+'_'+id);
        const button=el.querySelector('[data-field="'+id+'"]');
        function sync(enabled){
            box.disabled=!enabled;
            box.checked=enabled&&item.keep.has(id);
            if(button){
                button.disabled=!enabled;
                button.textContent=box.checked?'✓ 선택됨':'＋ 저장';
                button.setAttribute('aria-pressed',String(box.checked));
            }
        }
        function choose(on){
            if(box.disabled)return;
            if(on){
                item.keep.add(id);
                include();
            }else item.keep.delete(id);
            sync(true);
        }
        box.onchange=()=>choose(box.checked);
        if(button)button.onclick=()=>choose(!box.checked);
        return {id,sync};
    });
    // Preserve temporarily unavailable choices when switching back to a new sense.
    return destination=>{
        const sense=word?.senses.find(s=>s.id===destination);
        const duplicate=sense&&hasExample(sense,row);
        for(const {id,sync} of controls){
            const example=id==='translation'||id==='literal';
            sync(!sense||tagKeys.includes(id)||(example&&!duplicate));
        }
        if(word)el.querySelector('.destinationHint').textContent=duplicate
            ?'같은 예문이 있어요. 선택한 태그만 추가돼요.'
            :'기존 뜻을 고르면 새 예문과 선택한 태그만 추가돼요.';
    };
}
