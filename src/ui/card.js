// White cards on a gray desk. One word, meaning or result per card.
export const card = `
[data-theme=card]{--ink:#23272f;--text:#2f3540;--paper:#e7ebf0;--muted:#59616e;--line:#c5cdd7;--wash:#dae1e9;--action:#a83c32;--rule:#8a94a3;--mark:#f3b0a48c;--danger:#b0182a;--card:#fff;--inset:#f1f4f7}
@media(prefers-color-scheme:dark){[data-theme=card]{--ink:#eceef1;--text:#dfe3e8;--paper:#191c21;--muted:#a9b1bc;--line:#414954;--wash:#363d47;--action:#a34b40;--rule:#87919e;--mark:#b8604f99;--danger:#ff9d94;--card:#272c33;--inset:#1f2329}}
[data-theme=card] :is(select,.box,#filtersPanel,.actions button:not(.primary),#clueToggle span){background:var(--card)}
[data-theme=card] .searchBar{background:var(--card);border:1px solid var(--line);border-radius:9px;padding:0 10px;margin:6px 0 9px}
[data-theme=card] :is(.box,#filtersPanel){border-color:transparent;border-radius:9px}

[data-theme=card] .list{padding:2px 0}
[data-theme=card] .wordrow+.wordrow,[data-theme=card] .sentenceHit+.sentenceHit{margin-top:8px}
[data-theme=card] :is(.item,.sentenceHit){background:var(--card);border:1px solid transparent;border-radius:9px;padding:12px 15px}
[data-theme=card] .item:hover{background:var(--card);border-color:var(--rule)}
[data-theme=card] .item:focus-visible{outline-offset:-2px}

[data-theme=card] .wordPage .sense{background:var(--card);border:0;border-radius:11px;padding:15px 16px;margin-top:12px}
[data-theme=card] .wordPage>.fact .tag{background:var(--card)}
[data-theme=card] .excerpt{background:var(--inset);border:0;border-radius:7px;padding:12px 14px}

[data-theme=card] .result{--result-inset:14px;background:var(--card);border:0;border-radius:11px;padding:13px 15px 13px 43px;margin-top:10px}
[data-theme=card] .result>input{left:15px;top:19px}
[data-theme=card] .result .excerpt{margin-left:-28px}

[data-theme=card] .sheet{background:var(--card);border:0;border-radius:11px;overflow:hidden}
[data-theme=card] .sheet .bar{border-color:var(--line)}
[data-theme=card] .grid{background:none}

[data-theme=card] .flash{background:var(--card);border-color:var(--line);border-radius:13px;margin:14px 0 24px;
 box-shadow:0 6px 0 -1px var(--card),0 6px 0 0 var(--line),0 12px 0 -2px var(--card),0 12px 0 -1px var(--line)}
[data-theme=card] .flash hr{border-top-style:dashed}
[data-theme=card] .studyTargets button{border-radius:9px}
[data-theme=card] .studyTargets [aria-pressed=true]{background:var(--card);border-color:var(--action)}
`;
