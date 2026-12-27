export const languages={en:'영어',ja:'일본어',zh:'중국어'};
export const levels={
    en:['A1','A2','B1','B2','C1','C2'],
    ja:['N5','N4','N3','N2','N1'],
    zh:['HSK 1','HSK 2','HSK 3','HSK 4','HSK 5','HSK 6','HSK 7–9']
};
export const exams={en:['TOEIC','TOEFL','IELTS','TEPS','GRE','수능'],ja:['JLPT','JPT','EJU'],zh:['HSK','HSKK','BCT']};
export const situations='일상회화 문어체 격식체 감정묘사 행동묘사 외모묘사 대화 연애 갈등 전투 판타지 고어 속어 비속어 성적표현'.split(' ');
export const types='명사 대명사 동사 형용사 부사 전치사 조사 접속사 감탄사 숙어 구동사 관용구 연어 성어 의성어 의태어 기타'.split(' ');
export const optional={
    reading:'발음', translation:'원문 번역',literal:'직역',nuance:'어휘의 뉘앙스',register:'격식·말투',caution:'사용 시 주의점',
    synonyms:'유의어',antonyms:'반의어',pairs:'연어',related:'관련 표현',extra:'추가 예문',origin:'어원',family:'파생어',
    level:'난이도 태그',type:'어휘 유형 태그',usage:'사용 상황 태그',exam:'시험 관련 태그'
};
export const languageFields={
    en:{inflection:'변화형',count:'가산성'},
    ja:{romaji:'로마자',inflection:'활용형',transitivity:'자동사·타동사',honorific:'경어'},
    zh:{variants:'간체·번체',classifier:'양사',separable:'이합사',polyphone:'다른 독음'}
};
export const fieldsFor=lang=>({...optional,...languageFields[lang],reading:{en:'IPA 발음',ja:'후리가나',zh:'성조 포함 병음'}[lang]});
export const kinds={front:'플래시카드',back:'역방향',gap:'원문 빈칸'};
export const normalize=s=>String(s??'').replace(/\s+/g,' ').trim();
export const key=s=>normalize(s).normalize('NFKC').toLowerCase().replaceAll('’',"'");
export const wordKey=w=>w.lang+'|'+key(w.term);
export const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');
export const unique=arr=>[...new Set(arr.filter(Boolean))];
export const splitTags=s=>unique(s.split(/[,，\n#]+/).map(t=>normalize(t).slice(0,40)));
export const tagsOf=w=>unique([...w.auto,...w.tags]);
export const allCards=w=>w.senses.flatMap(s=>s.cards);
export const detailKeys=lang=>Object.keys(fieldsFor(lang)).filter(id=>!['translation','literal','level','type','usage','exam'].includes(id));

export function prefs(input={}) {
    const defaults=['reading','translation','nuance','register','caution','level','type','usage'];
    const langs={};
    for(const l of Object.keys(languages))langs[l]={level:'',analyze:[...defaults],save:[...defaults],exams:[...exams[l]],prompt:'',...input.langs?.[l]};
    return {enabled:true,profile:'',mode:0,range:1,limit:10,study:true,auto:true,types:['front'],typing:false, ...input,langs};
}

export function addCards(sense,wanted) {
    let n=0;
    for(const type of wanted){
        if(!Object.hasOwn(kinds,type))continue;
        const examples=type==='gap'?sense.examples.filter(ex=>blank(ex)!==null):[null];
        for(const ex of examples){
            const ref=ex?.id||'';
            if(sense.cards.some(card=>card.type===type&&card.ref===ref))continue;
            sense.cards.push({type,ref,due:0,interval:0});
            n++;
        }
    }
    return n;
}
export function blank(ex) {
    if(!ex?.form || !ex.sentence)return null;
    let pos=0,out='';
    for(const part of ex.form.split(/\s*(?:…|\.{3})\s*/u).filter(Boolean)){
        const i=ex.sentence.toLowerCase().indexOf(part.toLowerCase(),pos);
        if(i<0)return null;
        out+=ex.sentence.slice(pos,i)+'_____';
        pos=i+part.length;
    }
    return pos?out+ex.sentence.slice(pos):null;
}
export function makeWord(row) {
    return {id:uid(),term:row.term,lang:row.lang,star:false,added:Date.now(),tags:[],auto:[],senses:[]};
}
export function appendRow(w,row,destination,settings,keep,tags=[]) {
    let sense=w.senses.find(s=>s.id===destination);
    if(!sense && destination!=='new')throw Error('저장할 뜻을 선택하세요.');
    if(!sense){
        sense={id:uid(),meaning:row.meaning,pos:row.pos,examples:[],cards:[]};
        for(const id of detailKeys(w.lang))if(keep.includes(id)&&row[id])sense[id]=row[id];
        w.senses.push(sense);
    }
    if(!sense.examples.some(x=>key(x.sentence)===key(row.sentence)&&key(x.form)===key(row.form))){
        sense.examples.push({id:uid(),form:row.form,sentence:row.sentence,source:row.source||'',
            translation:keep.includes('translation')?row.translation||'':'',literal:keep.includes('literal')?row.literal||'':''});
    }
    const auto=['level','type','exam','usage'].filter(id=>keep.includes(id)).flatMap(id=>row[id]||[]);
    w.auto=unique([...w.auto,...auto]);
    w.tags=unique([...w.tags,...tags]);
    if(settings.study&&settings.auto)addCards(sense,settings.types);
    return sense;
}
export function grade(card,score,now=Date.now()) {
    const d=card.interval||0;
    const days=[0,Math.max(0.5,d*1.2),Math.max(1,d*2.5),Math.max(4,d*3.5)][score];
    const interval=Math.min(365,Math.round(days*10)/10);
    return {...card,interval,due:now+(interval?interval*86400000:600000)};
}
export function legacy(cards) {
    const words=new Map();
    for(const c of cards){
        if(typeof c.term!=='string'||!c.term.trim()||typeof c.meaning!=='string'||!c.meaning.trim()||typeof c.sentence!=='string')throw Error('이전 백업에 잘못된 항목이 있어요.');
        const row={...c,lang:'en',pos:c.form||'기타',form:c.term,pairs:c.chunk||''};
        const k=wordKey(row);
        const w=words.get(k)||makeWord(row);
        const dest=w.senses.find(s=>key(s.meaning)===key(row.meaning))?.id||'new';
        const s=appendRow(w,row,dest,prefs(),['translation','nuance','pairs']);
        s.cards[0].due=Number(c.due)||0;
        s.cards[0].interval=[0,1,3,7,14,30,60][c.level]||0;
        words.set(k,w);
    }
    return [...words.values()];
}
export function validateWord(w) {
    const str=v=>typeof v==='string';
    const validId=v=>str(v)&&/^[a-z0-9-]{3,80}$/.test(v);
    const list=v=>Array.isArray(v)&&v.every(str);
    const invalid=()=>{throw Error('단어 데이터의 형식이 잘못됐어요. 원본을 확인하세요.');};
    if(!validId(w?.id)||!Object.hasOwn(languages,w.lang)||!str(w.term)||!key(w.term)||!list(w.tags)||!list(w.auto)
        ||!Array.isArray(w.senses)||!w.senses.length||!Number.isFinite(w.added)) invalid();
    for(const s of w.senses){
        if(!validId(s?.id)||!str(s.meaning)||!key(s.meaning)||!str(s.pos)||!Array.isArray(s.cards)||!Array.isArray(s.examples))invalid();
        for(const ex of s.examples)if(!validId(ex?.id)||![ex.form,ex.sentence,ex.translation,ex.literal,ex.source].every(str))invalid();
        for(const card of s.cards)if(!Object.hasOwn(kinds,card.type)||!Number.isFinite(card.due)||!Number.isFinite(card.interval)
            ||(card.type==='gap'&&!s.examples.some(ex=>ex.id===card.ref&&blank(ex)!==null)))invalid();
        for(const id of detailKeys(w.lang))if(s[id]!=null&&!str(s[id]))invalid();
    }
    return w;
}
