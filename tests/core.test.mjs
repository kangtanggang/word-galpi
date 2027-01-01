import { failure, requestFailure, withRetries } from '../src/analysis/failures.js';
import { trimExcerpt, sentenceAt, sentenceParts } from '../src/domain/quotation.js';
import { otherSpelling, savedSpellings } from '../src/domain/chinese.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { senseFilter, sortWords, tagCatalog, updateTagViews } from '../src/domain/filters.js';
import { libraryView, prefs, detect, fieldsFor } from '../src/domain/language.js';
import { wordKey } from '../src/domain/text.js';
import { searchIndex, exampleGroups } from '../src/domain/search.js';
import { highlight } from '../src/library/search-view.js';
import { autoTags, previousTags, prepareTags, commonTagDraft, commonTagCounts, renameCommonTag, tagsOf, wordView } from '../src/domain/tags.js';
import { appendRow, makeWord, validateWord, detailValue, editDetail } from '../src/domain/words.js';
import { studyPlan, studySession } from '../src/domain/study.js';
import { addCards, blank, grade } from '../src/domain/cards.js';
import { notebook } from '../src/storage/notebook.js';
import { openPreferences } from '../src/preferences.js';
import { fontChoices, fontStack } from '../src/domain/fonts.js';
import { themeChoice } from '../src/domain/themes.js';
import { settingsFile, promptsFile } from '../src/storage/server-files.js';
import { parseResults, buildPrompt, analyze } from '../src/analysis/model.js';
import { recentAnalysis, rememberAnalysis, selectedRow } from '../src/analysis/recent.js';
import { learningInfo } from '../src/analysis/save-options.js';
import { restore, tsv } from '../src/transfer/formats.js';
import { sections } from '../src/prompts/defaults.js';
import { builtIn, original, contextual, addPreset, presetAt, updateSection, importPreset, exportPreset, validateBook } from '../src/prompts/presets.js';
const row={lang:'en',source:'Kim',term:'give up',form:'gave up',pos:'구동사',meaning:'포기하다',level:'A2',exam:['TOEIC','다른 시험'],sentence:'I gave up today.',translation:'오늘 포기했다.',nuance:'그만두다',synonyms:'quit'};
const req={lang:'en',focus:'up',profile:'demo',context:row.sentence,scope:row.sentence,mode:1,limit:2,source:'Kim'};
function word(i=0){
    const w=makeWord({...row,term:'word '+i});
    appendRow(w,row,'new',prefs(),['translation','nuance']);
    return w;
}
test('word, example and full queries search different fields without crossing boundaries',()=>{
    const search=searchIndex(),w=word(),s=w.senses[0];
    s.examples[0].literal='직역 예시';
    w.tags=['연습'];s.auto=['A2'];s.origin='어원 메모';
    const hits=(mode,q)=>search(mode,q).matches(w,s);
    for(const q of ['WORD 0','포기'])assert.ok(hits('word',q));
    for(const q of ['gave up','Kim','오늘','직역','그만두다','어원 메모','구동사','A2','연습']){
        assert.equal(hits('word',q),false,q);
        assert.equal(hits('all',q),true,q);
        assert.equal(hits('example',q),q==='gave up',q);
    }
    assert.equal(hits('all','word 0 포기하다'),false);
    assert.equal(search('all','GAVE').preview(w,[s]),row.sentence);
    assert.equal(search('all','어원').preview(w,[s]),s.origin);
    s.examples=[];
    assert.equal(searchIndex()('example','').matches(w,s),false);
});
test('reading search respects language and preserves the saved reading',()=>{
    const search=searchIndex();
    for(const [lang,reading,query] of [['ja','きにする','キニスル'],['ja','コーヒー','こーひー'],['zh','rěn bu zhù','renbuzhu'],['zh','lǜ','lü']]){
        const w=word(),s=w.senses[0];
        w.lang=lang;s.reading=reading;
        assert.ok(search('word',query).matches(w,s));
        assert.ok(search('all',query).matches(w,s));
        assert.equal(search('example',query).matches(w,s),false);
        assert.equal(s.reading,reading);
    }
});
test('sentence grouping keeps distinct source sentences and all associated senses',()=>{
    const a=word(1),b=word(2);
    appendRow(a,row,'new',prefs(),[]);
    a.senses[0].examples.push({...a.senses[0].examples[0],form:'up'});
    b.senses[0].examples.push({...b.senses[0].examples[0],sentence:'I gave up yesterday.'});
    const groups=exampleGroups([a,b],w=>w.senses,'gave');
    assert.equal(groups.length,2);
    assert.deepEqual(groups[0].links.map(link=>link.word.term),[a.term,b.term]);
    assert.deepEqual(groups[0].links[0].senses,a.senses);
    assert.equal(exampleGroups([a,b],w=>w.senses,'yesterday').length,1);
    assert.equal(exampleGroups([a,b],w=>w.senses,'오늘').length,0);
});
test('query highlights are literal, repeated and escaped',()=>{
    assert.equal(highlight('<i>Up up</i>','up'),'&lt;i&gt;<mark>Up</mark> <mark>up</mark>&lt;/i&gt;');
    assert.equal(highlight('x + y','+'),'x <mark>+</mark> y');
    assert.equal(highlight('ＡＢＣ','abc'),'<mark>ＡＢＣ</mark>');
});
function mock(){
    const data=new Map(),writes=[],reads=[];
    return {read:async name=>{reads.push(name);return structuredClone(data.get(name)??null);},
        write:async (name,v)=>{data.set(name,structuredClone(v));writes.push(name);},retire:async name=>data.delete(name),data,writes,reads};
}
test('only the latest successful analysis and its own choices survive in memory',()=>{
    assert.equal(recentAnalysis(),null);
    const opts={...prefs().langs.en,prompt:'not part of the result',edits:{private:true}};
    const first=rememberAnalysis([row,{...row,term:'another'}],opts);
    assert.equal(first.items[0].picked,true);
    assert.equal(first.items[1].picked,false);
    first.items[0].keep.delete('nuance');
    assert.equal(first.items[1].keep.has('nuance'),true);
    assert.ok(!('prompt' in first)&&!('edits' in first));
    assert.throws(()=>rememberAnalysis(parseResults('bad',req,opts),opts));
    assert.equal(recentAnalysis(),first);
    const next=rememberAnalysis([row],opts);
    assert.equal(recentAnalysis(),next);
    assert.equal(next.items.length,1);
    assert.ok(next.items[0].keep.has('nuance'));
});
test('plus controls only appear for analysis-only fields, independently of draft changes',()=>{
    for(const lang of ['en','ja','zh']){
        const data={...row,lang,type:'구동사',origin:'<script>example</script>',literal:'직역',usage:['구어']};
        const fields=['reading','origin','pairs','translation','literal','type','level','exam','usage','nuance'];
        const opts={analyze:fields,save:['nuance']};
        const [item]=rememberAnalysis([data],opts).items;
        const html=learningInfo(data,item,0);
        for(const key of ['origin','translation','literal','level','usage',...(lang==='en'?['exam']:[])]){
            const control=html.split('data-field="'+key+'"');
            assert.equal(control.length,2);
            assert.equal(control[1].split('>')[0].includes('checked'),false);
        }
        assert.doesNotMatch(html,/data-field="(nuance|reading|pairs|type|variants|extra|romaji)"|<script>/);
        assert.match(html,/기본 저장 항목 변경/);
        assert.match(html,/이번 분석에만 적용돼요/);
        assert.match(html,/data-save-title="nuance"/);
        assert.match(html,/data-save-title="translation">원문 번역/);
        assert.match(html,/id="keep0_nuance" checked/);
        assert.equal(item.optional.includes('nuance'),false);
        item.keep.delete('nuance');
        item.keep.add('origin');
        assert.deepEqual(opts.save,['nuance']);
        assert.ok(item.keep.has('origin'));
        const restored=learningInfo(data,item,0);
        assert.doesNotMatch(restored,/data-field="nuance"/);
        assert.match(restored,/data-field="origin"[^>]* checked/);
        const allSaved=rememberAnalysis([data],{analyze:fields,save:fields}).items[0];
        assert.equal(allSaved.optional.length,0);
        assert.doesNotMatch(learningInfo(data,allSaved,0),/data-field=/);
        assert.ok(!rememberAnalysis([data],opts).items[0].keep.has('origin'));
    }
});
test('language detection',()=>{
    assert.equal(detect('今日はいい天気'),'ja');assert.equal(detect('天氣很好'),'zh');assert.equal(detect('go home'),'en');
});
test('reasoning defaults on for new and existing files, and false persists without changing the profile',async()=>{
    const io=mock();
    const first=await openPreferences(io);
    assert.equal(first.cfg.reasoning,true);
    await first.save({...first.cfg,profile:'analysis'});
    delete io.data.get(settingsFile).settings.reasoning;
    io.writes.length=0;
    const previous=await openPreferences(io);
    assert.equal(previous.cfg.reasoning,true);
    assert.deepEqual(io.writes,[]);
    await previous.save({...previous.cfg,reasoning:false});
    assert.deepEqual(io.writes,[settingsFile]);
    const reopened=await openPreferences(io);
    assert.equal(reopened.cfg.reasoning,false);
    assert.equal(reopened.cfg.profile,'analysis');
});
test('automatic retry starts at zero, persists only in Galpi and rejects invalid counts',async()=>{
    const io=mock();
    const session=await openPreferences(io);
    assert.equal(session.cfg.retries,0);
    await session.save({...session.cfg,retries:2});
    assert.equal((await openPreferences(io)).cfg.retries,2);
    for(const retries of [-1,0.5,6,'1'])await assert.rejects(session.save({...session.cfg,retries}),/설정 형식/);
    delete io.data.get(settingsFile).settings.retries;
    assert.equal((await openPreferences(io)).cfg.retries,0);
});
test('provider failures use safe categories and inspect wrapped causes without exposing payloads',()=>{
    for(const [input,code,retryable] of [
        ['HTTP 401','auth',false],['HTTP 403','auth',false],['HTTP 402','credit',false],
        ['HTTP 429 insufficient_quota','credit',false],['429 Too Many Requests','rate',false],
        ['context_length_exceeded','context',false],['HTTP 404','model',false],
        ['HTTP 400 timeout','unknown',false],['API request failed','unknown',false],
        ['Failed to fetch','network',true],['HTTP 503','busy',true],['TimeoutError','timeout',true],
    ]){
        const error=requestFailure(new Error('API request failed',{cause:new Error(input+' private-sample')}));
        assert.equal(error.code,code,input);
        assert.equal(error.retryable,retryable);
        assert.doesNotMatch(error.message+JSON.stringify(error),/private-sample/);
    }
});
test('response failures distinguish confirmed exhaustion from empty, filtered and malformed replies',async()=>{
    const opts=prefs().langs.en;
    const usage={completion_tokens:3200,completion_tokens_details:{reasoning_tokens:3200}};
    let raw,requests=0;
    const ctx={ConnectionManagerRequestService:{getSupportedProfiles:()=>[{id:'demo',model:'Example'}],
        sendRequest:async(id,messages,tokens,options)=>{requests++;assert.equal(options.extractData,false);return raw;}}};
    for(const [response,code] of [
        [{choices:[{finish_reason:'length',message:{content:''}}],usage},'thinking'],
        [{choices:[{finish_reason:'length',message:{content:'{"items":'}}]},'length'],
        [{stop_reason:'max_tokens',content:''},'length'],
        [{choices:[{finish_reason:'content_filter',message:{content:''}}]},'blocked'],
        [{choices:[{message:{content:null,reasoning_content:'private-sample'}}]},'noAnswer'],
        [{content:'<think>private-sample</think>'},'noAnswer'],
        [{content:''},'empty'],[{content:'private-sample'},'format'],[{content:'{"items":[]}'},'match'],
    ]){
        raw=response;
        const before=requests;
        await assert.rejects(analyze(ctx,{...req,retries:code==='empty'?0:3},opts,new AbortController().signal),e=>{
            assert.equal(e.code,code);
            assert.equal(e.attempts,1);
            assert.equal(e.details.tokens,3200);
            assert.equal(e.details.model,'Example');
            if(code==='thinking')assert.equal(e.details.reasoning,3200);
            assert.doesNotMatch(JSON.stringify(e),/private-sample/);
            return true;
        });
        assert.equal(requests,before+1);
    }
    raw={choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[{...row,primary:true}]})}}]};
    const rows=await analyze(ctx,req,opts,new AbortController().signal);
    assert.equal(rows[0].term,row.term);
});
test('retry budget counts additional requests only, waits longer and stops on success or terminal error',async()=>{
    const signal=new AbortController().signal;
    let calls=0;
    const waits=[];
    const wait=async ms=>waits.push(ms);
    const run=async()=>{if(++calls<3)throw failure('busy');return 'ok';};
    assert.equal(await withRetries(run,5,signal,null,wait),'ok');
    assert.equal(calls,3);
    assert.deepEqual(waits,[2000,4000]);
    await assert.rejects(withRetries(async()=>{throw failure('network');},2,signal,null,wait),{attempts:3});
    await assert.rejects(withRetries(async()=>{throw failure('auth');},5,signal,null,wait),{attempts:1});
    await assert.rejects(withRetries(async()=>{throw failure('empty');},0,signal,null,wait),{attempts:1});
});
test('aborting the wait prevents every remaining request',async()=>{
    let calls=0;
    const controller=new AbortController();
    const pending=withRetries(async()=>{calls++;throw failure('network');},3,controller.signal,()=>queueMicrotask(()=>controller.abort()));
    await assert.rejects(pending,{name:'AbortError'});
    assert.equal(calls,1);
});
test('output budgets preserve defaults and honor a fixed positive limit across scopes',async()=>{
    const io=mock();
    const original=await openPreferences(io);
    await original.save({...original.cfg,profile:'demo'});
    delete io.data.get(settingsFile).settings.maxTokens;
    const session=await openPreferences(io);
    assert.equal(session.cfg.maxTokens,0);
    await session.save({...session.cfg,maxTokens:16384});
    const {cfg}=await openPreferences(io);
    assert.equal(cfg.maxTokens,16384);
    for(const invalid of [-1,1.5,Number.MAX_SAFE_INTEGER+1,'100']){
        await assert.rejects(session.save({...cfg,maxTokens:invalid}),/설정 형식/);
    }
    const budgets=[];
    const ctx={ConnectionManagerRequestService:{
        getSupportedProfiles:()=>[{id:'demo'}],
        sendRequest:async(id,messages,tokens)=>{
            budgets.push(tokens);
            return {content:JSON.stringify({items:[{...row,primary:true}]})};
        }
    }};
    for(const [mode,limit,maxTokens] of [[0,10,0],[1,10,0],[2,0,0],[2,100,0],[0,10,cfg.maxTokens],[2,100,512]]){
        await analyze(ctx,{...req,mode,limit,maxTokens},cfg.langs.en,new AbortController().signal);
    }
    assert.deepEqual(budgets,[3200,6500,11500,12000,16384,512]);
});
test('reasoning overrides apply to one request without inheriting the preset or changing the chat',async()=>{
    const opts=prefs().langs.en;
    const chat=Object.freeze({include_reasoning:false,reasoning_effort:'high',temperature:0.4});
    const profile=Object.freeze({id:'demo',api:'analysis',preset:'chat'});
    let calls=0;
    const ctx={ConnectionManagerRequestService:{
        getSupportedProfiles:()=>[profile],
        sendRequest:async(id,messages,tokens,options,overrides)=>{
            calls++;
            assert.equal(id,profile.id);
            assert.equal(options.includePreset,true);
            assert.equal(tokens,3200);
            assert.deepEqual(messages,buildPrompt(req,opts));
            assert.deepEqual({...chat,...overrides},{...chat,...expected});
            return {content:JSON.stringify({items:[{...row,primary:true}]})};
        }
    }};
    let expected;
    for(const [source,on,off] of [['deepseek',null,null],['zai',null,null],['custom',null,null],
        ['makersuite','auto','min'],['vertexai','auto','min'],['claude','low',null],['openrouter',null,'none']]){
        ctx.CONNECT_API_MAP={analysis:{selected:'openai',source}};
        for(const reasoning of [undefined,false,true]){
            expected={include_reasoning:reasoning!==false,reasoning_effort:reasoning===false?off:on};
            await analyze(ctx,{...req,reasoning},opts,new AbortController().signal);
        }
    }
    ctx.CONNECT_API_MAP.analysis={selected:'textgenerationwebui'};
    expected={};
    await analyze(ctx,req,opts,new AbortController().signal);
    assert.equal(calls,22);
});
test('preferences migrate once, preserving the old record and isolating prompt data',async()=>{
    const io=mock();
    const legacy={galpi2:{enabled:false,profile:'en-id',langs:{en:{level:'B2',prompt:'간결하게'}},
        prompts:{active:1,items:[{name:'문학',base:'original',edits:{}}]},
        custom:[{name:'나중에',pin:true,color:'#123456'}],unexpected:'ignored'},
        galpiNotebook:{cards:['unrelated']},connectionManager:{profiles:['private']}};
    const before=structuredClone(legacy);
    const s=await openPreferences(io,legacy);
    assert.deepEqual(legacy,before);
    assert.deepEqual(io.writes,[promptsFile,settingsFile]);
    assert.equal(s.cfg.langs.en.prompt,'간결하게');
    assert.equal(s.cfg.enabled,false);
    assert.equal(io.data.get(promptsFile).items[0].base,'original');
    assert.doesNotMatch(JSON.stringify(io.data.get(settingsFile)),/문학|ignored|unrelated|private/);
    io.writes.length=0;
    await s.save(s.cfg);
    assert.deepEqual(io.writes,[]);
    await s.save({...s.cfg,limit:5});
    assert.deepEqual(io.writes,[settingsFile]);
    await s.save({...s.cfg,prompts:{...s.cfg.prompts,active:-1}});
    assert.deepEqual(io.writes,[settingsFile,promptsFile]);
    const reopened=await openPreferences(io,{galpi2:{enabled:true,profile:'stale'}});
    assert.equal(reopened.cfg.profile,'en-id');
    assert.equal(reopened.cfg.langs.en.level,'B2');
    assert.equal(reopened.cfg.prompts.active,-1);
    assert.equal(reopened.cfg.limit,5);
    assert.deepEqual(reopened.cfg.custom,legacy.galpi2.custom);
});
test('empty setup, concurrent preferences, failed write and invalid JSON structure',async()=>{
    const io=mock();
    const a=await openPreferences(io),b=await openPreferences(io);
    assert.deepEqual(io.writes,[]);
    await a.save({...a.cfg,mode:1});
    await assert.rejects(()=>b.save({...b.cfg,limit:2}),/다른 기기/);
    const failed=await openPreferences({...io,write:async()=>{throw Error('offline');}});
    await assert.rejects(()=>failed.save({...failed.cfg,mode:2}),/offline/);
    assert.equal(failed.cfg.mode,1);
    const writes=io.writes.length;
    io.data.set(settingsFile,{bad:true});
    await assert.rejects(()=>openPreferences(io,{galpi2:{enabled:false}}),/Galpi_settings/);
    assert.equal(io.writes.length,writes);
});
test('settings errors are not treated as missing files and saved data is re-read',async()=>{
    const io=mock();
    await assert.rejects(()=>openPreferences({...io,read:async()=>{throw Error('503');}},{galpi2:{enabled:true}}),/503/);
    assert.equal(io.writes.length,0);
    const session=await openPreferences({...io,write:async()=>{}});
    await assert.rejects(()=>session.save({...session.cfg,enabled:false}),/다른 기기/);
    assert.equal(session.cfg.enabled,true);
});
test('a partial sync cannot trigger migration, and failed second writes can be retried',async()=>{
    const io=mock();
    let fail=true;
    const session=await openPreferences({...io,write:async(name,value)=>{
        if(fail && name===settingsFile)throw Error('offline');
        await io.write(name,value);
    }});
    const next={...session.cfg,profile:'test-id'};
    await assert.rejects(()=>session.save(next),/프리셋만/);
    assert.equal(session.cfg.profile,'');
    await assert.rejects(()=>openPreferences(io,{galpi2:{enabled:false}}),/Galpi_settings/);
    assert.deepEqual(io.writes,[promptsFile]);
    fail=false;
    await session.save(next);
    assert.equal((await openPreferences(io)).cfg.profile,'test-id');
    io.data.delete(promptsFile);
    await assert.rejects(()=>openPreferences(io),/Galpi_prompts/);
    assert.deepEqual(io.writes,[promptsFile,settingsFile]);
    io.data.clear();
    fail=true;
    const retry=await openPreferences({...io,write:async(name,value)=>{
        if(fail && name===settingsFile)throw Error('offline');
        await io.write(name,value);
    }},{galpi2:{profile:'legacy-id'}});
    assert.match(retry.migrationError,/프리셋만/);
    fail=false;
    await retry.save(retry.cfg);
    assert.equal((await openPreferences(io)).cfg.profile,'legacy-id');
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
    assert.match(old[0].content,/숙어·구동사·관용구/);
    assert.doesNotMatch(old[0].content,/form은 focus가 포함된/);
    assert.match(old[0].content,/nuance = 한국어 뜻이 비슷한/);
    assert.match(old[0].content,/literal = Segment .*source order.*\n학습자 요청 별도 지시\n출력 구조/);
    assert.doesNotMatch(old[0].content,/목적어가 끼어든 구동사|gave…up/);
    assert.match(current[0].content,/목적어가 끼어든 구동사/);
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
test('the selected sentence is sent by the current prompt only while it is in the visible context',()=>{
    const opts=prefs().langs.en;
    const r={...req,mode:0,scope:'up',context:'He looked up. I gave him up.',sentence:'I gave him up.'};
    const [system,user]=buildPrompt(r,opts);
    assert.equal(JSON.parse(user.content).focusSentence,r.sentence);assert.match(system.content,/Locate focus in focusSentence/);
    assert.deepEqual(buildPrompt(r,{...opts,...original}),buildPrompt({...r,sentence:undefined},{...opts,...original}));
    for(const change of [{context:'He looked up.'},{context:r.sentence},{focus:'looked'},{sentence:undefined}]){
        assert.doesNotMatch(JSON.stringify(buildPrompt({...r,...change},opts)),/focusSentence/);
    }
});
test('a selection crossing word boundaries expands both edges, including low-level words',()=>{
    const context='我问哥哥几点出发。',opts={...prefs().langs.zh,level:'HSK 5'};
    const request={...req,lang:'zh',focus:'问哥',scope:'问哥',context,mode:0,limit:1};
    const items=['我','问','哥哥','出发'].map(term=>({...row,term,form:term,primary:true,level:'HSK 1',sentence:context}));
    const parse=(changes={})=>parseResults(JSON.stringify({items}),{...request,...changes},opts).map(r=>r.term);
    assert.deepEqual(parse(),['问','哥哥']);
    assert.deepEqual(parse({mode:1,scope:context}),['问','哥哥']);
    assert.deepEqual(parse({focus:'哥几'}),['哥哥']);
    assert.throws(()=>parse({focus:'点'}));
    const line='喜欢音乐。';
    assert.deepEqual(parseResults(JSON.stringify({items:['喜欢','音乐'].map(term=>({...row,term,form:term,sentence:line}))}),
        {...request,focus:'欢音',context:line},opts).map(r=>r.term),['喜欢','音乐']);
});
test('one request returns the whole idiom first and independently selectable component words',async()=>{
    const context='他有点吃醋了。',opts={...prefs().langs.zh,level:'HSK 6'};
    const request={...req,lang:'zh',focus:'醋',scope:'醋',context,mode:0};
    const items=['他','吃','醋','吃醋','吃醋'].map(term=>({...row,term,form:term,primary:true,level:'HSK 1',sentence:context}));
    let calls=0;
    const service={getSupportedProfiles:()=>[{id:'demo'}],sendRequest:async(id,messages,tokens)=>{
        calls++;
        assert.equal(tokens,3200);
        assert.match(messages[0].content,/问哥.*哥哥/);
        return {content:JSON.stringify({items})};
    }};
    const rows=await analyze({ConnectionManagerRequestService:service},request,opts,new AbortController().signal);
    assert.equal(calls,1);
    assert.deepEqual(rows.map(r=>r.term),['吃醋','吃','醋']);
    assert.equal(rows[1].componentOf,'吃醋');
    const session=rememberAnalysis(rows,opts);
    assert.deepEqual(session.items.map(i=>i.picked),[true,false,false]);
    assert.ok(session.items.every(i=>i.keep.has('nuance')));
    for(const base of [builtIn,original]){
        const prompt=analyze=>buildPrompt(request,{...opts,...base,analyze})[0].content;
        assert.match(prompt(['nuance']),/nuance = .*literal image/);
        assert.doesNotMatch(prompt([]),/literal image|선택 표현 하나만|form은 focus가 포함된/);
    }
});
test('recommendation cap excludes idioms and components, and unrelated context stays outside selection',()=>{
    const sentence='I gave him up today.',context='I looked up. '+sentence;
    const items=[{...row,form:'looked up',term:'look up',sentence:'I looked up.',primary:true},
        ...['him','gave…up','gave','today'].map(form=>({...row,form,term:form,sentence,level:'B2'}))];
    const parse=mode=>parseResults(JSON.stringify({items}),{...req,mode,scope:sentence,sentence,context,limit:1},prefs().langs.en);
    assert.deepEqual(parse(0).map(r=>r.form),['gave…up','gave']);
    assert.deepEqual(parse(1).map(r=>r.form),['gave…up','gave','him']);
    assert.throws(()=>parseResults(JSON.stringify({items:[items[2]]}),{...req,mode:0,focus:'him',context},prefs().langs.en));
});
test('Japanese idioms and independent components keep the same source sentence',()=>{
    const context='彼は顔が広い。';
    const items=['顔が広い','顔','広い','彼'].map(form=>({...row,form,term:form,sentence:context}));
    const rows=parseResults(JSON.stringify({items}),{...req,lang:'ja',focus:'広',mode:0,context},prefs().langs.ja);
    assert.deepEqual(rows.map(r=>r.term),['顔が広い','顔','広い']);
});
test('quote style differences are accepted and the original text is kept',()=>{
    const context='He looked up.\n“I didn’t give him up,” she said.';
    const parse=item=>parseResults(JSON.stringify({items:[{...row,...item}]}),{...req,mode:0,context,scope:'up'},prefs().langs.en);
    const [r]=parse({form:"didn't give…up",sentence:'"I didn\'t give him up," she said.'});
    assert.equal(r.sentence,'“I didn’t give him up,” she said.');assert.equal(r.form,'didn’t give…up');
    assert.equal(blank(r),'“I _____ him _____,” she said.');
    assert.throws(()=>parse({form:'give up',sentence:'"I didn\'t give him up," she said.'}));
});
test('a selection across sentences accepts one of its sentences',()=>{
    const r={...req,mode:0,focus:'left. He stayed',scope:'left. He stayed',context:'She left. He stayed. We left early.'};
    const parse=(form,sentence)=>parseResults(JSON.stringify({items:[{...row,term:'leave',form,sentence}]}),r,prefs().langs.en);
    assert.equal(parse('left','She left.')[0].sentence,'She left.');
    assert.throws(()=>parse('left','We left early.'));
    assert.throws(()=>parse('She','She left.'));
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
test('one optional relation field preserves independent analysis and saving across languages',()=>{
    const relations='유의어 quit — 그만두다 / 반의어 persist — 계속하다';
    for(const lang of ['en','ja','zh']){
        const opts=prefs({langs:{[lang]:{analyze:['antonyms','synonyms'],save:['synonyms']}}}).langs[lang];
        assert.deepEqual(opts.analyze,['relations']);
        assert.deepEqual(opts.save,['relations']);
        for(const preset of [original,builtIn]){
            const system=buildPrompt({...req,lang},{...opts,...preset})[0].content;
            assert.match(system,/relations = Up to 3 synonyms and 3 antonyms.*유의어.*반의어.*omit/);
            assert.doesNotMatch(system,/"synonyms"|"antonyms"/);
        }
        const raw=JSON.stringify({items:[{...row,relations}]});
        const [item]=parseResults(raw,{...req,lang},opts);
        assert.equal(item.relations,relations);
        assert.equal(appendRow(makeWord(item),item,'new',prefs(),[]).relations,undefined);
        assert.equal(appendRow(makeWord(item),item,'new',prefs(),opts.save).relations,relations);
        const defaults=prefs().langs[lang];
        assert.doesNotMatch(buildPrompt({...req,lang},defaults)[0].content,/relations/);
        assert.equal(parseResults(raw,{...req,lang},defaults)[0].relations,undefined);
    }
    const legacy=prefs({langs:{ja:{analyze:['antonyms'],save:[]}}}).langs.ja;
    assert.deepEqual(legacy.analyze,['relations']);assert.deepEqual(legacy.save,[]);
});

test('earlier synonyms and antonyms retain their labels and data until edited',()=>{
    const w=word(),s=w.senses[0];
    s.antonyms='persist';
    assert.equal(detailValue('en',s,'relations'),'반의어 persist');
    s.synonyms='quit';
    const before=structuredClone(s),combined='유의어 quit / 반의어 persist';
    assert.equal(detailValue('en',s,'relations'),combined);
    editDetail('en',s,'relations',combined);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0],before);
    editDetail('en',s,'relations','유의어 abandon');
    assert.equal(detailValue('en',s,'relations'),'유의어 abandon');
    assert.ok(!('synonyms' in s)&&!('antonyms' in s));
    s.antonyms=[];assert.throws(()=>validateWord(w));
});

test('retired exams cannot be requested or returned from old preferences',()=>{
    const opts={...prefs().langs.en,analyze:['exam'],exams:['수능','TOEFL']};
    assert.deepEqual(prefs({langs:{en:opts}}).langs.en.exams,['TOEFL']);
    const raw=JSON.stringify({items:[{...row,exam:['수능','TOEFL','GRE']}]});
    assert.deepEqual(parseResults(raw,req,opts)[0].exam,['TOEFL']);
    assert.doesNotMatch(buildPrompt(req,opts)[0].content,/수능/);
    opts.exams=['수능'];
    assert.doesNotMatch(buildPrompt(req,opts)[0].content,/exam =|"exam"/);
});

test('tone and cautions share one optional nuance field across presets and languages',()=>{
    for(const lang of ['en','ja','zh']){
        const opts=prefs({langs:{[lang]:{analyze:['register','caution','nuance'],save:['caution']}}}).langs[lang];
        assert.deepEqual(opts.analyze,['nuance']);
        assert.deepEqual(opts.save,['nuance']);
        for(const preset of [original,builtIn]){
            const prompt=analyze=>buildPrompt({...req,lang},{...opts,...preset,analyze})[0].content;
            assert.match(prompt(opts.analyze),/nuance = .*격식·말투.*주의점/);
            assert.doesNotMatch(prompt(opts.analyze),/register|caution/);
            assert.doesNotMatch(prompt([]),/nuance|격식·말투|주의점/);
        }
    }
    assert.deepEqual(prefs({langs:{en:{analyze:['register'],save:[]}}}).langs.en.save,[]);
});

test('legacy tone and cautions appear in one field and survive until explicitly edited',()=>{
    const w=word(),s=w.senses[0];
    Object.assign(s,{register:'구어체',caution:'목적어 주의'});
    const before=structuredClone(s);
    const combined='그만두다 / 구어체 / 목적어 주의';
    assert.equal(detailValue('en',s,'nuance'),combined);
    assert.ok(tsv([w]).includes(combined));
    editDetail('en',s,'nuance',combined);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0],before);
    editDetail('en',s,'nuance','수정');
    assert.equal(detailValue('en',s,'nuance'),'수정');
    assert.ok(!('register' in s)&&!('caution' in s));
    s.register={};assert.throws(()=>validateWord(w));
});

