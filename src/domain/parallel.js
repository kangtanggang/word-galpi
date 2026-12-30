import { alignParagraphs } from './align.js';
import { normalize } from './text.js';

const korean=/\p{Script=Hangul}/u;
const foreign=/[a-zA-Z\p{Script=Han}\u3040-\u30ff]/u;
const maxLength=100000;

// Work on plain text only. Never execute message macros, render HTML, or fetch media.
function paragraphs(raw){
    if(typeof raw!=='string'||raw.length>maxLength)return [];
    const lines=raw.replace(/\r\n?/g,'\n')
        .replace(/```[^]*?```/g,'\n')
        .replace(/<(script|style|details|table|pre|svg)\b[^<>]*>[^]*?(?:<\/\1\s*>|$)/gi,'\n')
        .replace(/<\/?(?:br|p|div|li|h[1-6]|blockquote)\b[^<>]*>/gi,'\n')
        .replace(/<\/?[a-z][^<>\n]*>/gi,'')
        .replace(/!?\[([^\[\]\n]*)\]\([^\n()]*\)/g,'$1')
        .replace(/\*+|__|\{\{[^{}]*\}\}/g,'')
        .split('\n');
    const out=[];
    for(const line of lines){
        const text=normalize(line.replace(/^\s*(?:#{1,6}|>|[-+] |\d+\. )\s*/,''));
        if(!text)continue;
        const kind=/^\s*#/.test(line)?'h':/^\s*>/.test(line)?'quote':/^\s*(?:[-+] |\d+\. )/.test(line)?'li':'p';
        out.push({text,kind});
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
    // An interleaved display may contain one source block and many translated
    // blocks. Do not mistake a single unfolded block for the entire original.
    const source=candidates.find(list=>list.length&&list.every(isSource))
        ??candidates.find(list=>list.some(isSource))?.filter(isSource)??[];
    const messageText=join(source);
    const hinted=paragraphs(hint);
    let matched=hinted.length&&hinted.every(isSource)?join(hinted):'';
    for(const blocks of [visible,other,stored]){
        if(matched||!source.length)break;
        const translated=blocks.filter(b=>korean.test(b.text));
        const index=translated.findIndex(b=>b.text===selected);
        if(index<0||translated.some((b,i)=>i!==index&&b.text===selected))continue;
        if(Math.min(translated.length,source.length)===1&&translated.length!==source.length)continue;
        const indexes=alignParagraphs(translated,source)[index];
        if(indexes?.length&&!(indexes.length===source.length&&source.length>1)){
            matched=join(indexes.map(i=>source[i]));
        }
        break;
    }
    return {paragraph:matched,sentence:sentenceMatch(selected,matched,sentence),message:messageText};
}
