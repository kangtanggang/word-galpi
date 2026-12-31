// Shared field contracts. The context preset overrides selected fields. The caller sends only enabled fields.
import { levels, situations } from '../domain/language.js';

const origins={
    en:'Explain relevant roots, affixes, source words and how the meaning developed.',
    ja:'For Sino-Japanese words give the Korean gloss and reading (훈음) and formation of EACH kanji, then explain the compound. For native words and loans explain their actual origins.',
    zh:'Give the Korean gloss and reading (훈음) and formation of EACH character, then explain the compound.'
};
const exceptional={
    en:'Only irregular or easily confused forms, skipping regular inflections. ',
    ja:'Only exceptional or easily confused conjugations with kana, skipping regular forms. ',
    zh:''
};

export function learningFields(lang,exams){
    const han=lang==='en'?'':' Distinguish semantic and phonetic components. Refer to older forms when useful.';
    const reading=lang==='ja'?' with kana':lang==='zh'?' with tone-marked pinyin':'';
    return {
        level:'Estimate this sense of the entire expression independently of learner and sentence difficulty. Grade components separately. Leave blank if uncertain. '+levels[lang].join('/'),
        usage:'Up to three distinctive traits of this sense only. Neutral words get []. Do not infer from the scene or genre. 구어 spoken, 문어 written, 고어 archaic, 격식 formal, 속어 slang, 비속어 vulgar. 성적표현 requires actual sexual meaning and does not imply 비속어. Allowed: '+situations.join('/'),
        exam:'Only strongly characteristic exam vocabulary from '+exams.join('/')+'. Return [] for generic words or uncertain matches. Never claim verified frequency.',
        pairs:'Up to 5 common collocations and idioms with Korean meanings. Include the original combination if conventional, even when listed separately. No forced combinations.',
        family:exceptional[lang]+'Up to 5 useful derivatives'+reading+', each with part of speech and Korean meaning. Omit unrelated compounds and mere shared characters.',
        relations:'Up to 3 synonyms and 3 antonyms. Check substitution in the original sentence, keeping syntax and grammar. Synonyms must preserve the core sense. Exclude merely related words. Give a short Korean gloss and key difference for each. One string with 유의어 and 반의어 groups separated by /, omit empty groups.',
        translation:'Translate the full sentence naturally into Korean. Preserve tone, intensity and register without adding emotions, subjects or context.',
        literal:'Segment the entire original in source order as source chunk(Korean gloss) / source chunk(Korean gloss). Keep idioms intact. Omit no meaningful parts. No grammar commentary.',
        origin:origins[lang]+han+' Omit uncertain claims. Keep any mnemonic clearly separate from attested history.'
    };
}