test('merged field preferences preserve independent analysis and storage choices',async()=>{
    const io=mock(),s=await openPreferences(io);
    await s.save(s.cfg);
    const file=io.data.get(settingsFile),en=file.settings.langs.en,ja=file.settings.langs.ja;
    en.analyze=['pairs','related','inflection','family','count','origin','usage'];
    en.save=['inflection','origin'];
    ja.analyze=['transitivity','related','inflection','type'];ja.save=['related','type'];
    const snapshot=structuredClone(file);
    io.writes.length=0;
    const session=await openPreferences(io);
    assert.deepEqual(session.cfg.langs.en.analyze,['pairs','family','origin','usage']);
    assert.deepEqual(session.cfg.langs.en.save,['family','origin']);
    assert.deepEqual(session.cfg.langs.ja.analyze,['pairs','family']);
    assert.deepEqual(session.cfg.langs.ja.save,['pairs']);
    assert.deepEqual(file,snapshot);assert.deepEqual(io.writes,[]);
    await session.save({...session.cfg,limit:8});
    assert.deepEqual((await openPreferences(io)).cfg.langs,session.cfg.langs);
    assert.equal(fieldsFor('zh').family,'파생어');
});

test('all languages request pairs and origin by default but keep them only when chosen',()=>{
    const cfg=prefs();
    for(const [lang,opts] of Object.entries(cfg.langs)){
        assert.deepEqual(opts.analyze.filter(k=>!opts.save.includes(k)),['pairs','origin']);
        for(const preset of [original,builtIn]){
            const system=buildPrompt({...req,lang},{...opts,...preset})[0].content;
            assert.match(system,/pairs = /);
            assert.match(system,/origin = /);
        }
        const raw=JSON.stringify({items:[{...row,pairs:'예시 표현',origin:'어원 설명'}]});
        const [item]=parseResults(raw,{...req,lang},opts);
        for(const id of ['pairs','origin']){
            assert.ok(item[id]);
            const saved=appendRow(makeWord(item),item,'new',cfg,opts.save);
            assert.equal(saved[id],undefined);
            const chosen=appendRow(makeWord(item),item,'new',cfg,[...opts.save,id]);
            assert.equal(chosen[id],item[id]);
            assert.equal(chosen[id==='pairs'?'origin':'pairs'],undefined);
        }
    }
    const existing=prefs({langs:{en:{analyze:[],save:[]},ja:{analyze:['origin'],save:['origin']}}});
    assert.deepEqual(existing.langs.en.analyze,[]);
    assert.deepEqual(existing.langs.ja.analyze,['origin']);
    assert.deepEqual(existing.langs.ja.save,['origin']);
});

