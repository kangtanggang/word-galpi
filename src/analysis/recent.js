import { fieldsFor } from '../domain/language.js';

// One page-local slot. Keep parsed rows and choices, never the dialog, request or profile.
let latest=null;

export function recentAnalysis(){
    return latest;
}

export function rememberAnalysis(rows,{analyze,save}){
    const fields=fieldsFor(rows[0].lang);
    latest={
        rows,tags:'',selectedTags:new Set(),
        items:rows.map((row,i)=>{
            const available=analyze.filter(id=>Object.hasOwn(fields,id)&&row[id]?.length);
            const keep=new Set(available.filter(id=>save.includes(id)));
            const optional=available.filter(id=>!keep.has(id));
            return {available,optional,keep,picked:i===0,destination:'',open:[i===0]};
        })
    };
    return latest;
}
