// Every block on ruled paper is a multiple of --u, so text stays on the lines.
// Inline text uses line-height 1 because mixed font sizes would stretch the line box.
export const lined = `
[data-theme=lined]{--ink:#20304a;--text:#2a3442;--paper:#fdfefe;--muted:#566273;--line:#b9c9d6;--wash:#e6eff6;--action:#2b5c8a;--rule:#6f8ba3;--mark:#f7dc6fa6;--danger:#a43b2e;
 --ruled:#c5dcec;--margin:#e79a9a;--u:28px;--side:24px;--gutter:46px;
 --lines:linear-gradient(to right,transparent calc(var(--gutter) - 10px),var(--margin) calc(var(--gutter) - 10px) calc(var(--gutter) - 9px),transparent calc(var(--gutter) - 9px)),repeating-linear-gradient(transparent 0 25px,var(--ruled) 25px 26px,transparent 26px var(--u))}
@media(max-width:560px){[data-theme=lined]{--side:16px;--gutter:36px}}
@media(prefers-color-scheme:dark){[data-theme=lined]{--ink:#e9eef2;--text:#dde4e9;--paper:#1d2429;--muted:#a9b6c0;--line:#465661;--wash:#2b363e;--action:#3a6a92;--rule:#7f97a8;--mark:#a88c3a8c;--danger:#ffad98;--ruled:#33434e;--margin:#8a4f52}}
[data-theme=lined] :is(.page,.grid,.flash){background:var(--lines) local;line-height:var(--u);padding:var(--u) var(--side) 0 var(--gutter)}
[data-theme=lined] .page{margin-inline:calc(-1*var(--side))}
[data-theme=lined] :is(.page,.grid,.flash) :is(h1,h2,p,div,label,.example,.definition,.fact,.excerpt,.searchPreview){line-height:var(--u);margin-block:0}
[data-theme=lined] :is(.page,.grid,.flash) :is(small,mark,b.term,span.term,.wordStar){line-height:1}
[data-theme=lined] :is(.page,.grid,.flash) h1{font-size:27px}
[data-theme=lined] :is(.page,.flash) h2{font-size:19px}
[data-theme=lined] .page .hint{display:block;margin-block:0}
[data-theme=lined] .page .tag{margin-block:0}
[data-theme=lined] .page .excerpt{background:none;border:0;padding:0;margin-block:var(--u)}

[data-theme=lined] .list{border-top:3px double var(--line);min-height:calc(var(--u)*4)}
[data-theme=lined] .list.page{padding-top:0}
[data-theme=lined] .item:hover{background:none}
[data-theme=lined] .item:hover .term{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
[data-theme=lined] .item{border:0;padding:var(--u) 0 0;gap:0;min-height:0;line-height:var(--u)}
[data-theme=lined] .list .box{margin:var(--u) 0;padding:0;border:0}
[data-theme=lined] .wordrow{position:relative}
[data-theme=lined] .wordrow .check{position:absolute;left:calc(-1*var(--gutter));top:var(--u);width:calc(var(--gutter) - 10px);height:var(--u);min-height:0;justify-content:center}
[data-theme=lined] .sentenceHit{border:0;padding:var(--u) 0 0}
[data-theme=lined] .sentenceLinks{gap:0 6px}
[data-theme=lined] .sentenceLinks .tag{min-height:36px;margin:10px 0;background:var(--wash)}

[data-theme=lined] .wordPage{border-top:3px double var(--line);padding-bottom:var(--u)}
[data-theme=lined] .wordPage .sense{border:0;padding:0;margin-top:var(--u)}
[data-theme=lined] .wordPage .sense+.fact{margin-top:var(--u)}

[data-theme=lined] .result{border:0;margin-top:0}
[data-theme=lined] :not(.result)+.result{border-top:3px double var(--line);margin-top:10px}
[data-theme=lined] .result>input{left:calc((var(--gutter) - 28px)/2);top:calc(var(--u) + 4px)}
[data-theme=lined] .result~.sticky{margin-inline:calc(-1*var(--side));padding-inline:var(--side)}
[data-theme=lined] .result summary{padding:0;line-height:var(--u)}
[data-theme=lined] .result .excerpt{margin-inline:0}
[data-theme=lined] .result{--result-inset:0px}
[data-theme=lined] .result details.keepMenu{background:var(--paper);margin-top:var(--u)}
[data-theme=lined] .result details.keepMenu summary{line-height:26px}
[data-theme=lined] .result .resultTag{min-height:var(--u)}
[data-theme=lined] .result.page .addInfo{margin-block:-4px}
[data-theme=lined] .result .check{line-height:1.5}
[data-theme=lined] .result .destination{background:var(--paper);padding-top:8px}
[data-theme=lined] .result .destinationHint{background:var(--paper)}

[data-theme=lined] .sheet{border-color:var(--line)}
[data-theme=lined] .sheet .bar{border-bottom:3px double var(--line)}
[data-theme=lined] .grid{padding-right:14px;max-height:calc(var(--u)*7)}

[data-theme=lined] .flash{border-color:var(--line);justify-content:flex-start;text-align:left;padding-block:var(--u);background-clip:padding-box;min-height:calc(var(--u)*9)}
[data-theme=lined] .flash hr{border:0;margin:0;height:var(--u);flex:none}
[data-theme=lined] .flash .studyClue{align-items:start;min-height:calc(var(--u)*2)}
[data-theme=lined] .flash input{height:var(--u);margin:0;padding:0;border:0;line-height:var(--u)}
`;