test('combined details request useful forms, collocations and etymology only when selected',()=>{
    for(const lang of ['en','ja','zh']){
        const opts={...prefs().langs[lang],analyze:['family','pairs','origin']};
        const system=buildPrompt({...req,lang},opts)[0].content;
        assert.match(system,/pairs = Up to 5 common collocations and idioms/);
        assert.match(system,/family = .*5 useful derivatives.*part of speech/);
        assert.match(system,/origin = .*Omit uncertain claims/);
        if(lang==='zh')assert.doesNotMatch(system,/불규칙|활용형만|가산|자동사/);
        if(lang==='en')assert.match(system,/skipping regular inflections/);
        const shape=JSON.parse(system.split('출력 구조 ').pop()).items[0];
        for(const id of ['inflection','related','count','transitivity'])assert.ok(!(id in shape));
        assert.doesNotMatch(buildPrompt({...req,lang},{...opts,analyze:[]})[0].content,/pairs =|family =|origin =/);
    }
    const opts={...prefs().langs.en,analyze:['pairs','family','origin']};
    const [item]=parseResults(JSON.stringify({items:[{...row,pairs:'give up hope',family:'given up',origin:'어원 예시'}]}),req,opts);
    const s=appendRow(makeWord(item),item,'new',prefs(),['origin','family']);
    assert.equal(s.family,'given up');assert.ok(s.origin);assert.equal(s.pairs,undefined);
});

