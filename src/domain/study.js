import { wordKey } from './text.js';

// Only keep identifiers here. Grading always looks up the latest saved word.
export function studyPlan(words,types){
    const groups={fresh:[],review:[],retry:[]},scheduled=[];
    let total=0,index=0;
    for(const w of words){
        const word=wordKey(w);
        for(const s of w.senses)for(const c of s.cards){
            total++;
            if(!types.includes(c.type))continue;
            const card={word,sense:s.id,type:c.type,ref:c.ref,due:c.due,last:c.last};
            if(c.due===0)groups.fresh.push(card);
            else scheduled.push(card);
        }
    }
    scheduled.sort((a,b)=>a.due-b.due);
    function release(now){
        while(index<scheduled.length&&scheduled[index].due<=now){
            const card=scheduled[index++];
            groups[card.last===0?'retry':'review'].push(card);
        }
        return scheduled[index]?.due;
    }
    function queue(selected,limit){
        const jobs=[];
        for(const id of ['retry','review','fresh']){
            if(!selected.has(id))continue;
            for(const card of groups[id]){
                jobs.push(card);
                if(jobs.length===limit)return jobs;
            }
        }
        return jobs;
    }
    return {groups,total,enabled:groups.fresh.length+scheduled.length,release,queue};
}
