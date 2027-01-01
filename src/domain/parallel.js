import { keyOf, selectedLine, pairLine } from './align.js';
import { normalize } from './text.js';

const korean=/\p{Script=Hangul}/u;
const foreign=/[a-zA-Z\p{Script=Han}\u3040-\u30ff]/u;
const maxLength=100000;

// Work on plain text only. Never execute message macros, render HTML, or fetch media.
function paragraphs(raw){
    if(typeof raw!=='string'||raw.length>maxLength)return [];
    const lines=raw.replace(/\r\n?/g,'\n')
        .replace(/```[^]*?```/g,'\n')
        .replace(/<!--[^]*?-->|<(sup|small)\b[^>]*class=["']nrt-[^]*?<\/\1>/gi,'')
        .replace(/<(script|style|details|table|pre|svg)\b[^<>]*>[^]*?(?:<\/\1\s*>|$)/gi,'\n')
        .replace(/<\/?(?:br|p|div|li|h[1-6]|blockquote)\b[^<>]*>/gi,'\n')
        .replace(/<\/?[a-z][^<>\n]*>/gi,'')
        .replace(/!?\[([^\[\]\n]*)\]\([^\n()]*\)/g,'$1')
        .replace(/\*+|__|\{\{[^{}]*\}\}/g,'')
        .split('\n');
    const out=[];
    let group=0;
    for(const line of lines){
        const text=normalize(line.replace(/^\s*(?:#{1,6}|>|[-+] |\d+\. )\s*/,''));
        if(!text){group++;continue;}
        const key=keyOf(text);
        if(key)out.push({text,key,group});
        if(out.length>2000)return [];
    }
    return out;
}

const isSource=b=>foreign.test(b.text)&&!korean.test(b.text);
const join=blocks=>blocks.map(b=>b.text).join('\n');
function sentenceMatch(translated,original,selected){
    if(!original||!selected||original.length+translated.length>8000||typeof Intl.Segmenter!=='function')return '';
    const segmenter=new Intl.Segmenter('en',{granularity:'sentence'});
    const split=s=>Array.from(segmenter.segment(s),p=>normalize(p.segment));
    const a=split(translated),b=split(original);
    const index=a.indexOf(normalize(selected));
    return index>=0&&a.lastIndexOf(a[index])===index&&a.length===b.length?b[index]:'';
}

export function matchParagraph({message,paragraph,sentence,original,display},hint=''){
    const selected=normalize(paragraph);
    const visible=paragraphs(message);
    const stored=paragraphs(original);
    const other=display===message||display===original?[]:paragraphs(display);
    const candidates=[stored,other,visible];
    const complete=candidates.find(list=>list.length&&list.every(isSource));
    const source=complete??candidates.find(list=>list.some(isSource))?.filter(isSource)??[];
    const messageText=join(source);
    const hinted=paragraphs(hint);
    let matched=hinted.length&&hinted.every(isSource)?join(hinted):'';
    let guess=false;
    // Prefer stored translations over the rendered copy, which may include unfolded originals.
    for(const blocks of [other,stored,visible]){
        if(matched||!source.length)break;
        const translated=blocks.filter(b=>korean.test(b.text));
        if(!translated.length||(!complete&&source.length===1&&translated.length>1))continue;
        const hit=selectedLine(translated,selected);
        if(!hit)continue;
        const pair=pairLine(translated,source,hit.line);
        if(pair){
            matched=join(pair.lines);
            guess=hit.guess||pair.guess;
        }
        break;
    }
    return {paragraph:matched,sentence:guess?'':sentenceMatch(selected,matched,sentence),message:messageText,guess};
}