test('retired Japanese honorific option is ignored without folding it into other fields',()=>{
    const previous={analyze:['reading','honorific','romaji'],save:['reading','honorific']};
    const opts=prefs({langs:{ja:previous}}).langs.ja;
    assert.deepEqual(opts.analyze,['reading']);
    assert.deepEqual(opts.save,['reading']);
    assert.ok(!('honorific' in fieldsFor('ja')));
    const term='召し上がる',sentence='何を召し上がりますか。';
    const request={...req,lang:'ja',focus:'召し上がり',context:sentence,scope:sentence};
    const stale={...opts,...previous};
    for(const preset of [original,builtIn]){
        assert.doesNotMatch(buildPrompt(request,{...stale,...preset})[0].content,/honorific|경어|존경어|겸양어/);
    }
    const [item]=parseResults(JSON.stringify({items:[{term,form:'召し上がり',meaning:'드시다',pos:'동사',sentence,honorific:'존경어'}]}),request,stale);
    assert.equal(item.term,term);
    assert.ok(!('honorific' in item));
    const w=makeWord(item),sense=appendRow(w,item,'new',prefs(),previous.save);
    assert.ok(!('honorific' in sense));
    sense.honorific='저장된 설명';
    assert.equal(restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0].honorific,'저장된 설명');
    assert.equal(detailValue('ja',sense,'pos'),'동사');
    assert.equal(detailValue('ja',sense,'nuance'),'');
});

