import { languages } from './language.js';

export const fontLanguages={ko:'한국어',...languages};

// Every bundled file has its license in fonts/licenses. See docs/FONTS.md before adding one.
export const bundledFonts={
    'gowun-dodum':{family:'Galpi Gowun Dodum',files:{'gowun-dodum':'400'}},
    'gowun-batang':{family:'Galpi Gowun Batang',files:{'gowun-batang-400':'400','gowun-batang-700':'700'}},
    literata:{family:'Galpi Literata',files:{literata:'400 700'}},
    'noto-sans':{family:'Galpi Noto Sans',files:{'noto-sans':'400 700'}},
    'noto-serif-jp':{family:'Galpi Noto Serif JP',files:{'noto-serif-jp':'400 700'}},
    'noto-serif-sc':{family:'Galpi Noto Serif SC',files:{'noto-serif-sc':'400 700'}}
};
export const fontOptions={
    ko:{default:'기본','gowun-dodum':'고운돋움','gowun-batang':'고운바탕',host:'실리태번 글꼴'},
    en:{default:'기본',literata:'Literata','noto-sans':'Noto Sans',host:'실리태번 글꼴'},
    ja:{default:'기본','noto-serif-jp':'Noto Serif',sans:'고딕',host:'실리태번 글꼴'},
    zh:{default:'기본','noto-serif-sc':'Noto Serif',sans:'고딕',host:'실리태번 글꼴'}
};

// Device fonts cover the default choice and any character missing from another font.
const stacks={
    ko:{default:'"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif'},
    en:{default:'Georgia,"Times New Roman",serif'},
    ja:{default:'"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP",serif',
        sans:'"Yu Gothic","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif'},
    zh:{default:'"Songti SC","Noto Serif SC","Noto Serif CJK SC",SimSun,serif',
        sans:'"Microsoft YaHei","PingFang SC","Noto Sans SC","Noto Sans CJK SC",sans-serif'}
};

export function fontChoices(input){
    return Object.fromEntries(Object.entries(fontOptions).map(([lang,choices])=>{
        const id=input?.[lang];
        return [lang,typeof id==='string'&&Object.hasOwn(choices,id)?id:'default'];
    }));
}

export function fontStack(lang,id,hostFont=''){
    const base=stacks[lang][id]??stacks[lang].default;
    const first=id==='host'?hostFont:bundledFonts[id]&&'"'+bundledFonts[id].family+'"';
    return first?first+','+base:base;
}
