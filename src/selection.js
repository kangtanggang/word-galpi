// Keep the live Range only until the chip is dismissed. Never rewrite chat HTML.
export function capture(range, context) {
    const node = range.commonAncestorContainer;
    const el = node.nodeType === 1 ? node : node.parentElement;
    const msg = el?.closest('#chat .mes_text');
    if (!msg || el.closest('a,button,input,textarea,select,[contenteditable=true],pre,code,summary,[role=button]')) return;
    const term = range.toString().trim();
    if (!term || term.length>1000 || !/[\p{L}\p{N}]/u.test(term)) return;
    const p = el.closest('p,li,blockquote,h1,h2,h3,h4,h5,h6');
    const block = p && msg.contains(p) ? p : msg;
    const before = document.createRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer,range.startOffset);
    // innerText excludes folded/hidden translations. Keep line breaks in multi-line messages.
    const text = block.innerText || term;
    const rough = before.toString().length;
    let start = text.indexOf(term, Math.max(0,rough-1));
    if(start<0) start=text.indexOf(term);
    let paragraph=text, offset=start;
    if(start<0) { paragraph=term;offset=0; }
    else {
        const left=text.lastIndexOf('\n',start-1)+1;
        const right=text.indexOf('\n',start+term.length);
        paragraph=text.slice(left,right<0?undefined:right);
        offset=start-left;
    }
    let sentence=paragraph;
    if(typeof Intl.Segmenter==='function'){
        const parts=new Intl.Segmenter('en',{granularity:'sentence'}).segment(paragraph);
        const last=parts.containing(offset+term.length-1);
        if(last) sentence=paragraph.slice(parts.containing(offset)?.index??0,last.index+last.segment.length);
    }
    const id=msg.closest('.mes')?.getAttribute('mesid');
    const record=context().chat?.[id];
    return {term,sentence:sentence.trim(),paragraph:paragraph.trim(),message:msg.innerText.trim()||paragraph,
        source:String(record?.name||'').slice(0,150),original:record?.mes,display:record?.extra?.display_text,
        block:el.closest('p,li,blockquote,[data-original],[lang],div')};
}

export function listen(ui,context,launch) {
    const chip=ui.querySelector('.chip');
    let range,timer,active=false;
    function hide(){
        clearTimeout(timer);
        timer=0;
        range=null;
        chip.hidden=true;
        document.removeEventListener('scroll',hide,true);
        window.removeEventListener('resize',hide);
        document.removeEventListener('pointerdown',outside,true);
        document.removeEventListener('keydown',escape);
    }
    function outside(e){if(!e.composedPath().includes(chip)) hide();}
    function escape(e){if(e.key==='Escape')hide();}
    function changed(){
        if(range || timer) hide();
        const sel=window.getSelection();
        if(!sel?.rangeCount || sel.isCollapsed) return;
        const focus=sel.focusNode;
        if(!(focus.nodeType===1?focus:focus.parentElement)?.closest('#chat .mes_text'))return;
        timer=setTimeout(()=>{
            timer=0;
            if(!sel.rangeCount || sel.isCollapsed || ui.querySelector('dialog[open]')) return;
            const r=sel.getRangeAt(0);
            const node=r.commonAncestorContainer;
            const el=node.nodeType===1?node:node.parentElement;
            if(!el?.closest('#chat .mes_text')||el.closest('a,button,textarea,input,pre,code,[contenteditable=true]'))return;
            const t=r.toString().trim();
            if(!t||t.length>1000||!/[\p{L}\p{N}]/u.test(t))return;
            range=r.cloneRange();
            const rect=r.getBoundingClientRect();
            chip.hidden=false;
            chip.style.left=Math.max(5,Math.min(innerWidth-chip.offsetWidth-5,rect.right-chip.offsetWidth/2))+'px';
            chip.style.top=Math.max(5,rect.bottom+chip.offsetHeight+14<innerHeight?rect.bottom+10:rect.top-chip.offsetHeight-10)+'px';
            document.addEventListener('scroll',hide,true);
            window.addEventListener('resize',hide);
            document.addEventListener('pointerdown',outside,true);
            document.addEventListener('keydown',escape);
        },175);
    }
    chip.onpointerdown=chip.onmousedown=e=>e.preventDefault();
    chip.onclick=()=>{
        const item=range && capture(range,context);
        hide();
        window.getSelection()?.removeAllRanges();
        if(item)launch(item);
    };
    return on=>{
        if(active===on)return;
        active=on;
        hide();
        if(on)document.addEventListener('selectionchange',changed);
        else document.removeEventListener('selectionchange',changed);
    };
}
