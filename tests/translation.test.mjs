import test from 'node:test';
import assert from 'node:assert/strict';
import { matchParagraph, matchTranslation } from '../src/domain/parallel.js';
import { prefs } from '../src/domain/language.js';
import { validateSource } from '../src/analysis/translation.js';
import { parseResults, buildPrompt } from '../src/analysis/model.js';

const sentence='선배가 커피를 사줬다.';
const source='前辈请我喝了咖啡。';
const message='역에 도착했다.\n\n'+sentence;
const original='我到了车站。\n\n'+source;
const selection={message,paragraph:sentence,sentence,original};

test('paragraph pairing accepts raw, Markdown, rendered and interleaved sources',()=>{
    for(const data of [
        selection,
        {...selection,original:'*我到了车站。*\n\n**前辈请我喝了咖啡。**'},
        {...selection,original:message,display:'<p>我到了车站。</p><p>'+source+'</p>'},
        {...selection,original:null,message:'역에 도착했다.\n我到了车站。\n'+sentence+'\n'+source},
        {...selection,message:message+'\n'+source,display:message}
    ]){
        const result=matchParagraph(data);
        assert.equal(result.paragraph,source);
        assert.equal(result.sentence,source);
        assert.doesNotMatch(result.paragraph,/车站/);
    }
});

test('uncertain, missing or oversized sources never silently expand to the whole message',()=>{
    for(const data of [
        {...selection,message:sentence},
        {...selection,message:sentence+'\n'+sentence},
        {...selection,original:message},
        {...selection,original:'a'.repeat(100001)},
        {...selection,original:undefined}
    ])assert.equal(matchParagraph(data).paragraph,'');
    assert.equal(matchParagraph({...selection,original:null},source).paragraph,source);
    assert.equal(matchParagraph({...selection,original:null},sentence).paragraph,'');
    const many=Array.from({length:800},(_,i)=>'문단'+i);
    assert.equal(matchParagraph({paragraph:many[0],message:many.join('\n'),original:'word\n'.repeat(799)}).paragraph,'');
});

test('sentence candidates stay inside the paired paragraph and require an unambiguous index',()=>{
    const paragraph='기다렸다. '+sentence;
    const data={paragraph,message:paragraph,sentence,original:'我等了一会儿。'+source};
    assert.equal(matchParagraph(data).sentence,source);
    assert.equal(matchParagraph({...data,original:source}).sentence,'');
});

test('reverse lookup uses the same dialogue boundaries on both sides',()=>{
    const paragraph='그가 말했다. “여기 봐! 빨리 적어!”';
    const original='他说：“你看看！快记下来！”';
    const pair=matchParagraph({paragraph,message:paragraph,original,sentence:'여기 봐!'});
    assert.equal(pair.sentence,'你看看！');
    assert.equal(pair.paragraph,original);
});

const req={lang:'zh',mode:0,translated:sentence,focus:'커피',context:source,scope:source,limit:1};
const opts={...prefs().langs.zh,level:'HSK 5'};
const coffee={primary:true,term:'咖啡',form:'咖啡',sentence:source,meaning:'커피',level:'HSK 1',reading:'kāfēi'};
const parse=(items,changes={})=>parseResults(JSON.stringify({items}),{...req,...changes},opts);

test('both presets send only reviewed translation and source, with explicit no-match handling',()=>{
    validateSource(req);
    for(const base of ['original',undefined]){
        const [system,user]=buildPrompt(req,{...opts,base});
        assert.match(system.content,/Reverse lookup/);
        assert.match(system.content,/\{"items":\[\]\}/);
        assert.deepEqual(JSON.parse(user.content),{focus:'커피',translated:sentence,context:source});
    }
    assert.throws(()=>validateSource({...req,focus:'우유'}));
    assert.throws(()=>validateSource({...req,scope:'우유',context:'우유'}));
    assert.throws(()=>validateSource({...req,context:'elsewhere'}));
    assert.throws(()=>parse([]),/대응하는 원문/);
    assert.throws(()=>parse([{...coffee,primary:false}]));
    assert.throws(()=>parse([{...coffee,form:'茶'}]));
    assert.throws(()=>parse([{...coffee,term:'커피'}]));
    assert.throws(()=>parse([{...coffee,term:'车站',form:'车站',sentence:'我到了车站。'}],{context:original}));
    const [r]=parse([coffee]);
    assert.equal(r.term,'咖啡');assert.equal(r.reading,'kāfēi');
    assert.equal(r.sentence,source);assert.equal(r.translated,undefined);
});

test('translation lookup supports discontinuous forms, components and scoped recommendations',()=>{
    const buy={...coffee,term:'请…喝',form:'请…喝',meaning:'대접하다'};
    const part={...coffee,term:'喝',form:'喝',meaning:'마시다'};
    const station={...coffee,term:'车站',form:'车站',sentence:'我到了车站。',primary:false,level:'HSK 6'};
    const items=[station,part,buy];
    const request={context:original,scope:original,focus:'사줬다'};
    for(const mode of [0,1,2]){
        const rows=parse(items,{...request,mode});
        assert.deepEqual(rows.map(r=>r.term),mode===2?['请…喝','喝','车站']:['请…喝','喝']);
        assert.equal(rows[1].componentOf,'请…喝');
    }
    assert.throws(()=>parse([{...buy,form:'喝…请'}],request));
});

