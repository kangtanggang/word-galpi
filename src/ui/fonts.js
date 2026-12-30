import { bundledFonts, fontStack } from '../domain/fonts.js';

const registered=new Set();

// The browser downloads a registered face only when text on screen uses it.
function register(id){
    if(!bundledFonts[id]||registered.has(id))return;
    registered.add(id);
    const {family,files}=bundledFonts[id];
    for(const [file,weight] of Object.entries(files)){
        const url=new URL('../../fonts/'+file+'.woff2',import.meta.url).href;
        document.fonts.add(new FontFace(family,'url("'+url+'") format("woff2")',{weight,display:'swap'}));
    }
}

export function useFont(lang,id){
    register(id);
    return fontStack(lang,id,getComputedStyle(document.body).fontFamily);
}
