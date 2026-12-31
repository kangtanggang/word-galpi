export const languages={en:'영어',ja:'일본어',zh:'중국어'};
export const levels={
    en:['A1','A2','B1','B2','C1','C2'],
    ja:['N5','N4','N3','N2','N1'],
    zh:['HSK 1','HSK 2','HSK 3','HSK 4','HSK 5','HSK 6','HSK 7–9']
};
export const exams={en:['TOEIC','TOEFL','IELTS','TEPS','GRE'],ja:[],zh:[]};
export const selectedExams=(lang,ids=[])=>exams[lang].filter(name=>ids.includes(name));
export const situations='구어 문어 고어 격식 속어 비속어 성적표현'.split(' ');
export const types='명사 대명사 동사 형용사 부사 전치사 조사 접속사 감탄사 숙어 구동사 관용구 연어 성어 의성어 의태어 기타'.split(' ');
const tagFields={level:'난이도 태그',usage:'사용 특성 태그'};
export const tagKeys=[...Object.keys(tagFields),'exam'];

export function libraryView(input={}){
    const groups={};
    for(const id of ['level','type','usage','exam','custom']){
        const tags=input.groups?.[id];
        groups[id]=Array.isArray(tags)?[...new Set(tags.filter(t=>typeof t==='string'&&t))]:[];
    }
    return {sort:['oldest','dictionary'].includes(input.sort)?input.sort:'recent',
        star:input.star===true,tagMode:input.tagMode==='all'?'all':'any',groups};
}
export const optional={
    reading:'발음', translation:'원문 번역',literal:'구문별 해석',nuance:'뉘앙스·용법',
    relations:'유의어·반의어',pairs:'함께 쓰이는 표현',origin:'어원',family:'파생어',
    ...tagFields
};
export const languageFields={
    en:{family:'변화형·파생어',exam:'시험 관련 태그'},
    ja:{family:'활용형·파생어'}
};
export const fieldsFor=lang=>({...optional,...languageFields[lang],reading:{en:'IPA 발음',ja:'후리가나',zh:'성조 포함 병음'}[lang]});
// Keep old family preferences and past derivatives readable in every preset.
export function analysisFields(lang,base){
    const fields=fieldsFor(lang);
    if(base==='context'){
        if(lang==='zh')delete fields.family;
        else fields.family=lang==='ja'?'활용형':'변화형';
    }
    return fields;
}
const nonDetails=['translation','literal',...tagKeys];
// Old notes can still be opened and edited without requesting them again.
export const detailFields=lang=>({...(lang==='zh'?{variants:'간체·번체'}:{}),...fieldsFor(lang),extra:'추가 예문',...(lang==='ja'?{romaji:'로마자'}:{})});
export const detailKeys=lang=>Object.keys(detailFields(lang)).filter(id=>!nonDetails.includes(id));

// Combine each column independently. Reading existing preferences never writes them to disk.
const mergedFields=new Map([
    ['related','pairs'],['inflection','family'],['register','nuance'],['caution','nuance'],
    ['synonyms','relations'],['antonyms','relations'],['separable','nuance'],['polyphone','nuance']
]);
function mergedOptions(ids,lang){
    if(!Array.isArray(ids))return ids;
    const current=ids.map(id=>mergedFields.get(id)??id);
    const fields=fieldsFor(lang);
    return [...new Set(current)].filter(id=>Object.hasOwn(fields,id));
}

export function prefs(input={}) {
    const defaultSave=['reading','translation','nuance','level','usage'];
    const defaultAnalyze=[...defaultSave,'pairs','origin'];
    const langs={};
    for(const l of Object.keys(languages)){
        const opts={level:'',analyze:defaultAnalyze,save:defaultSave,exams:[...exams[l]],prompt:'',...input.langs?.[l]};
        if(Array.isArray(opts.exams)&&opts.exams.every(name=>typeof name==='string'))opts.exams=selectedExams(l,opts.exams);
        langs[l]={...opts,analyze:mergedOptions(opts.analyze,l),save:mergedOptions(opts.save,l)};
    }
    return {enabled:true,profile:'',reasoning:true,maxTokens:0,retries:0,mode:0,range:1,limit:10,study:true,auto:true,types:['front'],typing:false,studyLimit:20, ...input,langs};
}

export const maxRetries=5;
export const modes=['선택 표현','문장','문단'];
export const ranges=['문장','문단','메시지 전체'];
export function detect(t) {
    if(/[\u3040-\u30ff\uff66-\uff9f]/u.test(t))return 'ja';
    if(/\p{Script=Han}/u.test(t))return 'zh';
    return 'en';
}