test('English noun labels are readable in both presets, saved records and old model output',()=>{
    const opts=prefs().langs.en;
    for(const preset of [builtIn,original]){
        const text=buildPrompt(req,{...opts,...preset})[0].content;
        assert.match(text,/셀 수 있음.*셀 수 없음/);
        assert.match(text,/같은 뜻으로.*"명사"만.*다른 뜻이나 항목을 추가하지 않는다/);
        assert.match(text,/nuance = .*가산성 차이/);
        assert.doesNotMatch(buildPrompt(req,{...opts,...preset,analyze:[]})[0].content,/가산성 차이/);
        assert.doesNotMatch(text,/\[[CU]|셀 수 있는 용법과 없는 용법/);
    }
    for(const [code,expected] of [['C','명사 · 셀 수 있음'],['U','명사 · 셀 수 없음'],['C/U','명사'],['U/C','명사']]){
        const pos='명사 ['+code+']';
        const [item]=parseResults(JSON.stringify({items:[{...row,pos}]}),req,opts);
        assert.equal(item.pos,expected);
        assert.equal(item.type,'명사');
        assert.equal(detailValue('en',{pos},'pos'),expected);
        assert.equal(detailValue('en',{pos:'명사',count:code},'pos'),expected);
    }
});
test('a dual-use noun stays compact on display and export without overwriting the stored label',()=>{
    const w=word(),s=w.senses[0];
    const pos='명사 · 셀 수 있는 용법과 없는 용법 모두 가능';
    s.pos=pos;
    const [item]=parseResults(JSON.stringify({items:[{...row,pos}]}),req,prefs().langs.en);
    assert.equal(item.pos,'명사');assert.equal(item.type,'명사');
    assert.equal(detailValue('en',s,'pos'),'명사');
    editDetail('en',s,'pos','명사');
    assert.match(tsv([w],['PartOfSpeech']),/\t명사\n$/);
    assert.equal(s.pos,pos);
});
test('Chinese grammar stays in the headword while usage and other word readings are optional',()=>{
    const cfg=prefs({langs:{zh:{analyze:['classifier','separable','polyphone','reading'],save:['classifier','separable']}}});
    const opts=cfg.langs.zh;
    assert.deepEqual(opts.analyze,['nuance','reading']);
    assert.deepEqual(opts.save,['nuance']);
    const context='我们见了两次面。';
    const request={...req,lang:'zh',context,scope:context,focus:'见'};
    for(const preset of [builtIn,original]){
        const prompt=analyze=>buildPrompt(request,{...opts,...preset,analyze})[0].content;
        assert.match(prompt(opts.analyze),/reading = .*단어 전체.*병음/);
        assert.match(prompt(opts.analyze),/nuance = .*이합사.*분리.*단어 전체/);
        assert.doesNotMatch(prompt(opts.analyze),/classifier|separable|polyphone/);
        assert.match(prompt([]),/명사 · 양사 本 běn.*동사 · 이합사/);
        assert.doesNotMatch(prompt([]),/nuance =|개별 한자|분리해서 쓰는 방법/);
    }
    const raw=JSON.stringify({items:[{term:'见面',form:'见…面',pos:'동사 · 이합사',meaning:'만나다',sentence:context,reading:'jiànmiàn',nuance:'见과 面 사이에 횟수를 넣는다.'}]});
    const [item]=parseResults(raw,request,prefs().langs.zh);
    assert.equal(item.term,'见面');assert.equal(item.type,'동사');
    const sense=appendRow(makeWord(item),item,'new',cfg,[]);
    assert.equal(sense.pos,'동사 · 이합사');assert.equal(sense.nuance,undefined);
    const [invalid]=parseResults(raw.replace('동사 · 이합사','동사 · 양사 本 běn'),request,opts);
    assert.equal(invalid.pos,'동사');
});
test('old Chinese grammar survives export, unrelated edits and explicit note edits',()=>{
    const w=word();w.lang='zh';
    const s=w.senses[0];
    Object.assign(s,{pos:'명사',classifier:'本 běn',polyphone:'다른 발음'});
    const old=structuredClone(s);
    assert.equal(detailValue('zh',s,'pos'),'명사 · 양사 本 běn');
    assert.match(detailValue('zh',s,'nuance'),/다른 독음 다른 발음/);
    assert.match(tsv([w]),/명사 · 양사 本 běn.*다른 발음/);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0],old);
    editDetail('zh',s,'nuance','설명');
    assert.equal(s.polyphone,undefined);assert.equal(s.classifier,'本 běn');
    editDetail('zh',s,'pos','동사');
    assert.equal(s.classifier,undefined);
    s.separable='이합사';
    assert.equal(detailValue('zh',s,'pos'),'동사 · 이합사');
    editDetail('zh',s,'nuance','다른 설명');
    assert.equal(s.separable,'이합사');
    s.separable='见了面처럼 나누어 쓴다.';
    assert.match(detailValue('zh',s,'nuance'),/见了面/);
    s.separable={};assert.throws(()=>validateWord(w));
});
test('grammatical labels survive without tag collection and keep the base type with tags',()=>{
    for(const [lang,pos,type] of [['en','명사 · 셀 수 있음','명사'],['en','명사 · 셀 수 없음','명사'],['zh','명사 · 양사 本 běn','명사'],['zh','동사 · 이합사','동사'],['ja','자동사','동사'],['ja','타동사','동사']]){
        const raw=JSON.stringify({items:[{...row,pos}]});
        const opts=prefs().langs[lang];
        const [item]=parseResults(raw,{...req,lang},opts);
        assert.equal(item.type,type);assert.equal(item.pos,pos);
        const [untagged]=parseResults(raw,{...req,lang},{...opts,analyze:[]});
        assert.equal(untagged.type,type);assert.equal(untagged.pos,pos);
    }
});

test('old v2 details remain intact through display, unrelated edits and backup import',()=>{
    const w=word(),s=w.senses[0];
    Object.assign(s,{pos:'명사',count:'[U]',related:'관련',pairs:'연어',inflection:'변화',family:'파생'});
    const snapshot=structuredClone(s);
    for(const [id,expected] of [['pos','명사 · 셀 수 없음'],['pairs','관련 / 연어'],['family','변화 / 파생']]){
        assert.equal(detailValue('en',s,id),expected);
        editDetail('en',s,id,expected);
    }
    assert.deepEqual(s,snapshot);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0],snapshot);
    assert.match(tsv([w]),/명사 · 셀 수 없음/);
    assert.equal(detailValue('ja',{pos:'동사',transitivity:'타동사'},'pos'),'타동사');
    editDetail('en',s,'pairs','');assert.equal(s.related,undefined);assert.equal(detailValue('en',s,'pairs'),'');
    s.inflection={};assert.throws(()=>validateWord(w));
});

