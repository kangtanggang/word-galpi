const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pathUtil=require('node:path');
const root=pathUtil.resolve(__dirname,'..');
const out=pathUtil.join(root,'dist','screenshots');
fs.mkdirSync(out,{recursive:true});
(async()=>{
const browser=await chromium.launch({channel:process.env.GALPI_BROWSER || (process.platform==='win32'?'msedge':undefined),headless:true});
try{
 for(const mobile of [false,true]){
    const page=await browser.newPage({viewport:mobile?{width:375,height:790}:{width:1100,height:930},isMobile:mobile,hasTouch:mobile});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
    page.setDefaultTimeout(4000);
    const loc=s=>page.locator(s);
    const click=s=>loc(s).click();
    const shot=(name,target=page)=>target.screenshot({path:pathUtil.join(out,(mobile?'m-':'d-')+name+'.png')});
    await page.goto(pathToFileURL(pathUtil.join(root,'dist','word-galpi-demo.html')).href);
    await shot('reader');
    if(mobile)await click('#preview');else {await loc('em').first().dblclick();await click('.chip');}
    await loc('#mode').selectOption('2');
    assert.equal(await loc('#range').inputValue(),'1');
    await shot('check');
    await click('#analyze');
    await loc('#save').waitFor();
    assert.equal(await loc('.result').count(),2);
    await shot('result');
    assert.match(await loc('.result').nth(1).textContent(),/명사 · 셀 수 있음/);
    assert.equal(await loc('#keep0_usage').isVisible(),false);
    await loc('.result').first().getByText('저장할 정보 선택',{exact:true}).click();
    assert.equal(await loc('#keep0_pairs').isChecked(),false);
    await loc('.result').first().getByText('자동 태그',{exact:true}).click();
    assert.equal(await loc('#keep0_usage').isChecked(),true);
    await click('#keep0_usage');
    await click('#selectAll');
    await loc('#tags').fill('모음, 연습');
    await click('#save');await click('#read');await page.reload();
    await click('#preview');await click('#analyze');
    await loc('#dest0').selectOption({index:1});
    await click('#save');await click('#savedList');
    assert.equal(await loc('.item').count(),2);
    await click('#multi');await click('#pickAll');await click('#bulkTags');
    await loc('#newTag').fill('시험');await click('#apply');
    await click('#multi');await click('#pickAll');await click('#cards');
    await click('#t1');await click('#t2');await click('#apply');
    await click('#review');await click('#typeAnswer');await click('#start');
    for(let i=0;i<6;i++){
       await click('#reveal');
       if(i===2)await shot('review');
       await click('#grade2');
    }
    await click('#done');await shot('list');
    await click('#export');
    const dl=page.waitForEvent('download');await click('#backup');
    const backup=await (await dl).path();
    const data=JSON.parse(fs.readFileSync(backup,'utf8'));
    assert.equal(data.words.length,2);
    assert.equal(data.words.find(w=>w.term==='linger').senses[0].pairs,undefined);
    const glimpse=data.words.find(w=>w.term==='glimpse');
    assert.equal(glimpse.senses[0].pos,'명사 · 셀 수 있음');
    assert.ok(glimpse.auto.includes('명사'));
    for(const word of data.words)assert.ok(['모음','연습'].every(tag=>word.tags.includes(tag)));
    assert.ok(data.words.every(w=>w.tags.includes('시험')&&w.senses[0].cards.every(c=>c.due>0)&&w.senses[0].examples.length===1));
    const tsv=page.waitForEvent('download');await click('#anki');
    assert.match(fs.readFileSync(await (await tsv).path(),'utf8'),/linger/);
    await click('#library');await loc('.item').first().click();
    page.once('dialog',d=>d.accept());await click('#remove');
    await click('#files');
    page.once('dialog',d=>d.accept());await loc('#file').setInputFiles(backup);
    await loc('.item').nth(1).waitFor();
    await click('#settings');
    // Capture the complete language section at each width, including rows below the fold.
    const viewport=page.viewportSize();
    await page.setViewportSize({...viewport,height:1700});
    for(const [lang,rows] of [['ja',11],['zh',11],['en',10]]){
        await loc('#lang').selectOption(lang);
        for(const id of ['pairs','origin']){
            assert.equal(await loc('#ask-'+id).isChecked(),true);
            assert.equal(await loc('#save-'+id).isChecked(),false);
        }
        assert.equal(await loc('.fieldRows > .prefrow:not(.prefHead)').count(),rows);
        assert.equal(await loc('#ask-synonyms,#save-synonyms,#ask-antonyms,#save-antonyms').count(),0);
        assert.equal(await loc('#ask-classifier,#ask-separable,#ask-polyphone').count(),0);
        assert.equal(await loc('#ask-honorific,#save-honorific').count(),0);
        if(lang==='ja')assert.equal(await loc('#ask-romaji').count(),1);
        if(lang==='zh')assert.equal(await loc('#ask-variants').count(),1);
        assert.equal(await loc('#ask-relations').getAttribute('aria-label'),'유의어·반의어 분석');
        assert.equal(await loc('#save-relations').isDisabled(),true);
        await shot('settings-'+lang,loc('#generalPanel > details').first());
    }
    await page.setViewportSize(viewport);
    await click('#ask-relations');
    assert.equal(await loc('#save-relations').isChecked(),false);
    assert.equal(await loc('#ask-count,#ask-related,#ask-inflection,#ask-register,#ask-caution,#save-register,#save-caution').count(),0);
    assert.equal(await loc('#ask-nuance').getAttribute('aria-label'),'뉘앙스·용법 분석');
    assert.equal(await loc('#save-nuance').isChecked(),true);
    assert.equal(await loc('#ask-pairs').getAttribute('aria-label'),'함께 쓰이는 표현 분석');
    assert.equal(await loc('#ask-family').getAttribute('aria-label'),'변화형·파생어 분석');
    assert.equal(await loc('#tagCount').textContent(),'3/4');
    assert.equal(await loc('#autoTags').isVisible(),false);
    await click('#save-origin');
    await click('#ask-family');await click('#save-family');
    await loc('.fieldRows').evaluate(el=>el.scrollIntoView({block:'start'}));
    await shot('fields');
    await click('#ask-tags');
    assert.equal(await loc('#save-tags').isDisabled(),true);
    await click('#ask-tags');
    assert.equal(await loc('#save-tags').isChecked(),true);
    await click('#tagToggle');
    assert.equal(await loc('#exams').isVisible(),false);
    await click('#ask-exam');
    assert.equal(await loc('#exams').isVisible(),true);
    assert.equal(await loc('#exams input').count(),5);
    assert.doesNotMatch(await loc('#exams').innerText(),/수능/);
    assert.equal(await loc('#save-tags').evaluate(e=>e.indeterminate),true);
    await click('#save-tags');
    assert.equal(await loc('#save-exam').isChecked(),true);
    await click('#exam0');
    await loc('#ask-relations').evaluate(el=>el.closest('.prefrow').scrollIntoView({block:'start'}));
    assert.ok(await loc('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await shot('tags');
    await loc('#lang').selectOption('ja');
    assert.equal(await loc('#ask-transitivity').count(),0);
    assert.equal(await loc('#ask-family').getAttribute('aria-label'),'활용형·파생어 분석');
    assert.equal(await loc('#ask-exam').isChecked(),false);
    await loc('#level').selectOption('N4');await click('#apply');await click('#close');
    for(const [i,lang] of [[1,'ja'],[2,'zh']]){
        await loc('nav button').nth(i).click();await click('#preview');
        assert.equal(await loc('#lang').inputValue(),lang);
        await click('#analyze');await click('#save');await click('#read');
    }
    await click('.galpi-open');assert.equal(await loc('.item').count(),4);
    assert.ok(await loc('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await shot('languages');
    await click('#manual');await loc('#term').fill('run');await loc('#meaning0').fill('달리다');
    await click('#save');await loc('.item').nth(4).waitFor();
    await click('#settings');
    assert.equal(await loc('#ask-exam').isChecked(),true);
    assert.equal(await loc('#ask-relations').isChecked(),true);
    assert.equal(await loc('#save-relations').isChecked(),false);
    assert.equal(await loc('#exam0').isChecked(),false);
    assert.equal(await loc('#save-origin').isChecked(),true);
    assert.equal(await loc('#save-pairs').isChecked(),false);
    assert.equal(await loc('#save-family').isChecked(),true);
    await loc('#instructions').fill('추가 요청 보존');
    await click('#promptTab');await loc('#edit-translation').waitFor();
    assert.equal(await loc('#edit-translation').isEditable(),false);
    assert.equal(await loc('#edit-role').count(),0);
    await loc('#preset').selectOption('-1');
    assert.equal(await loc('#edit-extraction').isEditable(),false);
    await click('#samplePreview summary');
    await loc('#sampleText').filter({hasText:'form은 focus가 포함된'}).waitFor();
    await click('#samplePreview summary');
    await loc('#preset').selectOption('0');
    await click('#copyPreset');await loc('#presetName').fill('문학 연습');
    await loc('#edit-role').fill('수정한 공통 지침');
    await click('[data-tab="en"]');
    await loc('#edit-en').fill('영어 지침은 구동사와 동작의 강도를 중심으로 설명해 줘. 뉘앙스 차이는 짧은 예문으로 보여 줘.');
    await shot('prompt-editor');
    assert.ok(await loc('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await click('#samplePreview summary');
    await loc('#sampleText').filter({hasText:'영어 지침'}).waitFor();
    assert.match(await loc('#sampleText').innerText(),/추가 요청 보존/);
    await loc('#sampleLang').selectOption('ja');
    assert.doesNotMatch(await loc('#sampleText').innerText(),/영어 지침|추가 요청 보존/);
    const presetDownload=page.waitForEvent('download');
    await click('#exportPreset');
    const presetFile=await (await presetDownload).path();
    assert.doesNotMatch(fs.readFileSync(presetFile,'utf8'),/추가 요청 보존|연결 프로필/);
    await click('#reset-en');
    assert.doesNotMatch(await loc('#edit-en').inputValue(),/영어 지침/);
    await loc('#presetFile').setInputFiles(presetFile);
    await loc('#preset option[value="2"]').waitFor({state:'attached'});
    assert.match(await loc('#edit-en').inputValue(),/영어 지침/);
    await click('#generalTab');assert.equal(await loc('#instructions').inputValue(),'추가 요청 보존');
    await click('#apply');await click('#close');await page.reload();await click('#preview');
    await click('#previewPrompt summary');
    await loc('.promptPreview').filter({hasText:'영어 지침'}).waitFor();
    await loc('#lookupPreset').selectOption('0');
    assert.doesNotMatch(await loc('.promptPreview').innerText(),/영어 지침/);
    assert.match(await loc('.promptPreview').innerText(),/추가 요청 보존/);
    await click('#settings');await click('#promptTab');
    page.once('dialog',d=>d.accept());await click('#resetPreset');
    await click('#newPreset');
    page.once('dialog',d=>d.accept());await click('#removePreset');
    await click('#close');
    await click('#preview');assert.equal(await loc('#lookupPreset').inputValue(),'2');
    await click('#settings');await click('#promptTab');
    await loc('#preset').selectOption('-1');
    await click('#apply');await click('#close');await page.reload();await click('#preview');
    assert.equal(await loc('#lookupPreset').inputValue(),'-1');
    await loc('#lookupPreset').selectOption('0');
    await click('#close');await click('#preview');
    assert.equal(await loc('#lookupPreset').inputValue(),'-1');
    await click('#close');
    assert.deepEqual(errors,[]);console.log(mobile?'mobile passed':'desktop passed');await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:800},colorScheme:'dark'});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 const manifest=require('../manifest.json'), prefix='/scripts/extensions/third-party/word-galpi/';
 const {runtimeFiles}=await import('../tools/modules.mjs');
 const allowed=new Set(runtimeFiles(manifest.js));
 const files=new Map(),assets=[],traffic=[];
 const generalPath='/user/files/Galpi_settings.json',promptsPath='/user/files/Galpi_prompts.json';
 const notebookReads=()=>traffic.filter(path=>path.startsWith('/user/files/Galpi_v2_')).length;
 let interrupt=true;
 await page.route('**/*',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(path.startsWith(prefix)&&allowed.has(path.slice(prefix.length))){
        assets.push(path.slice(prefix.length));
        return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(pathUtil.join(root,path.slice(prefix.length)))});
    }
    if(path.startsWith('/user/files/')){
        traffic.push(path);
        if(interrupt&&path.endsWith('Galpi_v2_index.txt')){interrupt=false;return route.fulfill({status:503});}
        return files.has(path)?route.fulfill({body:files.get(path)}):route.fulfill({status:404});
    }
    if(path.startsWith('/api/files/')){
        traffic.push(path);
        const payload=req.postDataJSON();
        if(path.endsWith('upload')){
            const file='/user/files/'+payload.name;
            files.set(file,Buffer.from(payload.data,'base64'));
            return route.fulfill({json:{path:file}});
        }
        if(path.endsWith('verify'))return route.fulfill({json:{[payload.urls[0]]:files.has(payload.urls[0])}});
        if(path.endsWith('delete')){files.delete(payload.path);return route.fulfill({status:200});}
    }
    if(path!=='/')return route.abort();
    return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><div id="extensionsMenu"></div>
    <div id="extensions_settings2"></div><div id="chat"><div class="mes" mesid="0"><div class="mes_text"><p>Keep this private.</p><p>Stay here. <em>Give</em> up now.</p></div></div></div>
    <script>
    window.requests=[];
    window.ctx={chat:[{name:'Test'}],extensionSettings:{connectionManager:{selectedProfile:'chat',profiles:[{id:'chat',name:'Chat'},{id:'lang',name:'Language'}]}},saveSettingsDebounced(){window.saved=true},getRequestHeaders(){return {'Content-Type':'application/json'}},
    ConnectionManagerRequestService:{sendRequest:async (id,messages)=>{window.requests.push({id,messages});return {content:window.requests.length===1?'invalid':JSON.stringify({items:[{primary:true,term:'give up',form:'Give up',pos:'구동사',meaning:'포기하다',sentence:'Give up now.',nuance:'오래'.repeat(900)}]})}}}};
    ctx.extensionSettings.galpi2={enabled:true,profile:'lang',langs:{en:{level:'B2'}},prompts:{active:0,items:[{name:'테스트',edits:{en:{text:'가'.repeat(3000),revision:1}}}]}};
    window.SillyTavern={getContext:()=>window.ctx};
    </script><script type="module" src="${prefix+manifest.js}"></script>`});
 });
 await page.goto('https://galpi.test/');
 const click=s=>page.locator(s).click();
 await page.waitForFunction(()=>document.querySelector('#galpi-toggle')?.checked);
 assert.deepEqual(assets.sort(),['index.js','src/selection.js','src/storage/server-files.js']);
 assert.equal(files.size,0);
 assert.ok(!traffic.includes(promptsPath));
 await page.locator('em').dblclick();
 await click('.chip');await page.locator('#range').selectOption('0');
 await page.locator('#mode').selectOption('1');
 assert.equal(await page.locator('#range').inputValue(),'0');
 await page.locator('#mode').selectOption('2');
 assert.equal(await page.locator('#range').inputValue(),'1');
 await page.locator('#mode').selectOption('0');
 await page.locator('#range').selectOption('0');
 await page.locator('#profile').selectOption('lang');
 assert.equal(await page.locator('#lookupPreset option').count(),3);
 assert.equal(JSON.parse(files.get(generalPath)).settings.langs.en.level,'B2');
 assert.equal(JSON.parse(files.get(promptsPath)).items[0].edits.en.text.length,3000);
 assert.equal(await page.locator('#lookupPreset').inputValue(),'0');
 await page.locator('#lookupPreset').selectOption('-1');
 await click('#previewPrompt summary');
 await page.locator('.promptPreview').filter({hasText:'Give up now'}).waitFor();
 const preview=await page.locator('.promptPreview').textContent();
 assert.match(preview,/form은 focus가 포함된/);
 assert.doesNotMatch(preview,/목적어가 끼어든 구동사/);
 assert.doesNotMatch(preview,/private|Stay here/);
 await click('#previewPrompt summary');
 assert.equal(await page.evaluate(()=>requests.length),0);assert.equal(notebookReads(),0);
 await click('#analyze');await page.locator('.status.error').waitFor();
 await click('#analyze');await click('#retryFile');await page.locator('#save').waitFor();
 const reqs=await page.evaluate(()=>requests);
 assert.equal(preview,reqs[0].messages.map(m=>m.role+'\n'+m.content).join('\n\n'));
 assert.equal(reqs.length,2);assert.equal(reqs[1].id,'lang');
 assert.doesNotMatch(JSON.stringify(reqs),/private|Stay here/);
 await click('#save');await click('#read');
 assert.equal(files.size,4);
 assert.equal([...files.values()].filter(x=>x[0]===31).length,1);
 assert.ok(assets.includes('src/analysis/model.js'));
 assert.ok(!assets.includes('src/library/list.js'));
 assets.length=0;
 await page.reload();await click('#extensionsMenu .galpi-open');await page.locator('.item').waitFor();
 assert.match(await page.locator('.item').innerText(),/give up/);
 assert.ok(assets.includes('src/library/list.js'));
 for(const module of ['analysis/model','review','transfer/screen','library/edit','library/bulk']){
    assert.ok(!assets.includes('src/'+module+'.js'),module+' loaded too early');
 }
 await click('#files');
 const large=Array.from({length:5000},(_,i)=>({term:'test'+i,meaning:'단어 '+i,sentence:'A test'+i,source:'샘플',translation:'예문',form:'명사'}));
 page.setDefaultTimeout(30000);
 page.once('dialog',d=>d.accept());
 const before=Date.now();
 await page.locator('#file').setInputFiles({name:'mock.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'galpi-v1',cards:large}))});
 await page.locator('#matches').getByText('5001개 표현').waitFor();
 assert.equal(await page.locator('.item').count(),30);
 await page.locator('#search').fill('test4999');await page.locator('#matches').getByText('1개 표현',{exact:true}).waitFor();
 console.log('5000 legacy import, paged rendering and search passed',Date.now()-before,'ms, including mock network');
 const start=notebookReads();
 await click('#close');await page.locator('em').dblclick();await click('.chip');await click('#analyze');
 // Reloading the mock page resets its deliberate first-request failure.
 await page.locator('.status.error').waitFor();
 await click('#analyze');
 await page.locator('#dest0').waitFor();
 const sent=await page.evaluate(()=>JSON.parse(requests.at(-1).messages[1].content));
 assert.equal(sent.focusSentence,'Give up now.');assert.match(sent.context,/Stay here/);
 assert.equal(notebookReads()-start,2);
 await click('#close');await click('#extensionsMenu .galpi-open');
 await page.locator('#matches').getByText('5001개 표현').waitFor();
 assert.equal(await page.locator('.item').count(),30);
 await click('#settings');await click('#enabled');await page.locator('#level').selectOption('C1');
 await click('#apply');await page.locator('#matches').waitFor();await click('#close');
 assert.equal(JSON.parse(files.get(generalPath)).settings.enabled,false);
 assert.equal(await page.evaluate(()=>ctx.extensionSettings.galpi2.enabled),true);
 assert.equal(await page.evaluate(()=>window.saved),undefined);
 // A different server starts with an older host configuration but the synced files.
 await page.reload();await click('#extensionsMenu .galpi-open');await page.locator('#matches').waitFor();await click('#settings');
 assert.equal(await page.locator('#level').inputValue(),'C1');
 assert.equal(await page.locator('#enabled').isChecked(),false);
 await click('#close');
 const synced=JSON.parse(files.get(generalPath));
 synced.settings.langs.en.level='A2';
 synced.settings.profile='missing-on-this-device';
 files.set(generalPath,Buffer.from(JSON.stringify(synced)));
 await click('#extensionsMenu .galpi-open');await page.locator('#matches').waitFor();await click('#settings');
 assert.equal(await page.locator('#level').inputValue(),'A2');
 assert.equal(await page.locator('#profile').inputValue(),'missing-on-this-device');
 await click('#apply');await page.locator('#matches').waitFor();await click('#close');
 await click('#galpi-toggle');
 await page.waitForFunction(()=>!document.querySelector('#galpi-toggle').disabled);
 assert.equal(JSON.parse(files.get(generalPath)).settings.enabled,true);
 assert.equal(JSON.parse(files.get(generalPath)).settings.profile,'missing-on-this-device');
 assert.equal(await page.evaluate(()=>window.saved),undefined);
 assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(ctx.extensionSettings)),/give up/);
 assert.deepEqual(errors,[]);
 console.log('Mock ST passed: independent JSON preferences, migration, reload and toggles, no host writes, no idle notebook reads, gzip vocabulary roundtrip');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
