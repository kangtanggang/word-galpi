export const normalize=s=>String(s??'').replace(/\s+/g,' ').trim();
export const key=s=>normalize(s).normalize('NFKC').toLowerCase().replaceAll('’',"'");
export const wordKey=w=>w.lang+'|'+key(w.term);
export const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');
export const unique=arr=>[...new Set(arr.filter(Boolean))];
export const splitTags=s=>unique(s.split(/[,，\n#]+/).map(t=>normalize(t).slice(0,40)));
export const tagsOf=w=>unique([...w.auto,...w.tags]);
