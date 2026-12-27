// Only the launcher and native text selection are active while reading.
import { listen } from './src/selection.js';

const context = () => SillyTavern.getContext();
const enabled = () => {
    const {galpi2,galpiNotebook}=context().extensionSettings;
    return (galpi2?.enabled??galpiNotebook?.enabled)!==false;
};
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
        await openNotebook({ui,context,selection,sync});
    } catch (err) {
        console.error('Galpi',err);
        alert('갈피를 열 수 없어요. 확장 파일을 확인하고 새로고침하세요.');
    } finally {opening=false;}
}
const monitor = listen(ui,context,launch);
function sync() {
    monitor(enabled());
    const toggle = document.querySelector('#galpi-toggle');
    if (toggle) toggle.checked = enabled();
}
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
            label.onchange=e=>{
                (context().extensionSettings.galpi2??={}).enabled=e.target.checked;
                context().saveSettingsDebounced();
                sync();
            };
            parent.append(label);
        }
    }
    sync();
}
mount();
const ctx=context();
if(ctx.eventTypes?.APP_READY)ctx.eventSource?.on(ctx.eventTypes.APP_READY,mount);
