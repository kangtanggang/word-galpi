import { languages } from '../domain/language.js';
import { options } from '../ui/view.js';
import { promptPreview } from '../analysis/model.js';
import { sections } from './defaults.js';
import { builtIn, presetAt, presetNames, addPreset, updateSection, validateBook, exportPreset, importPreset, textLimit } from './presets.js';

const samples = {
    en:['up','She never gave up.'],
    ja:['気','そんなこと、気にしないで。'],
    zh:['忍','他忍不住笑了出来。']
};

// Work on a private draft until the settings screen commits both tabs together.
export function promptEditor(a, langs, initialLanguage) {
    const {$,all,guard,status,cfg}=a;
    const book=structuredClone(cfg.prompts ?? {active:0,items:[]});
    let tab='common';
    const panel=$('#promptPanel');
    panel.innerHTML=`
        <label>기본으로 쓸 프리셋<select id="preset"></select></label>
        <div class="bar">
          <button id="copyPreset" class="plain"></button>
          <button id="newPreset" class="plain">새로 만들기</button>
          <button id="removePreset" class="plain danger">삭제</button>
        </div>
        <label id="presetLabel">프리셋 이름<input id="presetName" maxlength="40"></label>
        <p class="hint" id="presetHint"></p>
        <nav aria-label="프롬프트 범위">${Object.entries({common:'공통',...languages}).map(([id,label])=>
            `<button data-tab="${id}">${label}</button>`).join('')}</nav>
        <div id="sections"></div>
        <div class="bar">
          <button class="plain" id="resetPreset">전체 기본값 복원</button>
          <button class="plain" id="importPreset">가져오기</button>
          <button class="plain" id="exportPreset">내보내기</button>
          <input hidden type="file" id="presetFile" accept=".json,application/json">
        </div>
        <details id="samplePreview"><summary>예문으로 프롬프트 미리보기</summary>
          <label>예문 언어<select id="sampleLang">${options(languages,initialLanguage)}</select></label>
          <pre class="promptPreview" id="sampleText"></pre>
        </details>
        <p class="hint">설정 저장을 눌러야 변경 사항이 적용돼요. 한국어 설명, 선택 표현 포함과 출력 형식은 항상 유지돼요.</p>`;

    function preview(){
        if(!$('#samplePreview').open)return;
        const lang=$('#sampleLang').value;
        const [focus,context]=samples[lang];
        const mode=+$('#mode').value;
        const req={lang,focus,context,scope:mode?context:focus,mode,limit:+$('#limit').value};
        const opts={...langs[lang],edits:presetAt(book).edits};
        $('#sampleText').textContent=promptPreview(req,opts);
    }
    $('#samplePreview').ontoggle=preview;
    $('#sampleLang').onchange=preview;

    function renderSections(){
        const preset=presetAt(book);
        const locked=preset===builtIn;
        const ids=Object.keys(sections).filter(id=>tab==='common'?!Object.hasOwn(languages,id):tab===id);
        for(const button of all('#promptPanel [data-tab]')){
            const active=button.dataset.tab===tab;
            button.classList.toggle('active',active);
            button.setAttribute('aria-pressed',String(active));
        }
        $('#sections').innerHTML=ids.map((id,i)=>`<details class="promptBlock" ${i===0?'open':''}>
            <summary>${sections[id].title} <small id="changed-${id}"></small></summary>
            <textarea rows="5" aria-label="${sections[id].title}" id="edit-${id}" maxlength="${textLimit}" ${locked?'readonly':''}></textarea>
            <div class="bar promptFooter"><small id="length-${id}"></small>
            <button class="plain" id="reset-${id}">기본값 복원</button></div>
        </details>`).join('');
        for(const id of ids){
            const area=$('#edit-'+id), reset=$('#reset-'+id);
            const section=sections[id];
            area.value=preset.edits[id]?.text ?? section.text;
            function refresh(){
                const edit=preset.edits[id];
                $('#changed-'+id).textContent=!edit?'':edit.revision===section.revision?'· 수정됨':'· 기본값 변경됨';
                $('#length-'+id).textContent=area.value.length+' / '+textLimit+'자';
                reset.hidden=!edit;
            }
            refresh();
            if(locked)continue;
            area.oninput=()=>{
                updateSection(preset,id,area.value);
                refresh();
                preview();
            };
            reset.onclick=()=>{
                area.value=section.text;
                area.oninput();
            };
        }
        preview();
    }

    function render(){
        const preset=presetAt(book);
        const locked=preset===builtIn;
        $('#preset').innerHTML=options(presetNames(book),book.active);
        $('#presetName').value=preset.name;
        for(const id of ['presetLabel','removePreset','resetPreset','exportPreset','newPreset'])$('#'+id).hidden=locked;
        $('#copyPreset').textContent=locked?'복제해서 편집':'복제';
        $('#importPreset').textContent=locked?'프리셋 가져오기':'가져오기';
        $('#presetHint').textContent=locked?'갈피 기본은 읽기 전용이에요. 복제하면 원하는 부분만 수정할 수 있어요.':
            '공통 지침과 해당 언어 지침을 함께 써요. 내보내기에는 이름과 수정한 항목만 담겨요.';
        renderSections();
    }
    for(const button of all('#promptPanel [data-tab]'))button.onclick=()=>{
        tab=button.dataset.tab;
        if(tab!=='common')$('#sampleLang').value=tab;
        renderSections();
    };
    $('#preset').onchange=e=>{book.active=+e.target.value;render();};
    $('#presetName').oninput=e=>{
        const preset=presetAt(book);
        if(preset===builtIn)return;
        preset.name=e.target.value;
        $('#preset').selectedOptions[0].textContent=preset.name || '이름을 입력하세요';
    };
    function create(source,name){
        addPreset(book,source,name);
        render();
        $('#presetName').focus();
        $('#presetName').select();
    }
    $('#newPreset').onclick=()=>create(builtIn,'내 프리셋');
    $('#copyPreset').onclick=()=>create(presetAt(book),presetAt(book).name+' 복사본');
    $('#removePreset').onclick=()=>{
        if(!book.active || !confirm('선택한 프리셋을 삭제할까요?'))return;
        book.items.splice(book.active-1,1);
        book.active=0;
        render();
    };
    $('#resetPreset').onclick=()=>{
        if(!book.active || !confirm('이 프리셋의 공통 및 세 언어 지침을 모두 기본값으로 복원할까요?'))return;
        presetAt(book).edits={};
        renderSections();
    };
    $('#exportPreset').onclick=guard(()=>{
        const json=exportPreset(presetAt(book));
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
        link.download='word-galpi-prompt.json';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    });
    $('#importPreset').onclick=()=>$('#presetFile').click();
    $('#presetFile').onchange=guard(async e=>{
        const file=e.target.files[0];
        e.target.value='';
        if(!file)return;
        if(file.size>512*1024)throw Error('512KB 이하의 프리셋 파일을 선택하세요.');
        const raw=await file.text();
        if(!panel.isConnected)return;
        importPreset(book,raw);
        render();
        status('새 프리셋으로 가져왔어요. 내용을 확인한 뒤 설정을 저장하세요.');
    });
    render();
    return {preview,value:()=>validateBook(book)};
}
