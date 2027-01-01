// A sentence cut from a longer quotation can inherit only one of its delimiters.
const pairs=new Map(['「」','『』','“”','‘’','«»','〈〉','《》','【】','（）','()','[]','""',"''"].map(pair=>[pair[0],pair[1]]));
const closing=new Set(pairs.values());

function apostrophe(text,i,expected){
    const before=text[i-1]||'',after=text[i+1]||'';
    if(/[\p{Script=Latin}\d]/u.test(before)&&/[\p{Script=Latin}\d]/u.test(after))return true;
    // Preserve common elisions and possessives rather than guessing at a quote.
    if((!i||/\s/u.test(before))&&/^(?:tis|twas|til|cause|em|round|bout|n|\d{2}s?)\b/i.test(text.slice(i+1)))return true;
    return /[sS]/.test(before)&&expected!==text[i]&&(!after||/\s/u.test(after));
}

function unpaired(text){
    const stack=[],loose=new Set();
    for(let i=0;i<text.length;i++){
        const c=text[i];
        if(!pairs.has(c)&&!closing.has(c))continue;
        if((c==="'"||c==='’')&&apostrophe(text,i,stack.at(-1)?.end))continue;
        if(stack.at(-1)?.end===c)stack.pop();
        else if((c==='"'||c==="'")&&/\d/.test(text[i-1]))continue;
        else if(pairs.has(c))stack.push({start:i,end:pairs.get(c)});
        else loose.add(i);
    }
    for(const {start} of stack)loose.add(start);
    return loose;
}

export function trimExcerpt(text){
    if(!text||(!pairs.has(text[0])&&!closing.has(text.at(-1))))return text;
    const loose=unpaired(text);
    let left=0,right=text.length;
    while(left<right&&(loose.has(left)||/\s/u.test(text[left])))left++;
    while(left<right&&(loose.has(right-1)||/\s/u.test(text[right-1])))right--;
    return text.slice(left,right)||text;
}

// A browser sentence may start in the narration and end inside dialogue.
// Keep quoted words and complete quotations intact. Offsets refer to the original paragraph.
const speech=/[「」『』“”‘’«»"']/u;
export function sentenceParts(text){
    if(typeof Intl.Segmenter!=='function')return [{start:0,text}];
    const parts=[];
    const segments=new Intl.Segmenter('en',{granularity:'sentence'}).segment(text);
    let index=0;
    for(const item of segments){
        let end=item.index+item.segment.length;
        // ICU sometimes attaches the next opening mark to the previous sentence (！」「).
        if(end<text.length){
            while(end>index&&/[「『“‘«]/u.test(text[end-1]))end--;
        }
        const segment=text.slice(index,end);
        let from=0;
        function add(end){
            const raw=segment.slice(from,end);
            const value=raw.trim();
            if(value)parts.push({start:index+from+raw.indexOf(value),text:value});
        }
        if(speech.test(segment)){
            const loose=unpaired(segment);
            for(let i=0;i<segment.length;i++){
                if(!loose.has(i)||!speech.test(segment[i]))continue;
                // Leave dialogue-introducing punctuation out of a detached lead-in.
                const lead=segment.slice(from,i).trimEnd();
                add(/[:：,，]$/u.test(lead)?from+lead.length-1:i);
                from=i+1;
            }
        }
        add(segment.length);
        index=end;
    }
    return parts;
}

export function sentenceAt(paragraph,offset,term){
    const end=offset+term.length;
    const hits=sentenceParts(paragraph).filter(p=>p.start<end&&p.start+p.text.length>offset);
    if(!hits.length)return term;
    // A drag across a quote or multiple sentences must retain the entire selection.
    const last=hits.at(-1);
    return paragraph.slice(Math.min(offset,hits[0].start),Math.max(end,last.start+last.text.length));
}
