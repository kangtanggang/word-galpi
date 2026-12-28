import test from 'node:test';
import assert from 'node:assert/strict';
import { prefs, detect } from '../src/domain/language.js';
import { wordKey } from '../src/domain/text.js';
import { appendRow, makeWord, validateWord } from '../src/domain/words.js';
import { addCards, blank, grade } from '../src/domain/cards.js';
import { notebook } from '../src/storage/notebook.js';
import { parseResults, buildPrompt } from '../src/analysis/model.js';
import { restore, tsv } from '../src/transfer/formats.js';
import { sections } from '../src/prompts/defaults.js';
import { builtIn, original, addPreset, presetAt, updateSection, importPreset, exportPreset, validateBook } from '../src/prompts/presets.js';
const row={lang:'en',source:'Kim',term:'give up',form:'gave up',pos:'구동사',meaning:'포기하다',level:'A2',exam:['TOEIC','다른 시험'],sentence:'I gave up today.',translation:'오늘 포기했다.',nuance:'그만두다',synonyms:'quit'};
const req={lang:'en',focus:'up',profile:'demo',context:row.sentence,scope:row.sentence,mode:1,limit:2,source:'Kim'};
function word(i=0){
    const w=makeWord({...row,term:'word '+i});
    appendRow(w,row,'new',prefs(),['translation','nuance']);
    return w;
}
function mock(){
    const data=new Map(),writes=[],reads=[];
    return {read:async name=>{reads.push(name);return structuredClone(data.get(name)??null);},
        write:async (name,v)=>{data.set(name,structuredClone(v));writes.push(name);},retire:async name=>data.delete(name),data,writes,reads};
}
test('language detection',()=>{
    assert.equal(detect('今日はいい天気'),'ja');assert.equal(detect('天氣很好'),'zh');assert.equal(detect('go home'),'en');
});
test('prompt sections follow the selected language and requested fields, independently of the profile',()=>{
    const preset={edits:{}};
    for(const id of ['role','translation','nuance','details','tags','en','ja','zh'])updateSection(preset,id,'custom-'+id);
    const opts={...prefs().langs.en,edits:preset.edits,prompt:'prior user instruction',analyze:['nuance']};
    const messages=buildPrompt(req,opts);
    assert.deepEqual(buildPrompt({...req,profile:'another'},opts),messages);
    const text=messages[0].content;
    for(const id of ['role','nuance','en'])assert.ok(text.includes('custom-'+id));
    assert.doesNotMatch(text,/custom-(ja|zh|translation|details|tags)/);
    assert.match(text,/prior user instruction/);
    assert.match(text,/focus.*primary=true/);
    const shape=JSON.parse(text.split('출력 구조 ').at(-1)).items[0];
    assert.deepEqual(Object.keys(shape),['primary','term','form','pos','meaning','sentence','nuance']);
    assert.equal(JSON.parse(messages[1].content).focus,'up');
    for(const lang of ['ja','zh']){
        const system=buildPrompt({...req,lang},{...opts,analyze:['translation','usage','pairs']})[0].content;
        for(const id of [lang,'translation','tags','details'])assert.ok(system.includes('custom-'+id));
        assert.doesNotMatch(system,/custom-(en|nuance)/);
    }
});
test('original and current prompts keep their field rules, request order and saved IDs',()=>{
    const opts={...prefs().langs.en,analyze:['nuance','literal'],prompt:'별도 지시'};
    const old=buildPrompt(req,{...opts,...original});
    const current=buildPrompt(req,{...opts,...builtIn});
    assert.deepEqual(old[1],current[1]);
    assert.match(old[0].content,/form은 focus가 포함된/);
    assert.match(old[0].content,/nuance = 한국어 뜻이 비슷한/);
    assert.match(old[0].content,/literal = 예문 직역\n학습자 요청 별도 지시\n출력 구조/);
    assert.doesNotMatch(old[0].content,/구동사와 전치사 결합/);
    assert.match(current[0].content,/구동사와 전치사 결합/);
    assert.match(current[0].content,/학습자 요청 별도 지시\n다음 필수 규칙/);
    const saved={active:1,items:[{name:'이미 저장한 프리셋',edits:{}}]};
    assert.equal(presetAt(saved),saved.items[0]);
    assert.equal(presetAt(saved,'0'),builtIn);
    assert.equal(presetAt(saved,'-1'),original);
    assert.equal(presetAt(),builtIn);
    assert.throws(()=>updateSection(original,'role','change'));
    addPreset(saved,original,'기존 복사본');
    updateSection(presetAt(saved),'en','영어에만 적용');
    const book={active:0,items:[]};
    importPreset(book,exportPreset(presetAt(saved)));
    const copy=presetAt(validateBook(book));
    assert.match(buildPrompt(req,{...opts,...copy})[0].content,/영어에만 적용/);
    updateSection(copy,'en','');
    assert.deepEqual(copy.edits,{});
    assert.deepEqual(buildPrompt(req,{...opts,...copy}),old);
});
test('preset copies, defaults, duplicate imports and isolated export',()=>{
    const book={active:0,items:[]};
    assert.equal(presetAt(book),builtIn);
    addPreset(book,builtIn,'개인');
    const item=presetAt(book);
    updateSection(item,'translation','원문을 살려 줘.');
    const raw=exportPreset({...item,profile:'secret',context:'private'});
    assert.doesNotMatch(raw,/secret|private/);
    importPreset(book,raw);
    assert.equal(presetAt(book).name,'개인 2');
    updateSection(presetAt(book),'translation',sections.translation.text);
    assert.deepEqual(presetAt(book).edits,{});
    assert.equal(item.edits.translation.text,'원문을 살려 줘.');
    assert.deepEqual(validateBook(book),book);
    assert.throws(()=>updateSection(builtIn,'role','change'));
    for(const bad of ['{}','bad',raw.replace('translation','__proto__'),raw.replace('translation','output'),raw.replace('원문을 살려 줘.','x'.repeat(4001))]){
        assert.throws(()=>importPreset(book,bad));
    }
    assert.equal(book.items.length,2);
});
test('only enabled fields, main expression ignores level, exams from selected set only',()=>{
    const opts=prefs().langs.en;
    opts.analyze.push('exam');opts.level='B1';
    const items=[row,{...row,term:'today',form:'today',level:'A1'}];
    const r=parseResults(JSON.stringify({items}),req,opts);
    assert.equal(r.length,1);assert.deepEqual(r[0].exam,['TOEIC']);assert.ok(!r[0].synonyms);
    assert.equal(r[0].term,'give up');
    assert.ok(!JSON.stringify(buildPrompt(req,opts)).includes('synonyms'));
    assert.throws(()=>parseResults('{"items":[]}',req,opts));
    assert.throws(()=>parseResults('bad',req,opts));
    assert.throws(()=>parseResults(JSON.stringify({items:[{...row,sentence:'I gave up never.'}]}),req,opts));
});
test('new meanings are explicit and examples are deduplicated',()=>{
    const w=word();const existing=w.senses[0];
    appendRow(w,{...row,meaning:'그만두다'},existing.id,prefs(),[]);
    assert.equal(w.senses.length,1);assert.equal(w.senses[0].examples.length,1);assert.equal(w.senses[0].meaning,'포기하다');
    appendRow(w,{...row,meaning:'그만두다'},'new',prefs(),[]);
    assert.equal(w.senses.length,2);assert.ok(!w.senses[1].nuance);
});
test('independent cards and noncontiguous blanks',()=>{
    const w=word(),s=w.senses[0];
    assert.equal(addCards(s,['front','back','gap']),2);
    assert.equal(addCards(s,['front','back','gap']),0);
    assert.equal(blank({sentence:'I took her for granted.',form:'took…for granted'}),'I _____ her _____.');
    assert.equal(grade(s.cards[0],0,0).due,600000);
    assert.equal(grade(s.cards[0],2,0).due,86400000);
    assert.equal(s.cards[1].due,0);
});
test('backup compatibility, TSV and duplicate import',()=>{
    const w=word(),data={format:'galpi-v2',words:[w]};
    assert.equal(restore(data,[w]).fresh.length,0);
    assert.equal(restore({format:'galpi-v1',cards:[row]},[]).fresh.length,1);
    assert.match(tsv([w]),/#tags column:10/);
    assert.match(tsv([w],['Word','Meaning'],true),/word 0\t포기하다/);
    assert.throws(()=>validateWord({id:'hi'}));
});
test('stale writes and failed upload do not update the live directory',async()=>{
    const io=mock(),db=notebook(io);
    const w=word();await db.commit([w]);
    const stale=notebook(io);await stale.load();
    await db.commit([{...w,star:true}]);
    await assert.rejects(()=>stale.commit([w]),/다른 창/);
    const broken=notebook({...io,write:async()=>{throw Error('disk full');}});
    await assert.rejects(()=>broken.commit([w]),/disk full/);
    const fresh=await notebook(io).load();assert.equal(fresh.get(wordKey(w)).star,true);
});
test('5000 words: paged load, partial lookup and update',async()=>{
    const io=mock(),db=notebook(io);
    const words=Array.from({length:5000},(_,i)=>word(i));
    assert.equal(io.reads.length,0);await db.commit(words);
    io.reads.length=0;io.writes.length=0;
    const partial=notebook(io);
    const data=await partial.load([wordKey(words[50])]);
    assert.equal(io.reads.length,2);assert.equal(data.size,128);
    await partial.commit([{...words[50],star:true}]);assert.equal(io.writes.length,2);
    const all=await notebook(io).load();assert.equal(all.size,5000);
    console.log('5000 records, lookup 1 directory + 1 page, changed 1 page + directory');
});
