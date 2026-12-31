import { detailValue } from '../domain/words.js';
import { detailFields, detailKeys } from '../domain/language.js';

export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const options=(obj,current)=>Object.entries(obj).map(([id,name])=>`<option value="${esc(id)}" ${String(current)===id?'selected':''}>${esc(name)}</option>`).join('');
export const choices=(items,current)=>options(Object.fromEntries(items.map(x=>[x,x])),current);
export const check=(id,title,on=false,attrs='')=>`<label class="row check"><input type="checkbox" id="${id}" ${on?'checked':''} ${attrs}>${esc(title)}</label>`;
export const input=(id,label,value='',area=false)=>`<label>${esc(label)}${area?`<textarea rows="2" id="${id}">${esc(value)}</textarea>`:`<input id="${id}" value="${esc(value)}">`}</label>`;
export const tags=items=>items.map(t=>`<span class="tag">${esc(t)}</span>`).join('');
export function marked(sentence,form){
    let out='',pos=0;
    for(const part of form.split(/\s*(?:…|\.{3})\s*/u).filter(Boolean)){
        const i=sentence.toLowerCase().indexOf(part.toLowerCase(),pos);
        if(i<0)return esc(sentence);
        out+=esc(sentence.slice(pos,i))+'<mark>'+esc(sentence.slice(i,i+part.length))+'</mark>';
        pos=i+part.length;
    }
    return out+esc(sentence.slice(pos));
}
export function extras(lang,data,{action=()=>'',keys=detailKeys(lang),renderValue=esc,fields=detailFields(lang),renderTitle=id=>esc(fields[id])}={}){
    return keys.map(id=>{
        const value=detailValue(lang,data,id);
        if(id==='variants'&&value)return `<div class="fact"><b>다른 표기</b> <span lang="zh">${esc(value)}</span></div>`;
        return value?`<div class="fact"><div class="bar"><b>${renderTitle(id)}</b>${action(id)}</div>${renderValue(value,id)}</div>`:'';
    }).join('');
}
export function exampleHTML(lang,ex,action=()=>'',renderTitle){
    const heading=id=>renderTitle?renderTitle(id)+' · ':(id==='literal'?'구문별 해석 · ':'');
    return `<div class="excerpt"><div class="example" lang="${esc(lang)}">${marked(ex.sentence,ex.form)}</div>${ex.translation?`<p>${action('translation')}${heading('translation')}${esc(ex.translation)}</p>`:''}${ex.literal?`<p class="hint">${action('literal')}${heading('literal')}${esc(ex.literal)}</p>`:''}${ex.source?`<small>${esc(ex.source)}</small>`:''}</div>`;
}
export function tagPicker(a,selected=new Set()){
    const area=a.$('#userTags');
    if(!area)return;
    function render(){
        const names=[...new Set([...(a.cfg.custom||[]).map(t=>t.name),...selected])];
        area.innerHTML=names.map((name,i)=>`<button type="button" class="tag ${selected.has(name)?'picked':''}" aria-pressed="${selected.has(name)}" data-pick="${i}">${esc(name)}</button>`).join('');
        area.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{
            if(!selected.delete(names[i]))selected.add(names[i]);
            render();
        });
    }
    render();
    return selected;
}
