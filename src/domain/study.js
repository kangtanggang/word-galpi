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
    function queue(selected,limit,random=Math.random){
        const jobs=[];
        for(const id of ['retry','review','fresh']){
            if(!selected.has(id))continue;
            // Draw without replacement from the entire group, even for a short session.
            const pool=groups[id].slice();
            for(let end=pool.length;end>0;end--){
                const pick=Math.floor(random()*end);
                jobs.push(pool[pick]);
                pool[pick]=pool[end-1];
                if(jobs.length===limit)return jobs;
            }
        }
        return jobs;
    }
    return {groups,total,enabled:groups.fresh.length+scheduled.length,release,queue};
}

// Keep this session's short steps separate from the rest of the notebook.
// Only advance after the current answer has been saved.
export function studySession(jobs){
    const active=jobs.slice(),waiting=[];
    let current=0;
    function release(now){
        if(waiting.length&&(!active.length||waiting[0].due<=now)){
            active.splice(current,0,waiting.shift().job);
        }
    }
    function move(delta,now=Date.now()){
        current=(current+delta+active.length)%active.length;
        release(now);
    }
    function rated(card,now=Date.now()){
        const [job]=active.splice(current,1);
        if(!card.interval){
            const index=waiting.findIndex(item=>item.due>card.due);
            waiting.splice(index<0?waiting.length:index,0,{job,due:card.due});
        }
        if(current===active.length)current=0;
        release(now);
    }
    return {
        get job(){return active[current];},
        get done(){return jobs.length-active.length-waiting.length;},
        move,rated
    };
}
