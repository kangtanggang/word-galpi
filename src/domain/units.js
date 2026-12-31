import { wordKey } from './text.js';

// Locate actual source spans. A selection can start or end inside a word, and
// the text between two pieces of a discontinuous expression is not part of it.
function containsParts(sentence,parts,start=0,index=0){
    for(let j=index;j<parts.length;j++){
        const part=parts[j];
        const at=sentence.indexOf(part,start);
        if(at<0)return false;
        start=at+part.length;
    }
    return true;
}

function touches(text,focus,sentence,parts){
    if(!focus)return false;
    for(let pos=text.indexOf(sentence);pos>=0;pos=text.indexOf(sentence,pos+1)){
        const end=pos+sentence.length;
        for(let i=text.indexOf(focus,Math.max(0,pos-focus.length+1));i>=0&&i<end;i=text.indexOf(focus,i+1)){
            let start=0;
            for(let j=0;j<parts.length;j++){
                const part=parts[j];
                const at=sentence.indexOf(part,Math.max(start,i-pos-part.length+1));
                if(at>=0&&pos+at<i+focus.length&&containsParts(sentence,parts,at+part.length,j+1))return true;
                start=sentence.indexOf(part,start)+part.length;
            }
        }
    }
    return false;
}

function componentOf(unit,whole){
    if(unit.sentence!==whole.sentence||unit.parts.length!==1)return false;
    const [part]=unit.parts;
    return whole.parts.some(piece=>{
        if(piece===part)return whole.parts.length>1;
        if(!piece.includes(part))return false;
        if(unit.row.lang!=='en')return true;
        return (' '+piece+' ').includes(' '+part+' ');
    });
}

export function selectUnits(candidates,{text,focus,scope,limit,levels,level,sourceScope,sentenceOnly}){
    const translated=sourceScope!==undefined;
    const valid=candidates.filter(item=>{
        if(!containsParts(item.sentence,item.parts))return false;
        if(translated&&!sourceScope.includes(item.sentence))return false;
        item.direct=translated?item.primary:touches(text,focus,item.sentence,item.parts);
        return true;
    });
    const direct=valid.filter(item=>item.direct);
    if(!direct.length){
        const message=translated?'번역문에 대응하는 원문 표현을 찾지 못했어요. 선택한 부분과 원문 범위를 확인해 주세요.':'선택한 부분과 겹치는 원문 표현을 찾지 못했어요. 범위와 모델 응답을 확인해 주세요.';
        throw Object.assign(Error(message),{code:'noMatch'});
    }
    const selected=[],components=[],suggestions=[];
    for(const item of valid){
        const {row,parts}=item;
        const parent=direct.find(whole=>componentOf(item,whole));
        row.primary=item.direct||!!parent;
        if(parent){
            row.componentOf=parent.row.term;
            components.push(row);
        }else if(item.direct)selected.push(row);
        else if(scope&&containsParts(scope,parts)&&(!translated||!sentenceOnly||direct.some(d=>d.sentence===item.sentence))){
            const rank=levels.indexOf(item.level);
            if(rank<0||rank>levels.indexOf(level))suggestions.push(row);
        }
    }
    // A recommendation must never displace a selected word with the same key.
    const seen=new Set();
    function first(row){
        const id=wordKey(row);
        if(seen.has(id))return false;
        seen.add(id);
        return true;
    }
    return [...selected.filter(first),...components.filter(first),...suggestions.filter(first).slice(0,limit||suggestions.length)];
}
