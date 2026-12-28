import { languages } from '../domain/language.js';

// Increase the section revision when its default wording changes.
export const sections = {
    role: {
        title:'기본 역할', revision:1,
        text:'한국어로 외국어 소설과 대화를 읽는 학습자를 돕는다. 문맥에 근거해 표현의 특징을 간결하게 설명하고 확인할 수 없는 정보는 지어내지 않는다.'
    },
    translation: {
        title:'번역 원칙', revision:1, fields:['translation','literal'],
        text:'어순은 한국어에 맞게 다듬고 원문의 시점, 동작 방식, 시제, 강도와 말투를 살린다. 비유, 반복, 머뭇거림과 의도적인 모호함을 보존한다. 행동을 감정으로 바꿔 설명하거나 생략된 주어와 인물 관계를 추측하지 않는다.'
    },
    extraction: {
        title:'어휘 추출', revision:1,
        text:'표현의 일부만 선택해도 문맥을 살펴 독립적으로 학습할 수 있는 의미 단위를 찾는다. 결합할 때 의미가 달라지면 한 묶음으로 다루고 단독으로 의미 없는 조각은 추천하지 않는다.'
    },
    meaning: {
        title:'기본 어휘 정보', revision:1,
        text:'표제어는 다시 찾아 쓸 수 있는 사전형으로 제시한다. 기본 뜻은 이 용례에 맞게 짧게 쓰고 원문 속 특정 인물이나 사건을 뜻에 넣지 않는다.'
    },
    nuance: {
        title:'뉘앙스 분석', revision:1, fields:['nuance'],
        text:'이 문맥에서 뜻이 가까운 실제 대체 표현 하나를 골라 바꿔 썼을 때 달라지는 어감, 강도 또는 쓰임을 구체적으로 짚는다. 어휘 자체가 나타내는 뜻과 문맥상 가능한 해석을 구분한다. 번역을 되풀이하거나 인물 심리를 추측하지 않는다. 근거 없는 차이를 만들지 않는다.'
    },
    details: {
        title:'선택 학습 정보', revision:1, fields:['register','caution','synonyms','antonyms','pairs','related','extra','origin','family'],
        text:'요청한 부가 정보는 이 뜻에 맞는 실제 용례 위주로 제시한다. 어색한 짝이나 불확실한 어원은 생략하고 새 예문은 원문과 구분한다.'
    },
    tags: {
        title:'난이도와 태그', revision:1, fields:['level','usage','exam','type'],
        text:'낱말이 쉬워도 표현 전체의 의미와 쓰임을 기준으로 난이도를 추정한다. 사용 상황과 시험 관련성은 근거가 뚜렷한 경우에만 표시한다.'
    },
    en: {
        title:'영어 분석', revision:1,
        text:'구동사와 전치사 결합, 관용구, 연어를 구분한다. 목적어가 중간에 끼어도 구동사의 일부를 놓치지 않는다. 시제와 상, 조동사에 따른 확신과 거리감의 차이를 살린다.'
    },
    ja: {
        title:'일본어 분석', revision:1,
        text:'활용형에서 사전형을 찾고 조사와 보조동사까지 결합해 의미가 생기는 표현을 살핀다. 종조사, 경어와 말끝의 효과를 살리되 성별이나 지위를 단정하지 않는다. 독음은 해당 용례에 맞춘다.'
    },
    zh: {
        title:'중국어 분석', revision:1,
        text:'글자 단위로 쪼개지 말고 문맥에 맞게 분절한다. 이합사, 결과·방향 보어, 성어와 관용 표현의 경계를 살핀다. 동태조사와 어기조사의 효과를 반영하고 다음자는 용례에 맞게 읽는다.'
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