test('split narration and dialogue share only their original line',()=>{
    const line='He smiled softly and said, “I missed you.”';
    const parts=['그는 부드럽게 미소 지으며 말했다.','“보고 싶었어.”'];
    for(const sep of ['\n','\n\n'])for(const paragraph of parts){
        const display=parts.join(sep);
        for(const [message,original] of [[display,line],['비가 왔다.\n\n'+display+'\n\n그는 떠났다.','It rained.\n\n'+line+'\n\nHe left.']]){
            const result=matchParagraph({message,paragraph,original,display:message,sentence:paragraph});
            assert.equal(result.paragraph,line);
            assert.equal(result.guess,true);
            assert.equal(result.sentence,'');
        }
    }
});

test('stored translation tolerates display edits but not an isolated unfolded original',()=>{
    const paragraph='선배가 커피를 사줬다! (주석)';
    const hit=matchParagraph({message:paragraph,display:message,original,paragraph});
    assert.equal(hit.paragraph,source);
    assert.equal(hit.guess,true);
    assert.equal(matchParagraph({paragraph:sentence,message:message+'\n'+source}).paragraph,'');
});

const first='她轻声回答，声音里透着一丝笑意';
const second='随后又低下头继续看书。';
const whole=first+'，'+second;
const guide='그녀는 조용히 대답했다. 목소리에는 웃음기가 묻어났다. 이윽고 다시 고개를 숙이고 책을 읽었다.';
const direct={lang:'zh',focus:'笑意',scope:'笑意',context:whole,sentence:whole,mode:0,exampleGuide:guide};
const short={term:'笑意',form:'笑意',meaning:'웃음기',sentence:'声音里透着一丝笑意',primary:true,translation:'목소리에는 웃음기가 묻어났다.'};

test('source lookup limits Korean guidance to the matching paragraph or sentence',()=>{
    const original=source+'\n\n'+whole,display=sentence+'\n\n'+guide;
    for(const data of [{original,display,message:whole},{original:display,display:original,message:whole},
        {original,display,message:display+'\n'+whole},{message:sentence+'\n'+source+'\n'+guide+'\n'+whole}]){
        const match=matchTranslation({...data,paragraph:whole,sentence:whole});
        assert.deepEqual(match,{sentence:guide,paragraph:guide});
    }
    const paragraph='我等了一会儿。'+source,translated='잠시 기다렸다. '+sentence;
    assert.deepEqual(matchTranslation({message:paragraph,display:translated,paragraph,sentence:source}),
        {sentence,paragraph:translated});
    assert.equal(matchTranslation({message:paragraph,display:guide,paragraph,sentence:source}).sentence,'');
    for(const data of [{message:whole},{original:whole+'\n'+whole,display:guide+'\n'+sentence},
        {message:whole,display:guide+'\n'+sentence},{message:whole,display:'한'.repeat(100001)}]){
        assert.equal(matchTranslation({...data,paragraph:whole,sentence:whole}),null);
    }
});

test('all presets use Korean as a guide without reversing the source selection',()=>{
    for(const base of [undefined,'original','context']){
        const options={...opts,base,analyze:['translation','literal'],edits:{translation:{text:'번역 사용자 지침'}}};
        const [system,user]=buildPrompt(direct,options);
        assert.deepEqual(JSON.parse(user.content),{focus:'笑意',context:whole,exampleGuide:guide});
        assert.match(system.content,/번역 사용자 지침/);
        assert.match(system.content,/contiguous span/);
        assert.doesNotMatch(system.content,/Reverse lookup/);
        assert.doesNotMatch(buildPrompt({...direct,exampleGuide:''},options).map(m=>m.content).join(''),/exampleGuide|contiguous span/);
        const reverse={...direct,focus:'웃음기',scope:whole,translated:'목소리에는 웃음기가 묻어났다.',sentence:undefined};
        const [sys,data]=buildPrompt(reverse,options);
        assert.match(sys.content,/Reverse lookup/);
        assert.match(sys.content,/contiguous span/);
        assert.equal(JSON.parse(data.content).exampleGuide,undefined);
        for(const r of [direct,reverse]){
            const read=item=>parseResults(JSON.stringify({items:[item]}),r,options)[0];
            assert.equal(read(short).sentence,short.sentence);
            assert.equal(read(short).translation,short.translation);
            assert.equal(read({...short,sentence:whole}).sentence,whole);
            for(const sentence of ['声音里透着一丝笑意。','她轻声回答，笑意','笑意，继续看书。',second]){
                assert.throws(()=>read({...short,sentence}));
            }
        }
    }
});

test('guided sentence recommendations stay with the excerpt, paragraph items can each use their own',()=>{
    const items=[short,{primary:false,term:'看书',form:'看书',meaning:'독서하다',sentence:second,level:'HSK 6'}];
    const get=mode=>parseResults(JSON.stringify({items}),{...direct,mode,scope:whole,limit:3},opts);
    assert.deepEqual(get(1).map(r=>r.sentence),[short.sentence]);
    assert.deepEqual(get(2).map(r=>r.sentence),[short.sentence,second]);
});
