import { esc } from '../ui/view.js';

// SillyTavern's regular toast container is behind a modal in the shadow root.
// Promote only this toast, without changing the shared container or its settings.
function notify(message){
    try{
        const toast=globalThis.toastr?.error(message,'갈피')?.[0];
        if(!toast?.showPopover)return;
        toast.popover='manual';
        Object.assign(toast.style,{position:'fixed',inset:'max(12px, env(safe-area-inset-top)) auto auto 50%',transform:'translateX(-50%)',maxWidth:'94vw',pointerEvents:'none'});
        toast.showPopover();
    }catch{/* The in-dialog message is available even without host notifications. */}
}

export function showFailure(a,error){
    const {message,help,attempts,details:d}=error;
    const info=[
        ['모델',d.model],['추론 설정',d.thinking?'켜짐':'꺼짐'],['요청한 최대 출력',d.tokens],
        ['출력 토큰',d.output],['추론 토큰',d.reasoning],['종료 사유',d.finish],
        ['HTTP 상태',d.status],['요청 횟수',attempts]
    ].filter(([,v])=>v!==undefined&&v!=='');
    const entries=info.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
    a.status(message,true);
    const area=a.$('.status');
    area.insertAdjacentHTML('beforeend',`<div class="hint">${esc(help)}</div>
        <details class="errorInfo"><summary>상세 정보</summary><dl>${entries}</dl></details>`);
    area.scrollIntoView({block:'nearest'});
    area.querySelector('.errorInfo').ontoggle=e=>{
        if(e.target.open)area.scrollIntoView({block:'nearest'});
    };
    a.$('#analyze').textContent='다시 분석';
    notify(message);
}

export function retryStatus(a,controller,attempt,seconds,reason){
    const label='재시도 '+attempt+'/'+a.cfg.retries;
    a.status(seconds?reason+' '+seconds+'초 후 '+label:label+' 진행 중…');
    const button=document.createElement('button');
    button.className='plain';
    button.textContent='재시도 중지';
    button.onclick=()=>controller.abort();
    a.$('.status').append(button);
}
