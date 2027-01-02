import { matchParagraph, matchTranslation } from '../domain/parallel.js';
import { key } from '../domain/text.js';
import { detect } from '../domain/language.js';
import { input } from '../ui/view.js';

// Prefer explicit paragraph-local metadata. Do not open folds or call a translator.
function originalHint(block){
    if(!block?.closest('#chat .mes_text')||block.matches('.mes_text'))return '';
    const direct=block.dataset.original||block.dataset.sourceText;
    if(direct)return direct;
    const labeled='[lang|="en"],[lang|="zh"],[lang|="ja"],[data-role="original"]';
    const nested=block.querySelector(':scope > :is('+labeled+'):is([hidden],[data-role="original"])');
    if(nested)return nested.textContent;
    const adjacent=[block.previousElementSibling,block.nextElementSibling]
        .filter(el=>el?.matches(labeled)&&!el.matches('script,style,button,textarea'));
    return adjacent.length===1?adjacent[0].textContent:'';
}

export function sourceFor(selection){
    return selection.pairing??=matchParagraph(selection,originalHint(selection.block));
}

export function guideFor(selection){
    if(selection.guide===undefined)selection.guide=matchTranslation(selection);
    return selection.guide;
}

// Keep edits, including an intentionally cleared field, when the context range changes.
export function bindGuide(a,guide,reverse){
    const {$,selection}=a;
    const field=$(reverse?'#translated':'#exampleGuide');
    const values=reverse?{sentence:selection.sentence,paragraph:selection.paragraph}:guide;
    const edits=new Map();
    let current;
    field.addEventListener('input',()=>{
        edits.set(values[current],field.value);
    });
    return ()=>{
        const next=$('#mode').value==='2'?'paragraph':'sentence';
        if(current!==next){
            current=next;
            field.value=edits.get(values[next])??values[next];
        }
        if(!reverse){
            const available=!!values[next]&&key($('#text').value).includes(key(selection[next]));
            field.disabled=!available;
            field.closest('label').hidden=!available;
            $('#guideNotice').hidden=!available||!field.value.trim();
        }
    };
}

export function sourceFields(match){
    return `${input('text','대응 원문',match.paragraph,true)}
        <div id="sourceScope" hidden>${input('scope','찾을 원문 범위',match.paragraph,true)}</div>
        <p id="pairNote" class="hint"></p>`;
}

export function bindSource(a,match){
    const {$}=a;
    const texts=[match.sentence,match.paragraph,match.message];
    const text=$('#text'),range=$('#range'),scope=$('#scope'),lang=$('#lang');
    let current=1,manualLanguage=false;
    range.options[2].disabled=!match.message||match.message===match.paragraph;
    lang.addEventListener('change',()=>{manualLanguage=true;language();});
    function language(){
        const sample=current===2&&scope.value?scope.value:text.value;
        if(!manualLanguage&&sample.trim())lang.value=detect(sample);
        text.lang=scope.lang=lang.value;
    }
    function note(){
        $('#pairNote').textContent=!text.value.trim()?'원문을 특정하지 못했어요. 대응하는 외국어 원문을 입력해 주세요.':
            current===2?'원문 전체를 참고 문맥으로 보냅니다. 찾을 범위를 확인해 주세요.':
            match.guess&&text.value===match.paragraph?'대응하는 원문을 추정했어요. 분석 전에 맞는 문단인지 확인해 주세요.':
            '번역문에 대응하는 원문인지 확인하고 필요하면 수정하세요.';
        $('#analyze').disabled=!text.value.trim();
    }
    text.addEventListener('input',()=>{texts[current]=text.value;language();note();});
    scope.addEventListener('input',language);
    return ()=>{
        range.options[0].disabled=!match.sentence||$('#mode').value==='2';
        if(range.selectedOptions[0]?.disabled)range.value='1';
        const next=Number(range.value);
        if(current!==next){
            current=next;
            text.value=texts[current];
            if(current===2)scope.value=texts[1]&&key(text.value).includes(key(texts[1]))?texts[1]:text.value;
        }
        $('#sourceScope').hidden=current!==2;
        language();note();
    };
}

export function validateSource(req){
    if(!req.focus||!key(req.translated).includes(key(req.focus)))
        throw Error('번역문 안에 선택 표현이 있어야 해요.');
    if(!req.scope||!key(req.context).includes(key(req.scope))||!/[a-zA-Z\p{Script=Han}\u3040-\u30ff]/u.test(req.scope))
        throw Error('대응 원문에 포함된 외국어 범위를 확인해 주세요.');
}
