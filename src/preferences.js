import { prefs, languages, libraryView, maxRetries } from './domain/language.js';
import { fontChoices } from './domain/fonts.js';
import { themeChoice } from './domain/themes.js';
import { kinds } from './domain/cards.js';
import { settingsFile, promptsFile, settingsData } from './storage/server-files.js';
import { validateBook } from './prompts/presets.js';

const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const conflict='다른 기기나 창에서 갈피 설정이 변경됐어요. 갈피를 닫고 다시 열어 주세요.';
const invalid=()=>{throw Error('갈피 설정 형식이 올바르지 않아요. 동기화된 JSON 파일을 확인해 주세요.');};
const list=value=>Array.isArray(value)&&value.every(v=>typeof v==='string');

// Copy only Galpi preferences. Never serialize the host's connection manager or old cards.
function settings(input){
    const defaults=prefs();
    const cfg=prefs(input);
    const data={};
    for(const key of Object.keys(defaults)){
        if(typeof cfg[key]!==typeof defaults[key])invalid();
        if(key!=='langs')data[key]=cfg[key];
    }
    if(![0,1,2].includes(cfg.mode)||![0,1,2].includes(cfg.range)
        ||!Number.isSafeInteger(cfg.retries)||cfg.retries<0||cfg.retries>maxRetries
        ||!Number.isSafeInteger(cfg.maxTokens)||cfg.maxTokens<0
        ||!Number.isSafeInteger(cfg.limit)||cfg.limit<0||!list(cfg.types)
        ||!Number.isSafeInteger(cfg.studyLimit)||cfg.studyLimit<1
        ||cfg.types.some(k=>!Object.hasOwn(kinds,k)))invalid();
    data.langs={};
    for(const lang of Object.keys(languages)){
        const {level,analyze,save,exams,prompt}=cfg.langs[lang];
        if(typeof level!=='string'||typeof prompt!=='string'||![analyze,save,exams].every(list))invalid();
        data.langs[lang]={level,analyze,save,exams,prompt};
    }
    if(cfg.library!==undefined){
        const {lang,views}=cfg.library||{};
        if(!['',...Object.keys(languages)].includes(lang)||!views||typeof views!=='object')invalid();
        data.library={lang,views:{}};
        for(const id of ['all',...Object.keys(languages)]){
            if(views[id])data.library.views[id]=libraryView(views[id]);
        }
    }
    if(cfg.theme!==undefined)data.theme=themeChoice(cfg.theme);
    if(cfg.fonts!==undefined)data.fonts=fontChoices(cfg.fonts);
    if(cfg.custom!==undefined){
        if(!Array.isArray(cfg.custom))invalid();
        // Older Galpi clients reject the whole settings file if a tag has no color.
        data.custom=cfg.custom.map(({name,pin,color='#586c98'})=>{
            if(typeof name!=='string'||typeof pin!=='boolean'||!/^#[0-9a-f]{6}$/i.test(color))invalid();
            return {name,pin,color};
        });
    }
    return data;
}

function prompts(book){
    if(!Array.isArray(book?.items))invalid();
    return validateBook(book);
}

function documents(cfg){
    return [
        {format:'galpi-settings-v1',settings:settings(cfg)},
        {format:'galpi-prompts-v1',...prompts(cfg.prompts)}
    ];
}

// A window owns its snapshot. A later open always reads both files again.
export async function openPreferences(files,legacy={}){
    const names=[settingsFile,promptsFile];
    const read=()=>Promise.all(names.map(name=>files.read(name,true)));
    const disk=await read();
    const [general,book]=disk;
    if(book!==null && book.format!=='galpi-prompts-v1')invalid();
    if((general===null)!==(book===null)){
        const missing=general===null?settingsFile:promptsFile;
        throw Error(missing+'이 없어요. 두 설정 파일의 동기화를 확인한 뒤 다시 열어 주세요.');
    }
    const first=general===null;
    const old=first ? legacy.galpi2 : undefined;
    const input=first ? old??{enabled:legacy.galpiNotebook?.enabled!==false} : settingsData(general);
    const cfg=structuredClone({...settings(input),prompts:prompts(book??old?.prompts??{active:0,items:[]})});
    let baseline=documents(cfg);

    async function save(candidate){
        const next=documents(candidate);
        const changes=[1,0].filter(i=>disk[i]===null||!equal(next[i],baseline[i]));
        const current=await read();
        if(!equal(disk,current))throw Error(conflict);
        let saved=0;
        for(const i of changes){
            const name=names[i];
            try {
                if(saved && !equal(disk[i],await files.read(name,true)))throw Error(conflict);
                await files.write(name,next[i]);
                const check=await files.read(name,true);
                if(!equal(check,next[i]))throw Error(conflict);
                disk[i]=check;
                saved++;
            } catch(error) {
                if(saved)throw Error('프리셋만 저장됐어요. 일반 설정 저장 실패 · '+error.message);
                throw error;
            }
        }
        baseline=next;
        Object.assign(cfg,structuredClone(candidate));
    }

    // Do not seed an empty installation just because the app started.
    let migrationError='';
    if(first && (old || legacy.galpiNotebook?.enabled!==undefined)){
        try {await save(cfg);}
        catch(error){
            if(!disk[1] || disk[0])throw error;
            // Keep the verified prompt snapshot alive so the same window can retry.
            migrationError=error.message;
        }
    }
    return {cfg,save,migrationError};
}
