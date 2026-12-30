export const themes={grid:'모눈 노트',lined:'줄 공책',card:'단어 카드',night:'밤'};
export const themeChoice=id=>typeof id==='string'&&Object.hasOwn(themes,id)?id:'grid';
