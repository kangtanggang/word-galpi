// Always dark, regardless of the device setting. Amber marks what to press or read first.
export const night = `
[data-theme=night]{--ink:#ece8df;--text:#d8d5ce;--paper:#1b1d20;--muted:#a5a29a;--line:#3b3e43;--wash:#2d3034;--action:#dcae5a;--on:#211a0b;--rule:#7b786f;--mark:#dcae5a;--danger:#f29a8e;--panel:#25282c}
dialog[data-theme=night]{color-scheme:dark}
dialog[data-theme=night]::backdrop{background:#08090bb3}
[data-theme=night] mark{background:linear-gradient(transparent 90%,var(--mark) 90% 96%,transparent 96%);color:#f1cd86}
[data-theme=night] :is(input[type=checkbox],progress){accent-color:var(--action)}
[data-theme=night] :is(nav .active,header .on){color:var(--action)}
[data-theme=night] nav .active{box-shadow:inset 0 -2px var(--action)}
[data-theme=night] header .on{border-color:var(--action)}
[data-theme=night] .wordTitle>[role=img],[data-theme=night] .wordStar{color:var(--action)}
[data-theme=night] :is(.sheet,.flash,.excerpt,.box){background:var(--panel);border-color:transparent;border-radius:7px}
[data-theme=night] .grid{background:none}
[data-theme=night] .sheet .bar{border-color:var(--line)}
[data-theme=night] .primary:hover{filter:brightness(1.08)}
[data-theme=night] .item:hover{background:var(--panel)}
[data-theme=night] .studyTargets [aria-pressed=true]{border-color:var(--action)}
`;
