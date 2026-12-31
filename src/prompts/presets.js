import { sections, sectionsFor } from './defaults.js';
import { options } from '../ui/view.js';

export const builtIn = {name:'갈피 · 언어별 맞춤', edits:{}};
export const original = {name:'갈피 · 공통형', base:'original', edits:{}};
export const contextual = {name:'갈피 · 문맥 중심', base:'context', edits:{}};
const systemPresets = new Map([[0,builtIn],[-1,original],[-2,contextual]]);
export const textLimit = 4000;
const formats = new Map([[undefined,'galpi-prompt-v1'],['original','galpi-prompt-v2'],['context','galpi-prompt-v3']]);

export function presetAt(book, index = book?.active) {
    return systemPresets.get(Number(index)) ?? book?.items?.[index-1] ?? builtIn;
}

export function isBuiltIn(item) {
    return [...systemPresets.values()].includes(item);
}

function presetNames(book) {
    return [...Array.from(systemPresets.values(),p=>p.name), ...(book?.items ?? []).map(item => item.name)];
}

// Keep 0 and positive IDs stable for previously saved settings.
export function presetOptions(book) {
    const active=book?.active ?? 0;
    const names=presetNames();
    const users=Object.fromEntries((book?.items ?? []).map((item,i)=>[i+1,names.includes(item.name)?'내 프리셋 · '+item.name:item.name]));
    return options(Object.fromEntries(Array.from(systemPresets,([id,p])=>[id,p.name])),active)+options(users,active);
}

export function addPreset(book, source, name) {
    const names = presetNames(book);
    const base = name.trim().slice(0,40) || '내 프리셋';
    let candidate = base;
    for(let i=2; names.includes(candidate); i++) candidate = base.slice(0,34)+' '+i;
    book.active = book.items.push({name:candidate, ...baseOf(source), edits:structuredClone(source.edits)});
}

function baseOf(item) {
    return item.base ? {base:item.base} : {};
}

export function updateSection(preset, id, text) {
    if(isBuiltIn(preset)) throw Error('기본 프리셋을 복제한 뒤 편집하세요.');
    const section = sectionsFor(preset.base)[id];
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
    if(!formats.has(item.base))invalid();
    return {name:item.name.trim(), ...baseOf(item), edits};
}

export function validateBook(book) {
    const items = book.items.map(validated);
    if(!systemPresets.has(book.active)&&!(Number.isSafeInteger(book.active)&&book.active>0&&book.active<=items.length))throw Error('선택한 프리셋을 확인하세요.');
    // Previously valid user names may coincide with a renamed built-in.
    const names = items.map(p=>p.name);
    if(new Set(names).size !== names.length) throw Error('프리셋 이름이 겹쳐요. 다른 이름을 입력하세요.');
    return {active:book.active,items};
}

export function exportPreset(preset) {
    return JSON.stringify({format:formats.get(preset.base), ...validated(preset)}, null, 2);
}

export function importPreset(book, raw) {
    let data;
    try {data = JSON.parse(raw);} catch {throw Error('프리셋 JSON을 읽을 수 없어요.');}
    const legacy=data?.format==='galpi-prompt-v1' && data.base==='original';
    if(!legacy&&(!data?.format||data.format!==formats.get(data.base))) throw Error('갈피 프롬프트 프리셋 파일을 선택하세요.');
    const clean = validated(data);
    addPreset(book, clean, clean.name);
}
