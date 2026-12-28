// At startup read only the display toggle. No notebook or prompt data is loaded.
import { listen } from './src/selection.js';
import { serverFiles, settingsFile, settingsData } from './src/storage/server-files.js';

const context = () => SillyTavern.getContext();
const files=globalThis.GALPI_OFFLINE_DEMO?.files ?? serverFiles(context);
let enabled=false;
const host = document.createElement('div');
host.id = 'galpi-notebook';
document.body.append(host);
const ui = host.attachShadow({mode:'open'});
ui.innerHTML = `<style>:host{all:initial}.chip{position:fixed;z-index:2147483646;background:#1c315f;color:#fffdf3;
font:600 14px/1.4 "Malgun Gothic",sans-serif;border:0;border-radius:5px;box-shadow:0 2px 8px #1122;
cursor:pointer;padding:10px 12px}.chip svg{vertical-align:middle;width:19px;height:19px}</style>
<button class="chip" hidden title="갈피로 분석할 범위 확인" aria-label="갈피 열기"><svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg> 갈피</button>`;
let opening = false;
async function launch(selection) {
    if (opening || ui.querySelector('dialog[open]')) return;
    opening = true;
    try {
        const { openNotebook } = await import('./src/app.js');
        await startup;
        await openNotebook({ui,context,selection,sync,files});
    } catch (err) {
        console.error('Galpi',err);
        alert('갈피를 열 수 없어요. '+err.message);
    } finally {opening=false;}
}
const monitor = listen(ui,context,launch);
function sync(value) {
    enabled=value;
    monitor(enabled);
    const toggle = document.querySelector('#galpi-toggle');
    if (toggle) toggle.checked = enabled;
}
async function loadToggle(){
    try{
        const general=await files.read(settingsFile,true);
        const {galpi2,galpiNotebook}=context().extensionSettings;
        sync(general===null ? (galpi2?.enabled??galpiNotebook?.enabled)!==false : settingsData(general).enabled);
    }catch(err){
        console.warn('Galpi',err);
        globalThis.toastr?.warning('갈피 설정을 읽지 못했어요. 단어장을 열어 다시 확인하세요.');
    }
}
async function changeToggle(e){
    const toggle=e.target;
    const desired=toggle.checked;
    toggle.disabled=true;
    try {
        await startup;
        const {openPreferences}=await import('./src/preferences.js');
        const session=await openPreferences(files,context().extensionSettings);
        await session.save({...session.cfg,enabled:desired});
        sync(desired);
    }catch(err){
        toggle.checked=enabled;
        alert('갈피 선택 설정을 저장하지 못했어요. '+err.message);
    }finally{toggle.disabled=false;}
}
const startup=loadToggle();
function mount() {
    for (const id of ['extensionsMenu','extensions_settings2']) {
        const parent = document.getElementById(id);
        if (!parent || parent.querySelector('.galpi-open')) continue;
        const btn = document.createElement('div');
        btn.className='galpi-open '+(id==='extensionsMenu'?'list-group-item flex-container flexGap5 interactable':'menu_button menu_button_icon');
        btn.tabIndex=0;
        btn.role='button';
        btn.innerHTML='<i class="fa-solid fa-book-open"></i><span>갈피 단어장</span>';
        btn.onclick=()=>launch();
        btn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();btn.click();}};
        parent.append(btn);
        if(id==='extensions_settings2'){
            const label=document.createElement('label');
            label.className='checkbox_label';
            label.innerHTML='<input type="checkbox" id="galpi-toggle"> 갈피 · 채팅에서 선택 버튼 표시';
            label.onchange=changeToggle;
            parent.append(label);
        }
    }
    sync(enabled);
}
mount();
const ctx=context();
if(ctx.eventTypes?.APP_READY)ctx.eventSource?.on(ctx.eventTypes.APP_READY,mount);
