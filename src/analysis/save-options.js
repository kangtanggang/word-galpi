import { analysisFields, tagKeys } from '../domain/language.js';
import { hasExample } from '../domain/words.js';
import { esc, check, tags, extras, exampleHTML } from '../ui/view.js';

const saveIcon='<svg class="saveIcon" viewBox="0 0 24 24" aria-hidden="true"><path class="plus" d="M12 4v16M4 12h16"/><path class="tick" d="m3.5 12.5 5.4 5.3L20.5 6.2"/><path class="some" d="M5 12h14"/></svg>';
export const saveLegend='<span class="saveLegend">추가 저장'+saveIcon+'</span>';

export function learningInfo(row,item,index){
    const fields=analysisFields(row.lang,item.base);
    const {available,optional,keep}=item;
    const renderTitle=id=>`<span data-save-title="${id}">${esc(fields[id])}</span>`;
    const renderValue=(value,id)=>row.choices?.[id]?.map((entry,i)=>
        check('part-'+index+'-'+id+'-'+i,entry,item.selections[id].has(entry),`data-part="${id}"`)).join('')??esc(value);
    function action(id){
        if(!optional.includes(id))return '';
        const label=esc(fields[id])+(row.choices?.[id]?' 전체 추가 저장':' 추가 저장');
        return `<label class="addInfo" title="${label}"><input type="checkbox" data-field="${id}" aria-label="${label}" ${keep.has(id)?'checked':''}>${saveIcon}</label>`;
    }
    const choice=id=>check('keep'+index+'_'+id,fields[id],keep.has(id));
    const tagChoices=available.filter(id=>tagKeys.includes(id));
    const choices=available.filter(id=>!tagKeys.includes(id)).map(choice).join('')
        +(tagChoices.length?`<details><summary>자동 태그</summary>${tagChoices.map(choice).join('')}</details>`:'');
    const badges=tagChoices.map(id=>
        `<div class="bar resultTag"><span><small>${renderTitle(id)}</small> ${tags([].concat(row[id]))}</span>${action(id)}</div>`
    ).join('');
    return exampleHTML(row.lang,row,action,renderTitle)+extras(row.lang,row,{action,renderValue,renderTitle})+badges
        +(choices?'<details class="keepMenu"><summary>기본 저장 항목 변경</summary><p class="hint">이번 분석에만 적용돼요. 언어별 설정은 그대로예요.</p>'+choices+'</details>':'');
}

// Both controls and the title highlight reflect the current draft. The final save button is the only writer.
export function bindSaveOptions(el,index,row,item,word,include){
    const controls=item.available.map(id=>{
        const title=el.querySelector(`[data-save-title="${id}"]`);
        const inputs=el.querySelectorAll(`#keep${index}_${id}, [data-field="${id}"]`);
        const values=row.choices?.[id],selection=item.selections[id];
        const parts=el.querySelectorAll(`[data-part="${id}"]`);
        function sync(enabled){
            const included=enabled&&item.keep.has(id);
            title?.classList.toggle('highlighted',included);
            parts.forEach((input,i)=>{
                input.disabled=!enabled;
                input.checked=enabled&&selection.has(values[i]);
            });
            for(const input of inputs){
                input.disabled=!enabled;
                input.indeterminate=enabled&&!!selection&&selection.size>0&&selection.size<values.length;
                input.checked=included&&!input.indeterminate;
            }
        }
        function update(keep){
            if(keep){
                item.keep.add(id);
                include();
            }else item.keep.delete(id);
            sync(true);
        }
        parts.forEach((input,i)=>{
            input.onchange=()=>{
                if(input.disabled)return;
                if(input.checked)selection.add(values[i]);
                else selection.delete(values[i]);
                update(selection.size>0);
            };
        });
        for(const control of inputs)control.onchange=()=>{
            if(control.disabled)return;
            if(selection){
                selection.clear();
                if(control.checked)for(const value of values)selection.add(value);
            }
            update(control.checked);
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
