// A sentence cut from a longer quotation can inherit only one of its delimiters.
const pairs=new Map(['「」','『』','“”','‘’','«»','〈〉','《》','【】','（）','()','[]','""',"''"].map(pair=>[pair[0],pair[1]]));
const closing=new Set(pairs.values());

function apostrophe(text,i,expected){
    const before=text[i-1]||'',after=text[i+1]||'';
    if(/[\p{L}\p{N}]/u.test(before)&&/[\p{L}\p{N}]/u.test(after))return true;
    // Preserve common elisions and possessives rather than guessing at a quote.
    if(!i&&/^(?:tis|twas|til|cause|em|round|bout|n|\d{2}s?)\b/i.test(text.slice(1)))return true;
    return /[sS]/.test(before)&&expected!==text[i]&&(!after||/\s/u.test(after));
}

export function trimExcerpt(text){
    if(!text||(!pairs.has(text[0])&&!closing.has(text.at(-1))))return text;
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
    let left=0,right=text.length;
    while(left<right&&(loose.has(left)||/\s/u.test(text[left])))left++;
    while(left<right&&(loose.has(right-1)||/\s/u.test(text[right-1])))right--;
    return text.slice(left,right)||text;
}
