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
    const menu=document.getElementById('extensionsMenu');
    if(menu&&!menu.querySelector('.galpi-open')){
        const btn=document.createElement('div');
        btn.className='galpi-open list-group-item flex-container flexGap5 interactable';
        btn.tabIndex=0;
        btn.role='button';
        btn.innerHTML='<i class="fa-solid fa-book-open"></i><span>갈피 단어장</span>';
        btn.onclick=()=>launch();
        btn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();btn.click();}};
        menu.append(btn);
    }

    // SillyTavern handles the drawer toggle and applies the active host theme.
    const column=document.getElementById('extensions_settings')??document.getElementById('extensions_settings2');
    if(column){
        let panel=document.getElementById('galpi-settings');
        if(!panel){
            panel=document.createElement('div');
            panel.id='galpi-settings';
            panel.className='extension_settings';
            panel.innerHTML=`<div class="inline-drawer">
                <div class="inline-drawer-toggle inline-drawer-header">
                    <b>갈피 단어장</b>
                    <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                </div>
                <div class="inline-drawer-content">
                    <button type="button" class="galpi-open menu_button menu_button_icon">
                        <i class="fa-solid fa-book-open" aria-hidden="true"></i><span>단어장 열기</span>
                    </button>
                    <label class="checkbox_label">
                        <input type="checkbox" id="galpi-toggle"><span>채팅에서 선택 버튼 표시</span>
                    </label>
                </div>
            </div>`;
            panel.querySelector('.galpi-open').onclick=()=>launch();
            panel.querySelector('#galpi-toggle').onchange=changeToggle;
        }
        if(panel.parentElement!==column)column.append(panel);
    }
    sync(enabled);
}
mount();
const ctx=context();
if(ctx.eventTypes?.APP_READY)ctx.eventSource?.on(ctx.eventTypes.APP_READY,mount);
