export const kinds={front:'플래시카드',back:'역방향',gap:'원문 빈칸'};

export function addCards(sense,wanted) {
    let n=0;
    for(const type of wanted){
        if(!Object.hasOwn(kinds,type))continue;
        const examples=type==='gap'?sense.examples.filter(ex=>blank(ex)!==null):[null];
        for(const ex of examples){
            const ref=ex?.id||'';
            if(sense.cards.some(card=>card.type===type&&card.ref===ref))continue;
            sense.cards.push({type,ref,due:0,interval:0});
            n++;
        }
    }
    return n;
}
export function blank(ex) {
    if(!ex?.form || !ex.sentence)return null;
    let pos=0,out='';
    for(const part of ex.form.split(/\s*(?:…|\.{3})\s*/u).filter(Boolean)){
        const i=ex.sentence.toLowerCase().indexOf(part.toLowerCase(),pos);
        if(i<0)return null;
        out+=ex.sentence.slice(pos,i)+'_____';
        pos=i+part.length;
    }
    return pos?out+ex.sentence.slice(pos):null;
}

export function grade(card,score,now=Date.now()) {
    const next={...card,last:score,seen:(card.seen||0)+1};
    const learning=card.due===0||card.learningMinutes;
    const finalStep=card.learningMinutes===10;
    const minutes=learning?[1,finalStep?10:6,finalStep?0:10,0][score]:0;
    if(minutes){
        return {...next,learningMinutes:minutes,interval:0,due:now+minutes*60000};
    }
    delete next.learningMinutes;
    if(score===0)return {...next,interval:0,due:now+600000};
    const d=card.interval||0;
    const days=[0,Math.max(0.5,d*1.2),Math.max(1,d*2.5),Math.max(4,d*3.5)][score];
    const interval=Math.min(365,Math.round(days*10)/10);
    return {...next,interval,due:now+interval*86400000};
}
