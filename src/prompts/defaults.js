import { languages } from '../domain/language.js';

// Increase the section revision when its default wording changes.
export const sections = {
    // Empty by default: the fixed rules already cover it. Copies can still fill it in.
    role: {
        title:'기본 역할', revision:2,
        text:''
    },
    translation: {
        title:'번역 원칙', revision:2, fields:['translation','literal'],
        text:'자연스러운 한국어로 옮기되 말투와 강도를 살린다. 원문에 없는 감정이나 주어를 덧붙이지 않는다.'
    },
    extraction: {
        title:'어휘 추출', revision:2,
        text:'일부만 선택해도 함께 익혀야 할 의미 단위로 묶는다. 단독으로 의미 없는 조각은 추천하지 않는다.'
    },
    meaning: {
        title:'기본 어휘 정보', revision:2,
        text:'이 문맥에서 쓰인 뜻을 사전식으로 짧게 쓴다.'
    },
    nuance: {
        title:'뉘앙스 분석', revision:2, fields:['nuance'],
        text:'같은 언어의 비슷한 표현 하나와 비교해 어감 차이를 설명한다. 번역 반복과 인물 심리 추측은 피한다.'
    },
    details: {
        title:'선택 학습 정보', revision:2, fields:['register','caution','synonyms','antonyms','pairs','related','extra','origin','family'],
        text:'부가 정보는 이 뜻에 맞는 것만 쓴다.'
    },
    tags: {
        title:'난이도와 태그', revision:2, fields:['level','usage','exam','type'],
        text:'난이도는 낱말이 아니라 표현 전체의 뜻을 기준으로 추정한다.'
    },
    en: {
        title:'영어 분석', revision:2,
        text:'목적어가 끼어든 구동사도 한 표현으로 묶는다.'
    },
    ja: {
        title:'일본어 분석', revision:2,
        text:'활용형은 사전형으로 바꾸고, 조사·보조동사와 결합한 표현은 함께 묶는다. 독음은 문맥에 맞춘다.'
    },
    zh: {
        title:'중국어 분석', revision:2,
        text:'이합사·보어·성어를 글자 단위로 쪼개지 않는다. 다음자의 독음은 문맥에 맞춘다.'
    }
};

// The original prompt placed these instructions inside specific output fields.
// Empty sections had no standalone instruction in that version.
const originalText = {
    translation:'실제 예문 전체의 자연스러운 한국어 번역',
    extraction:'숙어·구동사·관용구·일본어 활용·중국어 이합사를 인식하고, 따로 의미 없는 조각은 독립 추천하지 않는다.',
    meaning:'그 뜻을 사전식으로 짧게 쓴다.',
    nuance:'한국어 뜻이 비슷한 다른 표현과 교체했을 때 사라지는 의미·어감·용법을 구체적으로 비교. 번역 반복이나 인물의 심리 추측 금지'
};
const originalSections = Object.fromEntries(Object.entries(sections).map(([id,section]) =>
    [id,{...section,revision:1,text:originalText[id] ?? ''}]));

export function sectionsFor(base) {
    return base==='original' ? originalSections : sections;
}

export function guidance(lang, fields, edits = {}, base) {
    return Object.entries(sectionsFor(base))
        .filter(([id]) => base!=='original' || !Object.hasOwn(originalText,id))
        .filter(([id,section]) => (!Object.hasOwn(languages,id) || id === lang)
            && (!section.fields || section.fields.some(field => fields.includes(field))))
        .map(([id,section]) => edits[id]?.text ?? section.text);
}
