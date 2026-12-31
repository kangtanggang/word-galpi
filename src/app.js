import { openPreferences } from './preferences.js';
import { notebook } from './storage/notebook.js';
import { theme } from './ui/theme.js';
import { fontChoices } from './domain/fonts.js';
import { themeChoice } from './domain/themes.js';
import { useFont } from './ui/fonts.js';

export async function openNotebook({ui,context,selection,sync,files}) {
    const {cfg,save,migrationError}=await openPreferences(files,context().extensionSettings);
    sync(cfg.enabled);
    const $=s=>ui.querySelector(s);
    const all=s=>[...ui.querySelectorAll(s)];
    if(!$('#sheetStyle')){
        const style=document.createElement('style');
        style.id='sheetStyle';
        style.textContent=theme;
        ui.append(style);
    }
    const dialog=document.createElement('dialog');
    dialog.lang='ko';
    dialog.setAttribute('aria-label','갈피 단어장');
    ui.append(dialog);
    function applyFonts(){
        for(const [lang,id] of Object.entries(fontChoices(cfg.fonts)))
            dialog.style.setProperty('--font-'+lang,useFont(lang,id));
    }
    applyFonts();
    const demo=!!globalThis.GALPI_OFFLINE_DEMO;
    const db=notebook(files);
    const controller=new AbortController();
    async function persist(next){
        await save(next);
        sync(cfg.enabled);
        applyFonts();
    }
    // Keep the list responsive and serialize rapid changes against one disk snapshot.
    let queued,writing,saveTimer;
    function rememberLibrary(library){
        queued=structuredClone(library);
        clearTimeout(saveTimer);
        saveTimer=setTimeout(saveLibrary,200);
    }
    function saveLibrary(){
        clearTimeout(saveTimer);
        if(queued&&!writing)writing=flushLibrary();
        return writing;
    }
    async function flushLibrary(){
        try{
            while(queued){
                const library=queued;
                queued=null;
                await persist({...cfg,library});
            }
        }catch(error){
            queued=null;
            status('목록 설정을 저장하지 못했어요. '+error.message,true);
            return false;
        }finally{writing=null;}
        return true;
    }
    let busy=false, saving=false;
    let hasChanges,confirmExit;
    function warnUnload(event){
        if(!hasChanges?.())return;
        event.preventDefault();
        event.returnValue=true;
    }
    function watchChanges(check,onExit){
        if(hasChanges)window.removeEventListener('beforeunload',warnUnload);
        hasChanges=check;
        confirmExit=onExit;
        if(check)window.addEventListener('beforeunload',warnUnload);
    }
    function leaveSettings(next){
        if(!hasChanges?.())return false;
        if(!busy)confirmExit(next);
        return true;
    }
    function status(msg,bad=false){
        const el=dialog.querySelector('.status');
        if(!el)return;
        el.textContent=msg;
        el.classList.toggle('error',bad);
        if(bad)el.scrollIntoView({block:'nearest'});
    }
    function guard(fn,write=false){
        return async ev=>{
            if(busy||!dialog.open)return;
            busy=true;saving=write;
            const btn=ev?.currentTarget;
            const form=$('main');
            const navigation=all('#settings,#library');
            navigation.forEach(button=>button.disabled=true);
            if(btn)btn.disabled=true;
            form.inert=true;
            dialog.setAttribute('aria-busy','true');
            try {
                if((queued||writing)&&!(await saveLibrary()))return;
                await fn(ev);
            }
            catch(e){if(dialog.open)status(e.message||'작업 중 문제가 생겼어요.',true);}
            finally {
                busy=saving=false;
                navigation.forEach(button=>button.disabled=false);
                if(btn)btn.disabled=false;
                form.inert=false;
                dialog.removeAttribute('aria-busy');
            }
        };
    }
    let screen;
    function show(html,highlight='',afterSettings){
        if(controller.signal.aborted)return;
        screen?.abort();
        screen=new AbortController();
        watchChanges();
        // Also restores the saved theme after leaving the settings without saving.
        dialog.dataset.theme=themeChoice(cfg.theme);
        const date=new Date();
        const today=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' / ');
        dialog.innerHTML=`<header><div class="row"><strong>갈피</strong><time>${today}</time></div>
        <div class="row"><button id="library" class="plain ${highlight==='library'?'on':''}">단어장</button><button class="plain ${highlight==='settings'?'on':''}" id="settings">설정</button>
        <button id="close" class="plain" aria-label="닫기">×</button></div></header>
        <main>${html}</main><div class="status" role="status"></div>`;
        $('#close').onclick=closeDialog;
        $('#library').onclick=ev=>{
            if(!leaveSettings(library))return guard(library)(ev);
        };
        if(highlight!=='settings')$('#settings').onclick=guard(()=>settings(afterSettings));
        dialog.scrollTop=0;
        return screen.signal;
    }
    async function library(){
        const mod=await import('./library/list.js');
        if(dialog.open)await mod.showLibrary(a);
    }
    async function settings(afterSave){
        const mod=await import('./settings.js');
        if(dialog.open)mod.showSettings(a,afterSave);
    }
    async function openSelection(){
        const mod=await import('./analysis/lookup.js');
        if(dialog.open)await mod.lookup(a);
    }
    async function closeDialog(){
        if(saving||leaveSettings(()=>dialog.close()))return;
        if((queued||writing)&&!(await saveLibrary()))return;
        if(!saving&&dialog.open)dialog.close();
    }
    const a={$,all,show,status,guard,db,dialog,context,cfg,persist,rememberLibrary,demo,library,settings,selection,lookup:openSelection,watchChanges,signal:controller.signal};
    dialog.oncancel=e=>{e.preventDefault();closeDialog();};
    dialog.onclose=()=>{watchChanges();screen?.abort();controller.abort();dialog.replaceChildren();dialog.remove();};
    dialog.onkeydown=e=>{
        e.stopPropagation();
        // Browsers can make repeated native dialog cancellations non-cancelable.
        if(e.key!=='Escape'||!hasChanges||e.isComposing)return;
        e.preventDefault();
        if(e.repeat)return;
        const prompt=dialog.querySelector('#leaveSettings');
        if(prompt?.open)prompt.close();
        else closeDialog();
    };
    dialog.showModal();
    show('<p class="box">단어장을 열고 있어요…</p>');
    if(migrationError){
        await guard(settings)();
        status(migrationError+' 이 창에서 설정 저장을 다시 눌러 주세요.',true);
    }else guard(selection?openSelection:library)();
}
