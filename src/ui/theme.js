import { lined } from './lined.js';
import { card } from './card.js';
import { night } from './night.js';

const base = `
:host{all:initial;--ink:#172958;--text:#223357;--paper:#fffcf2;--muted:#55627d;--line:#bec4ce;--wash:#edeff3;--action:#1c315f;--on:#fff;--rule:#657398;--mark:#f5d47b9c;--danger:#a43b2e;--graph:rgba(39,59,108,.093);--grid:linear-gradient(to right,var(--graph) 1px,transparent 1px),linear-gradient(var(--graph) 1px,transparent 1px)}
*{box-sizing:border-box}
dialog,.chip,.notice{font:15px/1.5 var(--font-ko,"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif);color:var(--text);letter-spacing:-.02em;word-break:keep-all;overflow-wrap:anywhere}
dialog{background:var(--paper);border:0;color-scheme:light;width:min(486px,96vw);max-width:100%;max-height:94vh;max-height:94dvh;border-radius:5px;padding:0;overflow:auto;overscroll-behavior:contain;box-shadow:0 16px 55px #191b3040;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
dialog::backdrop{background:#131c3860;backdrop-filter:blur(3px)}
#leaveSettings{margin:auto;width:min(374px,calc(100vw - 32px));padding:22px 22px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card,var(--paper))}
#leaveSettings::backdrop{background:#10182766;backdrop-filter:blur(1px)}
#leaveSettings h2{color:var(--ink);font-size:18px}
#leaveText{font-size:14px;color:var(--muted);margin:6px 0 19px}
#leaveSettings form{display:grid;grid-template-columns:1fr 1.45fr;gap:5px 9px}
#leaveSettings button{font-size:14px;padding:8px 5px}
#leaveSettings .danger{grid-column:1/-1}
@media(max-width:340px){#leaveSettings form{grid-template-columns:1fr}}
header,.row,.actions,nav,.bar{display:flex;align-items:center;gap:9px}
header{padding:14px 19px 8px 24px;justify-content:space-between}
header strong{font-size:20px;letter-spacing:-.07em}
time,small{font-size:13px;line-height:1.5;font-weight:400;color:var(--muted);letter-spacing:0;font-variant-numeric:tabular-nums}
time{border-left:1px solid var(--line);padding-left:10px}
svg{width:18px;height:18px;flex:none;vertical-align:middle}
button,input,textarea{font:inherit;color:inherit;letter-spacing:inherit}
button{background:transparent;border:1px solid var(--rule);border-radius:4px;font-weight:600;min-height:41px;padding:8px 14px;display:inline-flex;justify-content:center;align-items:center;gap:6px;cursor:pointer;touch-action:manipulation}
button:disabled{opacity:.55;cursor:wait}
@media(hover:hover){button:hover{background:var(--wash)}.primary:hover,.chip:hover{background:var(--action);filter:brightness(1.2)}.plain:hover,.item:hover{background:var(--wash)}}
:focus-visible{outline:2px solid var(--rule);outline-offset:2px}
.plain{background:transparent;border:0;padding:7px;color:var(--ink);font-size:14px}
.primary,.chip,.notice{background:var(--action);border-color:transparent;color:var(--on)}
.chip,.notice{position:fixed;z-index:2147483646;box-shadow:0 3px 16px #171b3040;border-radius:6px;font-weight:bold}
.chip{padding:10px 17px}
.notice{bottom:14%;left:50%;transform:translateX(-50%);padding:10px 20px;width:max-content;max-width:92vw;pointer-events:none}
[hidden]{display:none!important}
main{padding:0 24px 23px}
h1,h2,p,blockquote{margin:0}
h1,.term,.example{letter-spacing:0;word-break:normal}
[lang=en]{font-family:var(--font-en)}
[lang=ja]{font-family:var(--font-ja)}
[lang=zh]{font-family:var(--font-zh)}
small[lang=zh]{font-family:var(--font-ko)}
h1{font-size:33px;line-height:1.15;color:var(--ink);margin:0 0 8px}
.wordStar{font:14px/1 sans-serif;vertical-align:middle}
h2{font-size:21px;letter-spacing:-.05em}
.label,.hint,.status{font-size:13px;color:var(--muted)}
.label{font-weight:700;display:block;color:var(--ink)}
.example{font-size:18px;line-height:1.48}
.sheet,.flash{border:1px solid var(--ink)}
.box{border:1px solid var(--line);border-radius:4px}
.sheet .bar{border-bottom:1px solid var(--ink);padding:6px 14px}
.grid,.flash{background-image:var(--grid);background-size:20px 20px;background-position:-1px -1px}
.grid,.flash,.box{padding:15px 16px}
mark{background:linear-gradient(transparent 53%,var(--mark) 53% 94%,transparent 94%);color:var(--ink)}
input,textarea{display:block;width:100%;background:transparent;border:0;border-bottom:1px solid var(--line);padding:4px 1px 7px;border-radius:0;font-size:16px;line-height:1.5;resize:vertical}
input::placeholder,textarea::placeholder{color:var(--muted);opacity:.85;font-size:14px}
label{display:block;margin:12px 0 0;font-size:13px;font-weight:bold;color:var(--muted)}
label input,label textarea{margin-top:1px;font-weight:400;color:var(--ink)}
.actions{margin-top:17px}
.actions>*{flex:1}
.bar{justify-content:space-between;flex-wrap:wrap}
.tools{margin:5px 0 0}
.tools label{margin:0;cursor:pointer;font-weight:500;font-size:14px;color:var(--ink)}
#ai{font-size:14px}
.hint,.status{margin-top:7px}
.status:empty{display:none}
.status.error:has(.errorInfo){position:static;max-height:45dvh;overflow:auto}
.status .errorInfo{color:var(--muted);margin:8px 0 0}
.status .errorInfo dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 16px;margin:8px 0 0}
.status .errorInfo dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.status button.plain{margin-left:8px;min-height:32px;font-size:13px}
.error,.danger{color:var(--danger)}
.wide{width:100%}
nav{margin:13px 0 8px;gap:4px;border-bottom:1px solid var(--line)}
nav button{border:0;font-size:14px;color:var(--muted);min-height:38px;padding:6px 11px;border-radius:0}
nav .active{box-shadow:inset 0 -2px var(--ink);color:var(--ink)}
.item{width:100%;gap:2px;align-items:flex-start;flex-direction:column;background:none;border:0;border-radius:0;border-bottom:1px solid var(--line);text-align:left;padding:13px 5px;font-weight:400}
.term{font-size:22px;line-height:1.25;color:var(--ink)}
.item .wordTitle{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px}
.item small{margin-left:5px;font-size:14px;letter-spacing:normal}
.list{max-height:38vh;max-height:38dvh;overflow:auto;min-height:105px}
.box{margin-top:16px}
.flash{min-height:230px;display:flex;flex-direction:column;justify-content:center;text-align:center;padding:30px 18px;margin-top:14px}
.flash p{margin-top:12px}
hr{border:0;border-top:1px solid var(--rule);width:100%;margin:18px auto}
progress{width:100%;height:7px;accent-color:var(--ink)}
details{margin-top:14px}
#edit{margin:2px 0}
summary{cursor:pointer;color:var(--muted);font-size:14px;padding:6px 0}
#notes{margin-top:6px}
#notes summary{font-weight:700;color:var(--ink)}
#notes label{margin-top:3px}
#notes textarea,#translation{resize:none;overflow:auto}
#notes textarea,.review-note{font-size:15px}
.review-note b{display:block;color:var(--muted);font-size:13px}
input[type=checkbox]{width:18px;height:18px;margin:0;padding:0;accent-color:var(--ink)}
@media(max-height:900px){
 header{padding-block:8px 3px}label{margin-top:8px}.actions{margin-top:12px}
 .grid{padding:11px 15px}
}
@media(max-width:560px){
 dialog{width:100%;margin:auto 0 0;max-height:95dvh;border-radius:6px 6px 0 0;padding-bottom:env(safe-area-inset-bottom)}
 header{padding:10px 10px 5px 16px}main{padding:0 16px 16px}h1{font-size:29px}.list{max-height:34dvh}
 .actions button,#ai{padding-inline:9px}.grid{padding:12px}.tools{gap:4px}time{font-size:11px;letter-spacing:0;padding-left:7px}
 #notes textarea{font-size:16px}header .row{gap:4px}
}
@media(prefers-color-scheme:dark){
 :host{--ink:#e4e8ff;--text:#e1e6f5;--paper:#182039;--muted:#b2bddc;--line:#4e5b7d;--wash:#2a3556;--rule:#8394c2;--action:#405893;--mark:#b7954a99;--danger:#ffad98;--graph:#a2abd714}
 dialog{color-scheme:dark}
}
dialog{width:min(536px,96vw)}
header .on{border-bottom:2px solid var(--rule);border-radius:0}
#close{font-size:23px;line-height:1}
select{display:block;width:100%;min-width:0;margin-top:4px;border:1px solid var(--line);background:var(--paper);color:var(--ink);font:inherit;font-size:15px;font-weight:500;padding:9px;border-radius:4px}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px}
.two>*{min-width:0}
.check{margin:0;min-height:37px;cursor:pointer;color:var(--ink);font-size:14px;font-weight:500}
input[type=checkbox]{flex:none;cursor:pointer}
#bulkTagList{margin:6px 0 3px}
#bulkTagList .check{min-height:40px}
#bulkTagList span{min-width:0}
#bulkTagList small{flex:none;margin-left:auto;padding:0 4px;font-variant-numeric:tabular-nums}
#addTag{min-height:31px;font-size:13px}
button{min-width:0}
.status:not(:empty){position:sticky;bottom:0;padding:12px 20px;background:var(--paper);border-top:1px solid var(--line);z-index:3}
.grid{max-height:29dvh;overflow:auto}
.grid h1{font-weight:600}
details>summary{font-weight:600;color:var(--ink)}
#previewText textarea{min-height:96px}
.sticky{position:sticky;bottom:0;padding:10px 0;background:var(--paper);z-index:1}
.result{position:relative;border-top:1px solid var(--line);padding:12px 0 12px 31px;margin-top:6px}
.result>input{position:absolute;left:0;top:19px}
.result details{margin:0}
.result summary{font-weight:400}
.result details[open] .resultLevel{display:none}
.result .resultTag{display:grid;grid-template-columns:minmax(0,1fr) auto;min-height:36px}
.result .saveLegend{display:none}
.result details[open] .saveLegend{display:flex;float:right;align-items:center;gap:4px;margin-right:13px;color:var(--muted);font-size:13px;font-weight:500;line-height:inherit}
.result .saveIcon{width:19px;height:19px;color:var(--rule);fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.result .saveLegend .saveIcon{width:16px;height:16px}
.result .saveIcon :is(.tick,.some),.result .addInfo input:is(:checked,:indeterminate)+.saveIcon .plus{display:none}
.result .addInfo input:checked+.saveIcon .tick,.result .addInfo input:indeterminate+.saveIcon .some{display:block;stroke-width:2.4}
.result .addInfo input:is(:checked,:indeterminate)+.saveIcon{color:var(--ink)}
.result .addInfo input:focus-visible+.saveIcon{outline:2px solid var(--ink);outline-offset:2px}
.result [data-save-title].highlighted{color:var(--ink);background:linear-gradient(-1deg,transparent 5%,var(--strokeNote,#ffe378aa) 9% 40%,transparent 44%);padding-inline:2px;margin-inline:-2px}
@media(prefers-color-scheme:dark){.result{--strokeNote:#e6bb475c}}
[data-theme=night] .result{--strokeNote:#e6bb475c}
.result .addInfo{display:inline-flex;align-items:center;justify-content:center;position:relative;min-width:38px;min-height:36px;margin:-6px 3px -6px 5px;cursor:pointer;touch-action:manipulation}
.result .addInfo input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.result details.keepMenu{margin-top:13px}
.result details.keepMenu summary{font-size:14px;padding:6px 0}
.result details.keepMenu .check{margin-block:0;min-height:38px}
.result .addInfo:has(input:disabled),.result .check:has(input:disabled){opacity:.52;cursor:default}
.result input:disabled{cursor:default}
.result .excerpt p{display:flow-root}
.result .excerpt .addInfo{float:right;margin-right:calc(3px - var(--result-inset,13px))}
.term{font-weight:bold}
.definition{display:block;font-size:15px;margin-top:4px}
.fact,.excerpt{font-size:14px;line-height:1.65;margin:10px 0;text-align:left}
.excerpt{background-image:var(--grid);background-size:20px 20px;border:1px solid var(--line);padding:12px}
.excerpt p{margin-top:7px}
.fact b{display:block;font-size:13px;color:var(--muted)}
.tag{display:inline-block;color:var(--ink);font-size:12px;line-height:1.5;background:var(--wash);padding:2px 7px;margin:2px 4px 0 0;border-radius:4px}
.tagrow{display:flex;flex-wrap:wrap;gap:6px;margin:7px 0;max-height:23dvh;overflow:auto}
.tagrow button{padding:6px 10px;min-height:35px;font-size:13px}
button.tag{border:1px solid var(--line);margin:0}
.tag.picked{background:var(--action);color:var(--on)}
.filterBar{gap:4px;margin-top:4px}
#favorites[aria-pressed=true],#filters[aria-expanded=true]{color:var(--action);background:var(--wash)}
#filtersPanel{padding:8px 10px 0;border:1px solid var(--line);border-radius:5px;margin:2px 0 7px}
#taglist{max-height:36dvh}
@media(max-width:560px){
 #matches+.list{max-height:44dvh}
 #filtersPanel:not([hidden])~.list{max-height:34dvh}
 #taglist{max-height:30dvh}
}
#taglist{overflow:auto;font-size:13px}
#taglist section+section{margin-top:6px}
#taglist .tagChoices{max-height:none;overflow:visible}
#taglist button.tag{max-width:100%;overflow-wrap:anywhere}
#taglist .picked{background:var(--action);color:var(--on)}
#tagMode{width:auto;margin:0;padding:3px 5px;font-size:13px}
#activeTags #clear{margin-left:auto;border:0;background:transparent;color:var(--muted)}
.tagEditor{margin-top:10px}
.tagEditor .label{color:var(--muted)}
.tagLine,.tagChoices{display:flex;align-items:center;flex-wrap:wrap;gap:7px 5px;padding:4px 0}
.tagLine button,.tagChoices button{position:relative;max-width:100%;min-height:26px;gap:5px;border-radius:4px;padding:3px 7px;font-size:12px;font-weight:500;line-height:1.4;color:var(--ink);border:1px solid var(--line)}
.tagLine button::after,.tagChoices button::after{content:"";position:absolute;inset:-3px 0}
.tagLine .tagRemove{background:var(--wash);border-color:transparent}
.tagRemove span:first-child{min-width:0}
.tagRemove span:last-child{font:13px/1 Arial,sans-serif;color:var(--muted)}
.tagLine .tagAdd{border-style:dashed;color:var(--muted)}
.tagMenu{margin:4px 0;padding:7px 9px;border:1px solid var(--line);border-radius:5px}
.tagChoices{max-height:20dvh;overflow:auto}
.tagChoices:empty{display:none}
.tagMenu form{margin:0}
.tagMenu input{min-width:0}
.tagMenu .plain{flex:none;font-size:13px}
.prefrow,.rating{display:grid;align-items:center;justify-items:center;gap:5px}
.prefrow{grid-template-columns:1fr 52px 52px;min-height:39px;font-size:14px;border-bottom:1px solid var(--line)}
.prefrow>:first-child{justify-self:start}
.prefHead{position:sticky;top:0;background:var(--paper);z-index:1;border-color:var(--rule)}
.fieldRows input,.fieldRows button{scroll-margin:45px 0 68px}
.prefrow input[type=checkbox]{outline-offset:4px}
#tagToggle{padding-inline:0;width:100%;justify-content:flex-start}
#tagToggle::before{content:'▸';width:12px}
#tagToggle[aria-expanded=true]::before{content:'▾'}
#autoTags{padding-left:18px;border-left:2px solid var(--line)}
#exams{padding:8px 0 12px;border-bottom:1px solid var(--line)}
#exams .check{gap:8px}
.prefrow input[type=checkbox]:disabled{cursor:default}
.studyTargets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
.studyTargets button{position:relative;flex-direction:column;gap:4px;padding:13px 2px 10px;border-color:var(--line);color:var(--muted);font-size:14px}
.studyTargets b{font-size:24px;line-height:1.2;font-weight:600;font-variant-numeric:tabular-nums}
.studyTargets [aria-pressed=true]{background:var(--wash);color:var(--ink);border-color:var(--rule)}
.studyTargets [aria-pressed=true] span::before{content:'✓';margin-right:4px}
.studyTargets button:disabled,#start:disabled{cursor:default}
#studyFields{border:0;padding:0;margin:0;min-width:0}
#requestOptions{min-width:0;margin:14px 0 0;padding:0 12px 11px;border:1px solid var(--line);border-radius:4px}
#requestOptions legend{padding:0 6px;font-weight:600;color:var(--ink);font-size:14px}
#requestOptions .check{flex:none}
#requestOptions small{font-size:12px}
#requestOptions .two label{margin-top:3px}
#requestOptions .two :is(input,select){height:38px;margin:3px 0 4px;padding:6px 8px;border:1px solid var(--line);border-radius:4px}
.limitRow{display:flex;align-items:center;justify-content:space-between;gap:8px}
.limitRow span{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 8px}
.limitRow small{font-size:12px}
#limit{width:24%;min-width:60px;text-align:center}
#studyFields:disabled,#limit:disabled{opacity:.55}
#studyFields:disabled .check,#studyFields input:disabled,#limit:disabled{cursor:not-allowed}
#instructions[aria-invalid=true]{border-color:currentColor}
.rating{grid-template-columns:repeat(4,1fr);margin-top:15px}
.rating button{width:100%;display:flex;flex-direction:column;padding:8px 2px;gap:2px;font-size:14px}
#grade2{background:var(--action);color:var(--on)}#grade2 small{color:var(--on)}
#grade0{color:var(--muted);border-style:dashed}
.wordrow{display:flex;align-items:center;gap:10px}
.wordrow .item,.wordTitle>*{min-width:0}
.list{overscroll-behavior:contain}
.sense{margin-top:16px;border-top:1px solid var(--rule);padding-top:8px}
.detailField{position:relative}
.detailField label{padding-top:4px}
.detailField input,.detailField textarea{scroll-margin:48px 0 80px}
.detailField textarea{field-sizing:content;min-height:3.75em;max-height:10em}
.detailField .removeDetail{position:absolute;top:-4px;right:0;min-height:32px;width:32px;font:18px/1 Arial,sans-serif;padding:0;color:var(--muted)}
.addDetail{margin-top:6px}
.addDetail summary{list-style:none;display:inline-block;padding:8px 7px}
.addDetail summary::-webkit-details-marker{display:none}
.detailChoices{display:flex;flex-wrap:wrap;gap:6px;padding:3px 0 8px}
.detailChoices button{min-height:32px;padding:5px 9px;font-size:13px;font-weight:500;border-color:var(--line)}
#before{margin-top:14px}
.flash{touch-action:pan-y}
.studyClue{position:relative;display:grid;align-items:center;min-height:44px;margin-top:5px}
#clueText{white-space:pre-wrap}
#clueText[aria-hidden=true]{filter:blur(5px);user-select:none;-webkit-user-select:none;pointer-events:none}
#clueToggle{position:absolute;inset:0;z-index:1;width:100%;padding:0;border:0;background:transparent;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
#clueToggle span{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border:1px solid var(--line);border-radius:6px;color:var(--ink);background:var(--paper);font-size:13px}
#clueToggle svg{width:16px;height:16px}
#clueToggle[aria-expanded=true] span{visibility:hidden}
.flash .short{font-size:22px;line-height:1.5}
.flash .example,.grid .example{white-space:pre-wrap}
.flash .fact{margin:6px 0}
#studyReading{display:block;font-size:15px;line-height:var(--u,1.55)}
.flash details{margin-block:var(--u,10px) 0;text-align:left}
.flash summary{font-size:12px;padding:0;line-height:var(--u,36px)}
.searchBar{border-bottom:1px solid var(--line);margin-bottom:6px}
#searchMode{width:auto;flex:none;margin:0;border:0;border-radius:0;padding:9px 3px 9px 0;color:var(--ink);font-size:14px;font-weight:600}
#search{padding:10px 2px;min-width:0;border:0}
.searchPreview{font-size:14px;line-height:1.55;color:var(--muted);margin-top:4px}
.sentenceHit{padding:12px 4px;border-bottom:1px solid var(--line)}
.sentenceLinks{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.sentenceLinks .tag{padding:5px 10px;min-height:34px;font-size:14px;max-width:100%}
@media(max-width:560px){
 dialog{width:100%}select{font-size:16px;padding-inline:5px}.two{column-gap:9px}
 .result{padding-left:26px}.result .excerpt{margin-left:-26px}
}
@media(max-width:355px){time{display:none}}
.promptPreview{white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;max-height:36dvh;overflow:auto;padding:12px;background:var(--wash);font-family:inherit;font-size:13px;line-height:1.6}
#promptPanel .bar button{min-height:36px}
#promptPanel .bar{gap:4px}
#promptPanel .promptBlock{border-bottom:1px solid var(--line);margin:0}
.promptBlock summary{padding:11px 0;color:var(--ink);font-weight:bold}
.promptBlock textarea{border:1px solid var(--line);padding:9px;line-height:1.55}
.promptBlock textarea:read-only{font-size:15px;background:var(--wash)}
#promptPanel nav button{flex:1;padding-inline:4px}
#promptPanel .promptFooter{min-height:37px}
.fontRow{display:grid;grid-template-columns:3.4em minmax(0,1fr) 132px;align-items:center;gap:8px;min-height:46px;border-bottom:1px solid var(--line)}
.fontRow label{margin:0}
.fontRow select{margin:0;padding:5px 6px;min-height:34px}
.fontSample{font-size:17px;line-height:1.35;color:var(--ink);letter-spacing:0}
.themeRow{display:flex;align-items:center;justify-content:space-between;min-height:46px;margin:0;border-bottom:1px solid var(--line)}
.themeRow select{width:132px;margin:0;padding:5px 6px;min-height:34px}
`;
export const theme = base + lined + card + night;
