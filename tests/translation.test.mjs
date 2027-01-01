import test from 'node:test';
import assert from 'node:assert/strict';
import { matchParagraph } from '../src/domain/parallel.js';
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
