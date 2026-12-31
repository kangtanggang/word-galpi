// Only this preset and its copies use the new field rules and selectable lists.
export const contextText = {
    translation:'Use natural Korean that keeps the selected expression perceptible. Preserve tone, register and intensity without inventing motives or forcing the original syntax.',
    extraction:'Always include a directly selected independent word in dictionary form even inside an idiom. Put the whole fixed expression first, then that word and useful components. Exclude unrelated neighbours.',
    meaning:'Give 1–3 concise Korean dictionary equivalents of this one sense. A single gloss is enough. Leave scene details to the sentence.',
    nuance:'In 1–2 short sentences (aim for 50–120 Korean characters), explain the effect of this wording here. Distinguish connotations from facts. Never infer character motives or retell the scene. Mention register, a close alternative or a usage warning only if helpful. For figurative uses explain the image only when helpful. For neutral words give a useful usage tip or a difference from Korean if available, otherwise leave blank.',
    details:'Prefer a few useful, reliable entries. Never fill a quota. Skip uncertain information.',
    tags:'Classify this sense independently of the learner. Leave doubtful labels blank. Recommend ungraded expressions only if they have clear learning value.',
    en:'Keep phrasal verbs together across intervening words. Judge noun countability in this sense only.',
    ja:'Restore dictionary forms and complete idioms across particles. Give only the contextual reading in the reading field. For example, 受けた in 冗談を真に受けた requires both 真に受ける and 受ける.',
    zh:'Recover whole words at both selection edges. Separate free combinations. Verify the other script spelling of each word in context (帮 ↔ 幫).'
};

export const listLimits={pairs:3,relations:6,family:5};

export function contextFields(lang){
    const alternate=lang==='en'?'':' Only here, add another reading with its meaning for an easily confused identical whole word. Never list readings of individual characters.';
    const usage=lang==='zh'?' For separable verbs give one short separation example.':'';
    const roots=lang==='en'?'Give reliable root or affix meanings if useful.':
        'For known characters, give reliable Korean character glosses and readings. Explain word formation only when clear. Do not infer character history from modern shapes.';
    return {
        nuance:'Contextual nuance or usage only when informative.'+usage+alternate,
        translation:'Translate the complete original sentence once into Korean.',
        literal:'Cover the sentence in original order as meaningful chunks: source(Korean gloss) / source(Korean gloss). Keep idioms intact. No grammar commentary.',
        origin:roots+' Include historical development only when well established. Never guess from resemblance, invent sources or create mnemonics. Omit uncertain parts, even the entire field.',
        pairs:'Up to 3 conventional combinations containing the headword or an inflected form. Prefer this sense, allowing extensions with the same core meaning. Skip obvious, freely composed or merely related terms. One expression and natural Korean meaning per string.',
        relations:'Up to 3 synonyms and 3 clear antonyms of this sense. Check the fit in this sentence. Each string must start with 유의어 or 반의어, followed by one word, its Korean gloss and a brief distinction in tone, strength or use. Show a short construction only when the preposition, particle or syntax changes.',
        family:'Only irregular or easily confused inflections of the headword. No derivatives or regular forms. Up to 5 strings, each with one form and its function.'+(lang==='ja'?' Give kana.':'')
    };
}