test('new meanings are explicit and examples are deduplicated',()=>{
    const w=word();const existing=w.senses[0];
    appendRow(w,{...row,meaning:'그만두다'},existing.id,prefs(),[]);
    assert.equal(w.senses.length,1);assert.equal(w.senses[0].examples.length,1);assert.equal(w.senses[0].meaning,'포기하다');
    appendRow(w,{...row,meaning:'그만두다'},'new',prefs(),[]);
    assert.equal(w.senses.length,2);assert.ok(!w.senses[1].nuance);
});
test('tag filtering, merging and TSV use one meaning plus common tags',()=>{
    const w=makeWord({...row,term:'book'});
    const noun=appendRow(w,{...row,meaning:'책',pos:'명사'},'new',prefs(),[],['연습']);
    const verb=appendRow(w,{...row,meaning:'예약하다',pos:'동사'},'new',prefs(),[]);
    appendRow(w,{...row,exam:['TOEIC']},verb.id,prefs(),['exam']);
    assert.deepEqual(w.auto,[]);
    assert.deepEqual(tagsOf(w),['연습','TOEIC']);
    assert.deepEqual(senseFilter({type:['명사'],exam:['TOEIC']})(w),[]);
    assert.deepEqual(senseFilter({custom:['연습'],type:['명사']})(w),[noun]);
    assert.deepEqual(senseFilter({custom:['연습'],exam:['TOEIC']})(w),[verb]);
    const lines=tsv([w],['Meaning','Tags']).trim().split('\n').slice(-2);
    assert.ok(lines[0].endsWith('책\t연습'));
    assert.ok(lines[1].endsWith('예약하다\t연습 TOEIC'));
    renameCommonTag(w,'TOEIC','시험');renameCommonTag(w,'연습','공통');
    assert.deepEqual(verb.auto,['TOEIC']);assert.deepEqual(w.tags,['공통']);
    renameCommonTag(w,'동사','');assert.deepEqual(verb.auto,['TOEIC']);
    assert.deepEqual(restore(JSON.parse(JSON.stringify({format:'galpi-v2',words:[w]})),[]).fresh,[w]);
    verb.auto=[false];assert.throws(()=>validateWord(w));
});
test('a single legacy meaning keeps its tags when a new sense is added',()=>{
    const w=word(),s=w.senses[0];
    delete s.auto;w.auto=['A2'];
    assert.deepEqual(autoTags(w,s),['A2']);assert.deepEqual(previousTags(w),[]);
    assert.equal(s.auto,undefined);
    appendRow(w,{...row,level:'B2'},'new',prefs(),['level']);
    assert.deepEqual(w.senses.map(item=>item.auto),[['A2'],['B2']]);
    assert.deepEqual(w.auto,[]);
});
test('old tags of ambiguous words remain unassigned even after one sense is removed',()=>{
    const w=word();
    appendRow(w,row,'new',prefs(),[]);
    for(const s of w.senses)delete s.auto;
    w.auto=['명사','TOEIC'];
    const before=structuredClone(w);
    assert.deepEqual(senseFilter({type:['명사']})(w),w.senses);
    assert.deepEqual(senseFilter({type:['명사'],exam:['TOEIC']})(w),[]);
    assert.doesNotMatch(tsv([w],['Tags']),/TOEIC/);
    assert.doesNotMatch(tsv([wordView(w,[w.senses[0]])],['Tags']),/TOEIC/);
    assert.deepEqual(w,before);
    prepareTags(w);w.senses.pop();
    assert.deepEqual(previousTags(w),['명사','TOEIC']);
    assert.deepEqual(autoTags(w,w.senses[0]),[]);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh,[w]);
});
test('independent cards and noncontiguous blanks',()=>{
    const w=word(),s=w.senses[0];
    assert.equal(addCards(s,['front','back','gap']),2);
    assert.equal(addCards(s,['front','back','gap']),0);
    assert.equal(blank({sentence:'I took her for granted.',form:'took…for granted'}),'I _____ her _____.');
    assert.equal(grade(s.cards[0],0,0).due,60000);
    assert.equal(grade(s.cards[0],2,0).due,600000);
    assert.equal(s.cards[1].due,0);
});
test('new learning steps survive backup and graduate independently of review lapses',()=>{
    const w=word(),s=w.senses[0],fresh=s.cards[0];
    const delays=c=>[0,1,2,3].map(i=>grade(c,i,0).due/60000);
    assert.deepEqual(delays(fresh),[1,6,10,5760]);
    assert.deepEqual(delays(grade(fresh,1)),[1,6,10,5760]);
    const first=grade(fresh,0,0);
    assert.deepEqual(delays(first),[1,6,10,5760]);
    s.cards[0]=grade(first,2,60000);
    const saved=restore({format:'galpi-v2',words:[w]},[]).fresh[0].senses[0].cards[0];
    assert.equal(saved.due,660000);
    assert.deepEqual(delays(saved),[1,10,1440,5760]);
    assert.equal(grade(saved,0).learningMinutes,1);
    const graduated=grade(saved,2,660000);
    assert.equal(graduated.interval,1);
    assert.equal(graduated.seen,3);
    assert.ok(!('learningMinutes' in graduated));
    const lapsed=grade(graduated,0,700000);
    assert.equal(lapsed.due,1300000);
    assert.deepEqual(delays(lapsed),[10,720,1440,5760]);
    assert.deepEqual(delays({due:100,last:0,interval:0}),delays(lapsed));
    assert.equal(grade({due:123,interval:200},2).interval,365);
    s.cards[0].learningMinutes=11;
    assert.throws(()=>validateWord(w));
});
test('short steps take priority at the deadline without interrupting an open card',()=>{
    const run=studySession(['A','B','C','D']);
    run.rated({interval:0,due:600000},0);
    assert.equal(run.job,'B');
    run.rated({interval:0,due:61000},1000);
    assert.equal(run.job,'C');
    run.move(1,60999);
    assert.equal(run.job,'D');
    run.rated({interval:1},61000);
    assert.equal(run.job,'B');
    assert.equal(run.done,1);
    run.rated({interval:1},600000);
    assert.equal(run.job,'A');
    run.rated({interval:1},600001);
    assert.equal(run.job,'C');
    run.rated({interval:1},600002);
    assert.equal(run.done,4);
    assert.equal(run.job,undefined);
});
test('look ahead only when exhausted, earliest due first, without duplicate counts',()=>{
    const run=studySession(['A','B']);
    run.rated({interval:0,due:600000},0);
    assert.equal(run.job,'B');
    run.rated({interval:0,due:61000},1000);
    assert.equal(run.job,'B');
    run.rated({interval:0,due:602000},2000);
    assert.equal(run.job,'A');
    assert.equal(run.done,0);
    run.rated({interval:1},3000);
    assert.equal(run.job,'B');
    run.rated({interval:1},4000);
    assert.equal(run.done,2);
    assert.equal(run.job,undefined);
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

test('filter categories combine within a sense and separate common names',()=>{
    const a={auto:['동사','B2','TOEIC','직접']},b={auto:['명사','B1','직접2']};
    const w={tags:['모음','시험','B2'],auto:[],senses:[a,b]};
    const catalog=tagCatalog([w],[]);
    assert.deepEqual([...catalog.level.keys()],['B1','B2']);
    assert.deepEqual([...catalog.exam.keys()],['TOEIC']);
    assert.equal(catalog.custom.get('시험'),1);
    assert.deepEqual(senseFilter({level:['B1','B2'],exam:['TOEIC']})(w),[a]);
    assert.deepEqual(senseFilter({type:['명사'],level:['B2']})(w),[]);
    assert.deepEqual(senseFilter({type:['명사'],custom:['B2']})(w),[b]);
    assert.deepEqual(senseFilter({custom:['모음','없음']})(w),[a,b]);
    assert.deepEqual(senseFilter({custom:['모음','없음']},'all')(w),[]);
    assert.deepEqual(senseFilter({custom:['모음','직접']},'all')(w),[a]);
    assert.deepEqual(senseFilter({custom:['직접2','직접']},'all')(w),[]);
});
test('dictionary order uses the matched reading with a fallback and preserves dates',()=>{
    const words=[['ja','山','やま'],['zh','人','rén'],['en','Zoom'],['zh','行','xíng','háng'],['ja','赤','アカ'],['en','alpha'],['en','bee']].map(
        ([lang,term,...readings],added)=>({term,lang,added,senses:readings.map(reading=>({reading}))}));
    const list=(order,scope=w=>w.senses)=>sortWords([...words],order,scope).map(w=>w.term);
    assert.deepEqual(list('dictionary'),['alpha','bee','Zoom','赤','山','人','行']);
    assert.deepEqual(list('dictionary',w=>w.senses.slice(-1)).slice(-2),['行','人']);
    assert.deepEqual(list('oldest'),words.map(w=>w.term));
    assert.deepEqual(list('recent'),list('oldest').reverse());
});
test('language views survive reopen without query or arbitrary data',async()=>{
    const io=mock(),session=await openPreferences(io);
    const en=libraryView({sort:'oldest',star:true,tagMode:'all',groups:{custom:['연습','어휘']}});
    const library={lang:'en',views:{en,all:libraryView(),zh:libraryView({groups:{custom:['연습']}})}};
    await session.save({...session.cfg,library:{...library,query:'secret',views:{...library.views,en:{...en,query:'secret'}}}});
    const saved=(await openPreferences(io)).cfg.library;
    assert.deepEqual(saved,library);
    updateTagViews(saved,'연습','시험');
    updateTagViews(saved,'어휘','');
    assert.deepEqual(saved.views.zh.groups.custom,['시험']);
    assert.deepEqual(saved.views.en.groups.custom,['시험']);
});

test('common tag counts and changes exclude automatic tags and count each word once',()=>{
    const w={tags:['B2','공통','공통'],auto:['B2'],senses:[{auto:['B2','명사']},{auto:['동사']}]};
    const other={tags:['공통'],auto:[],senses:[{auto:['B2']}]};
    assert.deepEqual([...commonTagCounts([w,other])],[['B2',1],['공통',2]]);
    const catalog=tagCatalog([w,other],[{name:'B2',pin:true}]);
    assert.equal(catalog.level.get('B2'),2);
    assert.equal(catalog.custom.get('B2'),1);
    const library={views:{en:libraryView({groups:{level:['B2'],custom:['B2','공통']}})}};
    renameCommonTag(w,'B2','공통');
    updateTagViews(library,'B2','공통');
    assert.deepEqual(w.tags,['공통']);
    assert.deepEqual(library.views.en.groups.custom,['공통']);
    assert.deepEqual(library.views.en.groups.level,['B2']);
    renameCommonTag(w,'공통','');
    assert.deepEqual(w.tags,[]);
    assert.deepEqual(w.auto,['B2']);
    assert.deepEqual(w.senses[0].auto,['B2','명사']);
});
test('tags created without color remain readable by older clients',async()=>{
    const io=mock(),session=await openPreferences(io);
    await session.save({...session.cfg,custom:[{name:'공통',pin:true}]});
    assert.match(io.data.get(settingsFile).settings.custom[0].color,/^#[0-9a-f]{6}$/i);
    const reopened=await openPreferences(io);
    assert.equal(reopened.cfg.custom[0].name,'공통');
    assert.equal(reopened.cfg.custom[0].pin,true);
});

test('mixed common tags cycle through all, none, then the original per-word state',()=>{
    const words=[{tags:['공통','일부'],senses:[{auto:['일부']}]},{tags:['공통'],senses:[]},{tags:['공통'],senses:[]}];
    const original=structuredClone(words),draft=commonTagDraft(words);
    assert.equal(draft.count('일부'),1);
    draft.toggle('일부');
    assert.equal(draft.count('일부'),3);
    assert.deepEqual(draft.changedWords().map(w=>w.tags),[['공통','일부'],['공통','일부']]);
    draft.toggle('일부');
    assert.equal(draft.count('일부'),0);
    assert.deepEqual(draft.changedWords(),[{...words[0],tags:['공통']}]);
    draft.toggle('일부');
    assert.equal(draft.count('일부'),1);
    assert.deepEqual(draft.changedWords(),[]);
    assert.deepEqual(words,original);
});
test('bulk tag draft keeps binary states reversible and only emits changed words',()=>{
    const words=[{tags:['첫째','공통']},{tags:['공통']}];
    const draft=commonTagDraft(words);
    for(const name of ['공통','새 태그']){
        draft.toggle(name);
        assert.equal(draft.count(name),name==='공통'?0:2);
        draft.toggle(name);
        assert.deepEqual(draft.changedWords(),[]);
    }
    draft.add('첫째');draft.add('첫째');
    assert.deepEqual(draft.changedWords(),[{tags:['공통','첫째']}]);
    draft.add('새 태그');draft.toggle('공통');
    assert.deepEqual(draft.changedWords(),[{tags:['첫째','새 태그']},{tags:['첫째','새 태그']}]);
    assert.deepEqual(words,[{tags:['첫째','공통']},{tags:['공통']}]);
});

test('study targets partition due cards and prioritize retry, then review, then new',()=>{
    const w=word(9),s=w.senses[0];
    s.cards=[{due:0,type:'front'}, {due:5,last:1,type:'back'},
        ...[ {due:8,last:0}, {due:4,last:2}, {due:10,last:0}, {due:11,last:3} ].map((c,i)=>({...c,type:'gap',ref:'ex'+i}))];
    const before=structuredClone(w);
    const plan=studyPlan([w],['front','back','gap']);
    const all=new Set(['fresh','review','retry']);
    assert.equal(plan.release(8),10);
    assert.deepEqual(plan.queue(all,20,()=>0).map(c=>c.due),[8,4,5,0]);
    assert.deepEqual(plan.queue(new Set(['fresh','review']),2,()=>0).map(c=>c.due),[4,5]);
    assert.equal(plan.release(10),11);
    assert.deepEqual(plan.queue(all,3,()=>0).map(c=>c.due),[8,10,4]);
    assert.equal(plan.release(12),undefined);
    assert.equal(plan.queue(all,20).length,6);
    assert.equal(plan.queue(new Set(),20).length,0);
    assert.deepEqual(w,before);
});
test('disabled card types keep their records but stay out of the study queue',()=>{
    const w=word(4);
    w.senses[0].cards.push({type:'back',due:120,last:0,seen:3,interval:0});
    const before=structuredClone(w);
    const plan=studyPlan([w],['front']);
    assert.equal(plan.total,2);
    assert.equal(plan.enabled,1);
    assert.equal(plan.release(200),undefined);
    assert.equal(plan.groups.retry.length,0);
    const other=studyPlan([w],['back']);
    assert.equal(other.release(119),120);
    assert.equal(other.groups.retry.length,0);
    other.release(120);
    assert.equal(other.groups.retry.length,1);
    assert.deepEqual(w,before);
});
test('study limit defaults to 20 on existing settings and validates before writing',async()=>{
    const io=mock(),initial=await openPreferences(io);
    await initial.save({...initial.cfg,typing:true,auto:false,types:['back']});
    delete io.data.get(settingsFile).settings.studyLimit;
    const session=await openPreferences(io);
    assert.equal(session.cfg.studyLimit,20);
    for(const value of [0,-1,1.5,'9',Infinity])await assert.rejects(()=>session.save({...session.cfg,studyLimit:value}));
    await session.save({...session.cfg,studyLimit:7});
    const {cfg}=await openPreferences(io);
    assert.equal(cfg.studyLimit,7);
    assert.deepEqual(cfg.types,['back']);
    assert.ok(cfg.typing&&!cfg.auto);
});

test('a short study session samples the entire eligible group without changing stored order',()=>{
    const words=Array.from({length:6},(_,i)=>word(i));
    const plan=studyPlan(words,['front']);
    const selected=new Set(['fresh']),before=structuredClone(plan.groups);
    const last=plan.queue(selected,2,()=>0.999);
    assert.deepEqual(last.map(c=>c.word),words.slice(-2).reverse().map(wordKey));
    const first=plan.queue(selected,2,()=>0);
    assert.equal(first[0].word,wordKey(words[0]));
    assert.deepEqual(plan.groups,before);
    assert.equal(new Set(plan.queue(selected,20).map(c=>c.word)).size,words.length);
});
test('shuffle preserves priority and allows consecutive types of one word',()=>{
    const w=word(1),s=w.senses[0];
    s.cards=[{type:'front',due:7,last:0},{type:'back',due:9,last:0},{type:'gap',ref:'ex',due:1,last:1},{type:'gap',ref:'new',due:0}];
    const plan=studyPlan([w],['front','back','gap']);
    plan.release(10);
    const selected=new Set(['retry','review','fresh']);
    assert.deepEqual(plan.queue(selected,4,()=>0.99).map(c=>c.due),[9,7,1,0]);
    assert.deepEqual(plan.queue(selected,2,()=>0).map(c=>c.type),['front','back']);
});
test('language fonts use known choices and keep a device fallback',()=>{
    const empty=fontChoices();
    assert.deepEqual(empty,{ko:'default',en:'default',ja:'default',zh:'default'});
    assert.deepEqual(fontChoices({ko:'literata',ja:'constructor',en:{type:'custom'},zh:'sans'}),{...empty,zh:'sans'});
    const base=fontStack('ja','default');
    assert.equal(fontStack('ja','noto-serif-jp'),'"Galpi Noto Serif JP",'+base);
    assert.equal(fontStack('ja','host','"Host",sans-serif'),'"Host",sans-serif,'+base);
    assert.equal(fontStack('ja','host'),base);
    assert.match(fontStack('ja','sans'),/^"Yu Gothic"/);
});
test('font choices are stored with other settings and older files stay unchanged',async()=>{
    const io=mock(),s=await openPreferences(io);
    await s.save(s.cfg);
    assert.equal(io.data.get(settingsFile).settings.fonts,undefined);
    const fonts=fontChoices({en:'literata',ko:'host'});
    await s.save({...s.cfg,fonts});
    const again=await openPreferences(io);
    assert.deepEqual(again.cfg.fonts,fonts);
    await again.save({...again.cfg,enabled:false});
    assert.deepEqual(io.data.get(settingsFile).settings.fonts,fonts);
});
test('theme choice is optional, survives other saves and rejects unknown values',async()=>{
    for(const value of [undefined,null,'unknown','constructor',{}])assert.equal(themeChoice(value),'grid');
    for(const id of ['grid','lined','card','night'])assert.equal(themeChoice(id),id);
    const io=mock(),s=await openPreferences(io);
    await s.save(s.cfg);
    assert.equal(io.data.get(settingsFile).settings.theme,undefined);
    await s.save({...s.cfg,theme:'lined'});
    const again=await openPreferences(io);
    await again.save({...again.cfg,enabled:false});
    assert.equal(io.data.get(settingsFile).settings.theme,'lined');
});

test('Chinese headwords share search but keep independent examples, IDs and schedules',async()=>{
    const cfg=prefs(),io=mock(),db=notebook(io);
    const make=(term,variants)=>{
        const sentence='他很'+term+'。';
        const raw={term,variants,form:term,sentence,pos:'형용사',reading:'yōu yù',meaning:'우울하다'};
        const [item]=parseResults(JSON.stringify({items:[raw]}),
            {...req,lang:'zh',context:sentence,scope:sentence,focus:term},cfg.langs.zh);
        const w=makeWord(item);
        const sense=appendRow(w,item,'new',cfg,['reading']);
        assert.equal(sense.variants,variants);
        assert.ok(!rememberAnalysis([item],cfg.langs.zh).items[0].available.includes('variants'));
        return w;
    };
    const a=make('忧郁','憂鬱'),b=make('憂鬱','忧郁');
    a.senses[0].cards[0]=grade(a.senses[0].cards[0],2,1000);
    await db.commit([a]);
    const fresh=notebook(io);
    io.reads.length=0;
    await fresh.load([wordKey(b)]);
    const result={lang:'zh',term:b.term,variants:a.term};
    assert.deepEqual(savedSpellings([result],fresh.keys()).get(result),['忧郁']);
    assert.equal(io.reads.length,1);
    await fresh.commit([b]);
    const all=await notebook(io).load();
    assert.equal(all.size,2);
    assert.notEqual(a.id,b.id);
    assert.equal(all.get(wordKey(b)).senses[0].cards[0].due,0);
    assert.equal(all.get(wordKey(a)).senses[0].cards[0].due,601000);
    for(const w of all.values()){
        const s=w.senses[0],search=searchIndex();
        for(const q of ['忧郁','憂鬱','우울','youyu','yōu yù']){
            assert.ok(search('word',q).matches(w,s),q);
            assert.ok(search('all',q).matches(w,s),q);
        }
        assert.ok(!search('example',s.variants).matches(w,s));
        const legacy={...s,variants:''};
        assert.ok(search('word',s.variants).matches(w,legacy));
    }
});

test('contextual characters, absent variants, legacy spellings and swapped scripts',()=>{
    assert.equal(otherSpelling('咖啡','咖啡'),'');
    assert.equal(otherSpelling('咖啡','牛奶'),'');
    assert.equal(otherSpelling('發','髮'),'');
    assert.equal(otherSpelling('发','<b>髮</b>'),'');
    const w={lang:'zh',term:'发'},s={variants:'髮',meaning:'머리카락'};
    const search=searchIndex();
    assert.ok(search('word','髮').matches(w,s));
    assert.ok(!search('word','發').matches(w,s));
    assert.ok(!search('word','髮').matches({lang:'zh',term:'發'},{}));
    const old={lang:'zh',term:'学习'};
    assert.deepEqual(savedSpellings([old],['zh|學習','ja|學習']).get(old),['學習']);
    const sentence='我問他。',form='問';
    const raw=JSON.stringify({items:[{term:'问',form,sentence,meaning:'묻다',variants:'問'}]});
    const [item]=parseResults(raw,{...req,lang:'zh',context:sentence,scope:sentence,focus:form},{analyze:[]});
    assert.equal(item.term,'問');assert.equal(item.variants,'问');
    const word=makeWord(item),sense=appendRow(word,item,'new',prefs(),[]);
    sense.variants='직접 입력';
    appendRow(word,item,sense.id,prefs(),[]);
    assert.equal(sense.variants,'직접 입력');
});

test('learning fields, usage and exams are scoped across both presets and stale settings',()=>{
    for(const lang of ['en','ja','zh']){
        const keys=['reading','type','usage','exam','romaji','extra','variants','origin','literal','nuance','relations','family'];
        const opts=prefs({langs:{[lang]:{analyze:keys,save:keys,exams:['JPT','HSKK','TOEIC']}}}).langs[lang];
        assert.deepEqual(opts.exams,lang==='en'?['TOEIC']:[]);
        for(const k of ['type','extra','romaji','variants'])assert.ok(!opts.analyze.includes(k)&&!opts.save.includes(k));
        for(const base of [original,builtIn]){
            const text=buildPrompt({...req,lang},{...opts,...base,analyze:keys})[0].content;
            const shape=JSON.parse(text.split('출력 구조 ').at(-1)).items[0];
            assert.equal('variants' in shape,lang==='zh');
            assert.equal('exam' in shape,lang==='en');
            assert.doesNotMatch(text,/"type"|"extra"|"romaji"|HSKK|JPT|행동묘사/);
            assert.match(text,/80–150.*3 at most/);
            assert.match(text,/source order.*idioms intact/);
            assert.match(text,/구어\/문어\/고어\/격식\/속어\/비속어\/성적표현/);
            if(lang!=='en')assert.match(text,/훈음.*EACH.*phonetic/);
        }
        const raw=JSON.stringify({items:[{...row,usage:['행동묘사','성적표현'],extra:'x',romaji:'x'}]});
        const [r]=parseResults(raw,{...req,lang},{...opts,analyze:keys});
        assert.deepEqual(r.usage,['성적표현']);
        assert.equal('exam' in r,lang==='en');
        assert.ok(!('extra' in r)&&!('romaji' in r));
    }
});

test('POS filters follow edits, retired notes survive JSON restore, old labels do not become custom tags',()=>{
    const w=word(),s=w.senses[0];
    w.lang='ja';
    Object.assign(s,{extra:'예전 예문',romaji:'romaji',pos:'타동사',auto:['명사','일상회화','감정묘사','JPT']});
    const before=structuredClone(w);
    const catalog=tagCatalog([w],[]);
    assert.deepEqual([...catalog.type.keys()],['동사']);
    assert.deepEqual([...catalog.usage.keys()],['구어']);
    assert.equal(catalog.custom.size,0);
    assert.deepEqual(senseFilter({type:['동사'],usage:['구어']})(w),[s]);
    assert.deepEqual(senseFilter({type:['명사']})(w),[]);
    assert.deepEqual(restore({format:'galpi-v2',words:[w]},[]).fresh,[before]);
    assert.deepEqual(w,before);
    editDetail('ja',s,'pos','명사');
    assert.equal(senseFilter({type:['명사']})(w).length,1);
});

test('context preset keeps IDs, private edits and the selected preset across reload and export',async()=>{
    const io=mock(),session=await openPreferences(io);
    const book={active:-2,items:[{name:contextual.name,edits:{}}]};
    await session.save({...session.cfg,prompts:book});
    const saved=(await openPreferences(io)).cfg.prompts;
    assert.equal(presetAt(saved),contextual);
    assert.equal(presetAt(saved,1).name,contextual.name);
    assert.throws(()=>updateSection(contextual,'meaning','test'));
    assert.throws(()=>validateBook({...book,active:-3}));
    addPreset(saved,contextual,'학습용');
    const copy=presetAt(saved);
    updateSection(copy,'nuance','Short personal note');
    const file=exportPreset(copy);
    assert.equal(JSON.parse(file).format,'galpi-prompt-v3');
    const next={active:0,items:[]};
    importPreset(next,file);
    const clone=presetAt(validateBook(next));
    assert.deepEqual(clone,copy);
    const prompt=buildPrompt(req,{...prefs().langs.en,...clone})[0].content;
    assert.match(prompt,/Short personal note/);
    assert.doesNotMatch(prompt,/50–120|80–150/);
    assert.match(buildPrompt(req,{...prefs().langs.en,...contextual})[0].content,/50–120/);
});
test('context field rules are gated by language and requested options',()=>{
    for(const lang of ['en','ja','zh']){
        const prompt=analyze=>buildPrompt({...req,lang},{...prefs().langs[lang],...contextual,analyze})[0].content;
        const minimal=prompt(['reading']);
        assert.doesNotMatch(minimal,/50–120|another reading|mnemonics|"family"|80–150|Compare 1/);
        const text=prompt(['nuance','pairs','relations','family','origin','literal']);
        assert.match(text,/50–120/);
        assert.match(text,/Never guess/);
        assert.match(text,/meaningful chunks/);
        assert.equal(text.includes('another reading'),lang!=='en');
        assert.equal(text.includes('"family":[]'),lang!=='zh');
        assert.match(text,/"pairs":\[\],"relations":\[\]/);
        assert.doesNotMatch(text,/80–150|Compare 1|useful derivatives/);
    }
});
test('context saves only chosen list entries as compatible plain text',()=>{
    const opts={...contextual,analyze:['pairs','family','relations'],save:['family','relations']};
    const data={...row,pairs:['one','two','three','four','two'],relations:['유의어 first','반의어 second'],family:['gave','given']};
    const [parsed]=parseResults(JSON.stringify({items:[data]}),req,opts);
    const draft=rememberAnalysis([parsed],opts).items[0];
    assert.deepEqual(parsed.choices.pairs,['one','two','three']);
    assert.equal(draft.selections.pairs.size,0);
    assert.equal(draft.selections.family.size,2);
    draft.selections.relations.delete('유의어 first');
    draft.selections.family.delete('gave');
    draft.selections.pairs.add('two');draft.keep.add('pairs');
    const chosen=selectedRow(parsed,draft);
    const word=makeWord(parsed);
    const sense=appendRow(word,chosen,'new',prefs(),[...draft.keep]);
    assert.equal(sense.pairs,'two');
    assert.equal(sense.family,'given');
    assert.equal(sense.relations,'반의어 second');
    assert.equal(sense.choices,undefined);
    assert.equal(parsed.pairs,'one / two / three');
    assert.equal(recentAnalysis().items[0].selections.pairs.size,1);
    const [flat]=parseResults(JSON.stringify({items:[{...row,pairs:'term / gloss'}]}),req,opts);
    assert.equal(flat.pairs,'term / gloss');
    assert.equal(flat.choices,undefined);
});

test('dialogue split across sentences leaves no half quote or detached lead-in',()=>{
    const lead='他指着小林“你你你”了半天，扭头说道';
    const text=lead+'：“小林你看看！快拿本子记下来！这叫什么？”';
    for(const [term,expected] of [
        ['你你你',lead],['说道',lead],['你看看','小林你看看！'],['本子','快拿本子记下来！'],
        ['什么','这叫什么？'],['看看！快拿','小林你看看！快拿本子记下来！'],
        ['“小林','“小林你看看！'],['说道：“小林',lead+'：“小林你看看！']
    ])assert.equal(sentenceAt(text,text.indexOf(term),term),expected);
    const repeated='他问：“来吗？来吗？好吧。”';
    assert.equal(sentenceAt(repeated,repeated.lastIndexOf('来吗'),'来吗'),'来吗？');
});

test('dialogue boundaries keep paired quotes, English apostrophes and nested CJK speech',()=>{
    for(const [text,expected] of [
        ['彼は「見て！早く！」と叫んだ。',['彼は','見て！','早く！','と叫んだ。']],
        ['「ねえ。『だめ』だって！」',['ねえ。','『だめ』だって！']],
        ['“你好！”“明天见！”',['“你好！”','“明天见！”']],
        ['She said, “Don’t go! I’m here.”',['She said','Don’t go!','I’m here.']],
        ['He said: "Look! Wait!"',['He said','Look!','Wait!']],
        ['“I don’t know,” she said, “what you mean.”'],
        ['小李把‘喜欢’写下。'],['I was born in ’98.'],['她说：“我来了！”'],['「待って！」']
    ])assert.deepEqual(sentenceParts(text).map(p=>p.text),expected??[text],text);
});

test('an exact source quote from paragraph context can match the cleaned selection',()=>{
    const context='彼は「よく見たね。さすが一組の観察眼！」';
    const term='観察眼',sentence=sentenceAt(context,context.indexOf(term),term);
    const request={...req,lang:'ja',context,sentence,scope:term,focus:term,mode:0};
    const data={term,form:term,sentence:sentence+'」',meaning:'관찰력'};
    const opts=prefs().langs.ja;
    const parse=item=>parseResults(JSON.stringify({items:[item]}),request,opts)[0];
    assert.equal(parse(data).sentence,'さすが一組の観察眼！');
    assert.throws(()=>parse({...data,sentence:sentence+'』'}));
});

test('sentence edges lose only unmatched quotation marks and brackets',()=>{
    const cases=[
        ['「一文目。','一文目。'],['さすが一組の観察眼！」','さすが一組の観察眼！'],
        ['「本当？」「まさか！','「本当？」「まさか！'],
        ['「『行こう』と彼は言った。','『行こう』と彼は言った。'],
        ['『行こう』と彼は言った。」','『行こう』と彼は言った。'],
        ['「『どこへ？','どこへ？'],['ここだよ！』」','ここだよ！'],
        ['（「いいよ。」','「いいよ。」'],['【一緒に行こう。】','【一緒に行こう。】'],
        ['“这是《家》。','这是《家》。'],['真的吗？！”','真的吗？！'],
        ['"Don\'t give up.','Don\'t give up.'],['It’s late…”','It’s late…'],
        ["'I'm here.", "I'm here."],["It's fine.'","It's fine."],
        ['“I didn’t give up,” she said.','“I didn’t give up,” she said.'],
        ['「本当？」','「本当？」'],['‘Yes’','‘Yes’'],['"Yes."','"Yes."'],
        ["'Tis the season.","'Tis the season."],["the girls'","the girls'"],['5\'10"','5\'10"'],
        ['“Hello. Goodbye.”','“Hello. Goodbye.”'],['한 문장이야!”','한 문장이야!']
    ];
    for(const [input,expected] of cases)assert.equal(trimExcerpt(input),expected,input);
});
test('validate the exact source first, then show and save the cleaned example once',()=>{
    const context='「よく見たね。さすが一組の観察眼！」';
    const sentence='さすが一組の観察眼！」',term='観察眼';
    const request={...req,lang:'ja',context,sentence,scope:term,focus:term,mode:0};
    const data={term,form:term,sentence,meaning:'관찰력',translation:'역시 1반다운 관찰력이야!”'};
    const parse=(raw,base)=>parseResults(JSON.stringify({items:[raw]}),request,{...prefs().langs.ja,base})[0];
    for(const base of [undefined,'original','context']){
        const result=parse(data,base);
        assert.equal(result.sentence,'さすが一組の観察眼！');
        assert.equal(result.translation,'역시 1반다운 관찰력이야!');
        assert.equal(result.form,term);
        const word=makeWord(result),sense=appendRow(word,result,'new',prefs(),['translation']);
        assert.equal(sense.examples[0].sentence,result.sentence);
        assert.equal(blank(sense.examples[0]),'さすが一組の_____！');
        appendRow(word,parse({...data,sentence:result.sentence},base),sense.id,prefs(),[]);
        assert.equal(sense.examples.length,1);
    }
    assert.equal(request.sentence,sentence);
    assert.throws(()=>parse({...data,sentence:'さすが一組の観察眼！』'}));
});
test('translation lookup and partial forms keep their source alignment after quote cleanup',()=>{
    const sentence='“I gave it up.';
    const opts=prefs().langs.en;
    const data={...row,sentence,form:'gave…up',primary:true};
    const reverse={...req,focus:'포기',translated:'포기했어.',context:sentence+' You won.”',scope:sentence};
    const [item]=parseResults(JSON.stringify({items:[data]}),reverse,opts);
    assert.equal(blank(item),'I _____ it _____.');
    const [first]=parseResults(JSON.stringify({items:[{...data,term:'I',form:'“I'}]}),{...req,context:sentence,focus:'I',mode:0},opts);
    assert.equal(first.form,'I');
    assert.equal(blank(first),'_____ gave it up.');
});
