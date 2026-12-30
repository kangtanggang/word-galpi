import { splitTags, unique } from '../domain/text.js';
import { esc } from '../ui/view.js';

// The values belong to the editor draft. Only the word's Save button persists them.
export function tagEditor(el,label,values,suggestions){
    el.className='tagEditor';
    el.setAttribute('role','group');
    el.setAttribute('aria-label',label);
    el.innerHTML=`<b class="label">${esc(label)}</b>
        <div class="tagLine"></div>
        <div id="${el.id}-menu" class="tagMenu" hidden>
            <div class="tagChoices"></div>
            <form class="row"><input aria-label="새 태그 이름" placeholder="새 태그 이름" autocomplete="off">
            <button class="plain" type="submit">＋ 만들기</button></form>
        </div>`;
    const line=el.querySelector('.tagLine'),menu=el.querySelector('.tagMenu');
    const choices=el.querySelector('.tagChoices'),field=el.querySelector('input');
    const known=new Set(values);
    function add(names){
        for(const name of names)if(!values.includes(name))values.push(name);
        render(false);
    }
    function render(open,focus=true){
        menu.hidden=!open;
        line.innerHTML=values.map(t=>`<button type="button" class="tagRemove" aria-label="${esc(t)} 태그 떼기"><span>${esc(t)}</span><span aria-hidden="true">×</span></button>`).join('')
            +`<button type="button" class="tagAdd" aria-controls="${menu.id}" aria-expanded="${open}">${open?'닫기':'＋ 태그'}</button>`;
        line.querySelectorAll('.tagRemove').forEach((button,i)=>button.onclick=()=>{
            known.add(values[i]);
            values.splice(i,1);
            render(open);
        });
        const toggle=line.querySelector('.tagAdd');
        toggle.onclick=()=>render(!open);
        if(focus)toggle.focus({preventScroll:true});
        if(!open)return;
        const names=unique([...suggestions(),...known]).filter(t=>!values.includes(t));
        choices.innerHTML=names.map(t=>`<button type="button">${esc(t)}</button>`).join('');
        choices.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>add([names[i]]));
    }
    el.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        const names=splitTags(field.value);
        if(!names.length)return;
        field.value='';
        add(names);
    };
    render(false,false);
}
