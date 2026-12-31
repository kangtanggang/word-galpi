import { analysisFields } from '../domain/language.js';

// One page-local slot. Keep parsed rows and choices, never the dialog, request or profile.
let latest=null;

export function recentAnalysis(){
    return latest;
}

export function rememberAnalysis(rows,{analyze,save,base}){
    const fields=analysisFields(rows[0].lang,base);
    latest={
        rows,tags:'',selectedTags:new Set(),
        items:rows.map((row,i)=>{
            const available=analyze.filter(id=>Object.hasOwn(fields,id)&&row[id]?.length);
            const keep=new Set(available.filter(id=>save.includes(id)));
            const optional=available.filter(id=>!keep.has(id));
            const selections={};
            for(const [id,values] of Object.entries(row.choices??{})){
                selections[id]=new Set(keep.has(id)?values:[]);
            }
            return {base,available,optional,keep,selections,picked:i===0,destination:'',open:[i===0]};
        })
    };
    return latest;
}

export function selectedRow(row,item){
    if(!row.choices)return row;
    const {choices,...copy}=row;
    for(const [id,values] of Object.entries(choices)){
        copy[id]=values.filter(value=>item.selections[id].has(value)).join(' / ');
    }
    return copy;
}
