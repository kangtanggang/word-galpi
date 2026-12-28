import { sections } from './defaults.js';

export const builtIn = {name:'갈피 기본', edits:{}};
export const textLimit = 4000;
const format = 'galpi-prompt-v1';

export function presetAt(book, index = book?.active) {
    return book?.items?.[index-1] ?? builtIn;
}

export function presetNames(book) {
    return [builtIn.name, ...(book?.items ?? []).map(item => item.name)];
}

export function addPreset(book, source, name) {
    const names = presetNames(book);
    const base = name.trim().slice(0,40) || '내 프리셋';
    let candidate = base;
    for(let i=2; names.includes(candidate); i++) candidate = base.slice(0,34)+' '+i;
    book.active = book.items.push({name:candidate, edits:structuredClone(source.edits)});
}

export function updateSection(preset, id, text) {
    if(preset === builtIn) throw Error('기본 프리셋을 복제한 뒤 편집하세요.');
    const section = sections[id];
    if(text === section.text) delete preset.edits[id];
    else preset.edits[id] = {text, revision:section.revision};
}

function validated(item) {
    const invalid = () => {throw Error('프리셋 이름과 수정한 항목의 형식을 확인하세요.');};
    if(typeof item?.name !== 'string' || !item.name.trim() || item.name.length>40
        || !item.edits || typeof item.edits !== 'object' || Array.isArray(item.edits)) invalid();
    const edits = {};
    for(const [id, value] of Object.entries(item.edits)){
        if(!Object.hasOwn(sections,id) || typeof value?.text !== 'string'
            || value.text.length>textLimit || !Number.isSafeInteger(value.revision) || value.revision<1) invalid();
        edits[id] = {text:value.text, revision:value.revision};
    }
    return {name:item.name.trim(), edits};
}

export function validateBook(book) {
    const items = book.items.map(validated);
    const names = presetNames({items});
    if(new Set(names).size !== names.length) throw Error('프리셋 이름이 겹쳐요. 다른 이름을 입력하세요.');
    return {active:book.active,items};
}

export function exportPreset(preset) {
    return JSON.stringify({format, ...validated(preset)}, null, 2);
}

export function importPreset(book, raw) {
    let data;
    try {data = JSON.parse(raw);} catch {throw Error('프리셋 JSON을 읽을 수 없어요.');}
    if(data?.format !== format) throw Error('갈피 프롬프트 프리셋 파일을 선택하세요.');
    const clean = validated(data);
    addPreset(book, clean, clean.name);
}
