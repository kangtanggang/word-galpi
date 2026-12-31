import { analysisFields, tagKeys } from '../domain/language.js';
import { hasExample } from '../domain/words.js';
import { esc, check, tags, extras, exampleHTML } from '../ui/view.js';

export function learningInfo(row,item,index){
    const fields=analysisFields(row.lang,item.base);
    const {available,optional,keep}=item;
    const renderValue=(value,id)=>row.choices?.[id]?.map((entry,i)=>
        check('part-'+index+'-'+id+'-'+i,entry,item.selections[id].has(entry),`data-part="${id}"`)).join('')??esc(value);
    const action=id=>(optional.includes(id)||row.choices?.[id])
        ?`<label class="addInfo"><input type="checkbox" data-field="${id}" aria-label="${esc(fields[id])} 저장"><span>${row.choices?.[id]?'전체 저장':'저장'}</span></label>`:'';
    const choice=id=>check('keep'+index+'_'+id,fields[id],keep.has(id));
    const tagChoices=available.filter(id=>tagKeys.includes(id));
    const choices=available.filter(id=>!tagKeys.includes(id)).map(choice).join('')
        +(tagChoices.length?`<details><summary>자동 태그</summary>${tagChoices.map(choice).join('')}</details>`:'');
    const badges=tagChoices.map(id=>{
        const values=tags([].concat(row[id]));
        if(!optional.includes(id))return id==='usage'||id==='exam'?values:'';
        return `<div class="bar"><span><small>${fields[id]}</small> ${values}</span>${action(id)}</div>`;
    }).join('');
    return exampleHTML(row.lang,row,action)+extras(row.lang,row,{action,renderValue,fields})+badges
        +(choices?'<details><summary>저장 항목 변경</summary>'+choices+'</details>':'');
}

// Both controls edit the same draft. The final save button is the only writer.
export function bindSaveOptions(el,index,row,item,word,include){
    const controls=item.available.map(id=>{
        const inputs=el.querySelectorAll('#keep'+index+'_'+id+', [data-field="'+id+'"]');
        const values=row.choices?.[id],selection=item.selections[id];
        const parts=el.querySelectorAll(`[data-part="${id}"]`);
        function sync(enabled){
            parts.forEach((input,i)=>{
                input.disabled=!enabled;
                input.checked=enabled&&selection.has(values[i]);
            });
            for(const input of inputs){
                input.disabled=!enabled;
                input.indeterminate=enabled&&!!selection&&selection.size>0&&selection.size<values.length;
                input.checked=enabled&&item.keep.has(id)&&!input.indeterminate;
            }
        }
        parts.forEach((input,i)=>{
            input.onchange=()=>{
                if(input.disabled)return;
                if(input.checked){
                    selection.add(values[i]);
                    item.keep.add(id);
                    include();
                }else{
                    selection.delete(values[i]);
                    if(!selection.size)item.keep.delete(id);
                }
                sync(true);
            };
        });
        for(const input of inputs)input.onchange=()=>{
            if(input.disabled)return;
            if(selection){
                selection.clear();
                if(input.checked)for(const value of values)selection.add(value);
            }
            if(input.checked){
                item.keep.add(id);
                include();
            }else item.keep.delete(id);
            sync(true);
        };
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
        if(word){
            const variant=sense&&!sense.variants&&row.variants?' 비어 있는 다른 표기도 채워요.':'';
            el.querySelector('.destinationHint').textContent=(duplicate
                ?'같은 예문이 있어요. 선택한 태그를 추가해요.'
                :'기존 뜻을 고르면 새 예문과 선택한 태그를 추가해요.')+variant;
        }
    };
}
