'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS='reader.state.v1',D={pos:null,read:{},marks:[],hl:[],log:{},set:{theme:'light',size:20,lh:1.6,font:'serif',just:false}};
let st=(()=>{try{const s=JSON.parse(localStorage.getItem(LS));return{...D,...s,set:{...D.set,...(s&&s.set)}}}catch(e){return structuredClone(D)}})();
let _sv=0;const save=()=>{clearTimeout(_sv);_sv=setTimeout(()=>{try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}},300)};
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('reader',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const kv=async(m,k,v)=>{const d=await idb();return new Promise((ok,no)=>{const o=d.transaction('kv',m==='get'?'readonly':'readwrite').objectStore('kv');const q=m==='get'?o.get(k):o.put(v,k);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
let B=null,N=0,AVG=1800,tab='home',cur=-1,els=[],curPg=0,pgSince=0,hlIdx={};
const page=n=>B.pages[n-B.first],today=()=>new Date().toLocaleDateString('sv'),uid=()=>Math.random().toString(36).slice(2,9);
const chOf=n=>{for(let i=B.chapters.length-1;i>=0;i--)if(B.chapters[i].s<=n)return i;return 0};
const readIn=c=>{let k=0;for(let n=c.s;n<=c.e;n++)if(st.read[n])k++;return k};
const R=()=>Object.keys(st.read).filter(n=>n>=B.first&&n<=B.last).length,pct=x=>Math.round(x*100);
const IC={home:'<path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h12"/>',toc:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',notes:'<path d="M6 3h12v18l-6-4-6 4z"/>',more:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24">${IC[k]}</svg>`;
function applySet(){const s=st.set,r=document.documentElement;r.dataset.theme=s.theme;r.style.setProperty('--fs',s.size+'px');r.style.setProperty('--lh',s.lh);
 r.style.setProperty('--ff',{serif:"Georgia,'Times New Roman',serif",sans:"-apple-system,system-ui,sans-serif",ny:"'New York','Iowan Old Style',Georgia,serif"}[s.font]);
 const m=$('meta[name=theme-color]');if(m)m.content=getComputedStyle(r).getPropertyValue('--bg').trim()||'#faf7f0';$('#rd')&&$('#rd').classList.toggle('just',!!s.just)}
// ---------- book ----------
function initBook(b){B=b;N=b.last-b.first+1;if(st.pos&&(st.pos.p<b.first||st.pos.p>b.last))st.pos=null;b.chapters.forEach((c,i)=>c.e=(b.chapters[i+1]?b.chapters[i+1].s-1:b.last));let ch=0;b.pages.forEach(p=>p.forEach(x=>ch+=x.length));AVG=ch/N}
function hlMap(){hlIdx={};st.hl.forEach(h=>(hlIdx[h.p+':'+h.i]??=[]).push(h))}
async function boot(){applySet();navigator.storage?.persist?.();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 try{const b=await kv('get','book');if(b){initBook(b);hlMap();return shell()}}catch(e){return welcome('Ошибка запуска: '+e.message)}welcome()}
async function loadBookFile(f){let t;try{t=await f.text()}catch(e){throw new Error('не удалось прочитать файл: '+e.message)}
 t=t.replace(/^\uFEFF/,'');let b;try{b=JSON.parse(t)}catch(e){throw new Error('файл повреждён или неполный ('+Math.round(f.size/1024)+' КБ, ожидается около 2000 КБ для полной книги): '+e.message)}
 if(!b||!Array.isArray(b.pages)||!Array.isArray(b.chapters))throw new Error('это не book.json (нет страниц или глав)');
 try{await kv('put','book',b)}catch(e){alert('Память браузера не приняла книгу ('+e.message+'). Книга откроется сейчас, но после закрытия приложения её придётся загрузить снова.')}
 initBook(b);hlMap();shell()}
function welcome(msg){$('#app').innerHTML=`<div class="hero2"><img src="icon-192.png" alt=""><h1 class="pt">Читалка</h1><p class="sub">Чтобы начать, загрузите файл книги <b>book.json</b> — один раз, он сохранится на устройстве.</p>${msg?`<p style="color:#d33;padding:0 16px">${esc(msg)}</p>`:''}<label class="btn" style="max-width:320px;margin:20px auto">Выбрать book.json<input type="file" id="bf" hidden></label><p class="mut small">версия 2</p></div>`;
 $('#bf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await loadBookFile(f)}catch(x){welcome('Ошибка: '+x.message)}}}
function shell(){$('#app').innerHTML=`<div id="views"></div><nav id="tabs">${[['home','Книга'],['toc','Главы'],['notes','Заметки'],['more','Итоги']].map(([k,t])=>`<button data-a="tab" data-v="${k}">${ic(k)}${t}</button>`).join('')}</nav>
<div id="rd"><div class="top"><button data-a="close" aria-label="Назад" style="font-size:26px">‹</button><div class="ti" id="rti"></div><button data-a="search">${ic('search')}</button><button data-a="bm" id="bmb">${ic('notes')}</button><button data-a="aa" style="font:600 16px Georgia">Aa</button></div><div id="tx"><div class="tc" id="tc"></div></div>
<div class="bot"><div class="lb"><span id="pl"></span><span id="pp"></span></div><input type="range" id="sl" min="${B.first}" max="${B.last}"></div></div><div id="sel"></div>`;
 applySet();setTab(tab);const tx=$('#tx');tx.addEventListener('scroll',()=>{if(!tx._r)tx._r=requestAnimationFrame(track)},{passive:true});tx.addEventListener('click',txClick);
 $('#sl').oninput=e=>{$('#pl').textContent='стр. '+e.target.value};$('#sl').onchange=e=>goTo(+e.target.value,null);
 $('#sel').addEventListener('touchstart',e=>e.preventDefault(),{passive:false});document.addEventListener('selectionchange',()=>{clearTimeout(selT);selT=setTimeout(selUpd,180)})}
// ---------- tabs ----------
function setTab(t){tab=t;$$('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===t));$('#views').innerHTML=({home:vHome,toc:vToc,notes:vNotes,more:vMore})[t]();scrollTo(0,0)}
const stats=()=>{const days=Object.keys(st.log).filter(d=>st.log[d]>0).sort(),td=st.log[today()]||0;let s=0,d=new Date();if(!st.log[today()])d.setDate(d.getDate()-1);while(st.log[d.toLocaleDateString('sv')]>0){s++;d.setDate(d.getDate()-1)}return{days:days.length,td,streak:s}};
const hours=p=>{const h=p*AVG/6.8/230/60;return h<1?Math.max(1,Math.round(h*60))+' мин':(h<10?h.toFixed(1):Math.round(h))+' ч'};
function vHome(){const r=R(),p=r/N,C=2*Math.PI*52,s=stats(),ps=st.pos,ci=ps?chOf(ps.p):0,c=B.chapters[ci];
 const pv=ps&&page(ps.p)[ps.i]?page(ps.p)[ps.i].slice(1,150)+'…':'';
 return`<h1 class="pt">${esc(B.title)}</h1><p class="sub">${esc(B.author)}</p>
<div class="card"><div class="hero"><div class="ring"><svg width="112" height="112"><circle cx="56" cy="56" r="52" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="56" cy="56" r="52" fill="none" stroke="var(--acc)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}"/></svg><b>${pct(p)}%</b></div>
<div><div class="big">Прочитано ${r} из ${N} стр.</div><div class="mut small" style="margin-top:6px">${r<N?'Осталось примерно '+hours(N-r):'Книга дочитана 🎉'}</div></div></div></div>
<div class="card"><div class="mut small">${ps?'Вы остановились':'Начать чтение'}</div>${ps?`<div class="big" style="margin-top:4px">${esc(c.t)}</div><div class="mut small">${esc(c.g)} · стр. ${ps.p} из ${B.last}</div><div class="prev">${esc(pv)}</div>`:`<div class="big" style="margin-top:4px">${esc(B.chapters[0].t)}</div>`}
<button class="btn" data-a="cont">${ps?'Продолжить чтение':'Начать'}</button><button class="btn s" data-a="search">Поиск по книге</button></div>
<div class="row3"><div class="card"><b>${s.td}</b><span class="mut small">стр. сегодня</span></div><div class="card"><b>${s.streak}</b><span class="mut small">дн. подряд</span></div><div class="card"><b>${B.chapters.filter(c=>readIn(c)===c.e-c.s+1).length}/${B.chapters.length}</b><span class="mut small">глав</span></div></div>`}
function vToc(){let g='',o='<h1 class="pt">Главы</h1><p class="sub">Отметка ✓ — глава прочитана полностью</p>';const here=st.pos?chOf(st.pos.p):-1;
 B.chapters.forEach((c,i)=>{if(c.g!==g){g=c.g;o+=`<div class="gh">${esc(g)}</div>`}const n=c.e-c.s+1,k=readIn(c),f=B.chapters[i-1]?.g!==g?' f':'',l=B.chapters[i+1]?.g!==g?' l':'';
  o+=`<button class="li${f}${l}" data-a="ch" data-i="${i}"><div class="t"><span class="${i===here?'here':''}">${esc(c.t)}</span><span class="mut small">${k===n?'✓':'с.'+c.s}</span></div>${k?`<div class="bar"><i style="width:${pct(k/n)}%"></i></div>`:''}</button>`});return o}
let nsub='bm';
function vNotes(){const bm=[...st.marks].sort((a,b)=>a.p-b.p||a.i-b.i),gs={};st.hl.forEach(h=>(gs[h.g]??=[]).push(h));const hs=Object.values(gs).sort((a,b)=>a[0].p-b[0].p||a[0].i-b[0].i);
 let o=`<h1 class="pt">Заметки</h1><div class="seg"><button data-a="nsub" data-v="bm" class="${nsub==='bm'?'on':''}">Закладки · ${bm.length}</button><button data-a="nsub" data-v="hl" class="${nsub==='hl'?'on':''}">Выделения · ${hs.length}</button></div>`;
 if(nsub==='bm')o+=bm.length?bm.map(m=>`<div class="card" style="position:relative;padding-right:46px" data-a="jump" data-p="${m.p}" data-i="${m.i}"><div class="mut small">${esc(B.chapters[chOf(m.p)].t)} · стр. ${m.p}</div><div style="margin-top:4px">${esc(m.tx)}…</div><button class="bmx" data-a="delbm" data-id="${m.id}">✕</button></div>`).join(''):'<div class="empty">Закладок нет.<br>Нажмите значок закладки вверху в читалке.</div>';
 else o+=hs.length?hs.map(a=>`<div class="card hlc c${a[0].c}" data-a="jump" data-p="${a[0].p}" data-i="${a[0].i}"><div class="mut small">стр. ${a[0].p}</div><q>${a.map(h=>esc(h.t)).join(' … ')}</q>${a[0].n?`<p>✎ ${esc(a[0].n)}</p>`:''}<button class="x" data-a="delhl" data-g="${a[0].g}">✕</button></div>`).join(''):'<div class="empty">Выделений нет.<br>Выделите текст в читалке и выберите цвет.</div>';return o}
function vMore(){const r=R(),s=stats(),gr={};B.chapters.forEach(c=>{const x=gr[c.g]??={n:0,k:0};x.n+=c.e-c.s+1;x.k+=readIn(c)});
 const pace=s.days?r/s.days:0,left=pace>=1?Math.ceil((N-r)/pace):0;
 return`<h1 class="pt">Итоги</h1><div class="card"><div class="big">${r} из ${N} страниц · ${pct(r/N)}%</div><div class="mut small" style="margin-top:6px">${st.pos?'Остановились на стр. '+st.pos.p+' — '+esc(B.chapters[chOf(st.pos.p)].t):'Чтение не начато'}<br>Дней чтения: ${s.days} · серия: ${s.streak}${pace>=1?`<br>В среднем ${pace.toFixed(1)} стр./день → закончите примерно через ${left} дн.`:''}</div></div>
${Object.entries(gr).map(([k,v])=>`<div style="margin:12px 4px"><div class="t" style="display:flex;justify-content:space-between"><span>${esc(k)}</span><span class="mut small">${v.k}/${v.n}</span></div><div class="bar"><i style="width:${pct(v.k/v.n)}%"></i></div></div>`).join('')}
<div class="gh">Действия</div><button class="btn s" data-a="upto">Отметить прочитанным всё до текущей страницы</button><button class="btn s" data-a="aa">Оформление текста</button><button class="btn s" data-a="exp">Сохранить прогресс в файл</button><label class="btn s">Загрузить прогресс из файла<input type="file" id="pf" hidden></label><label class="btn s">Заменить книгу (book.json)<input type="file" id="bf2" hidden></label><button class="btn s d" data-a="reset">Сбросить отметки прочитанного</button>`}
document.addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f||e.target.id==='bf')return;try{const j=e.target.id==='bf2'?null:JSON.parse(await f.text());
 if(e.target.id==='pf'){if(!j.read||!confirm('Заменить текущий прогресс загруженным?'))return;st={...D,...j,set:{...D.set,...j.set}};save();hlMap();applySet();setTab('more');alert('Прогресс загружен')}
 if(e.target.id==='bf2'){await loadBookFile(f);alert('Книга заменена');return}}catch(x){alert('Ошибка: '+x.message)}e.target.value=''});
// ---------- reader ----------
function para(n,k,x){const t=x[0],tx=x.slice(1),h=hlIdx[n+':'+k];return t==='#'?`<h2 data-pg="${n}" data-i="${k}">${esc(tx)}</h2>`:`<p class="${t==='~'?'c':''}" data-pg="${n}" data-i="${k}">${h?hlHTML(tx,h):esc(tx)}</p>`}
function hlHTML(t,arr){let p=0,o='';[...arr].sort((a,b)=>a.s-b.s).forEach(h=>{if(h.s<p)return;o+=esc(t.slice(p,h.s))+`<mark data-h="${h.id}" class="c${h.c}${h.n?' n':''}">${esc(t.slice(h.s,h.e))}</mark>`;p=h.e});return o+esc(t.slice(p))}
function render(ci){cur=ci;const c=B.chapters[ci];let o=`<div class="chh"><small>${esc(c.g)}</small><h1>${esc(c.t)}</h1></div>`;
 for(let n=c.s;n<=c.e;n++){o+=`<div class="pg" data-pg="${n}">стр. ${n}</div>`;page(n).forEach((x,k)=>o+=para(n,k,x))}
 const nx=B.chapters[ci+1];o+=`<div class="end">Конец главы<button class="btn" data-a="done">Прочитано · ${nx?'дальше':'завершить'}</button></div>`;
 $('#tc').innerHTML=o;els=$$('[data-i]');$('#rti').textContent=c.t}
function openReader(ci,n,k){$('#rd').classList.add('on');$('#rd').classList.remove('hide');document.body.style.overflow='hidden';if(cur!==ci)render(ci);goTo(n,k,false)}
function goTo(n,k,fl){if(!$('#rd').classList.contains('on'))return openReader(chOf(n),n,k);const ci=chOf(n);if(ci!==cur)render(ci);const tx=$('#tx');
 const el=k==null?$(`.pg[data-pg="${n}"]`):$(`[data-pg="${n}"][data-i="${k}"]`);tx.scrollTop=el?el.offsetTop-(k==null?60:84):0;curPg=0;pgSince=Date.now();track();
 if(fl&&el){el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2100)}}
function track(){const tx=$('#tx');tx._r=0;if(!els.length||!$('#rd').classList.contains('on'))return;const top=tx.scrollTop+84;let lo=0,hi=els.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(els[m].offsetTop<=top)lo=m;else hi=m-1}
 const e=els[lo],p=+e.dataset.pg,i=+e.dataset.i,now=Date.now(),dw=now-pgSince;
 if(p!==curPg){if(curPg&&p===curPg+1&&dw>=8000)markRead(curPg);curPg=p;pgSince=now}
 const c=B.chapters[cur];if(tx.scrollTop+tx.clientHeight>=tx.scrollHeight-60&&p===c.e&&dw>=8000)markRead(p);
 st.pos={p,i};save();$('#pl').textContent='стр. '+p;$('#pp').textContent=pct(R()/N)+'% книги прочитано';$('#sl').value=p;$('#bmb').classList.toggle('on',st.marks.some(m=>m.p===p))}
function markRead(n){if(st.read[n])return;st.read[n]=1;const d=today();st.log[d]=(st.log[d]||0)+1;save()}
function txClick(e){if(String(getSelection()).trim())return;const m=e.target.closest('mark');if(m)return editHL(m.dataset.h);if(e.target.closest('[data-a]'))return;$('#rd').classList.toggle('hide')}
// ---------- highlights ----------
let selT=0,selInfo=null;
function offs(el,node,o){const r=document.createRange();r.selectNodeContents(el);r.setEnd(node,o);return r.toString().length}
function selUpd(){const s=getSelection(),bar=$('#sel');if($('#sh'))return;selInfo=null;if(!bar)return;if(!s.rangeCount||s.isCollapsed||!$('#rd').classList.contains('on'))return bar.classList.remove('on');
 const r=s.getRangeAt(0),up=n=>(n.nodeType===1?n:n.parentElement)?.closest('p[data-i]'),a=up(r.startContainer),b=up(r.endContainer)||a;if(!a||!$('#tc').contains(a))return bar.classList.remove('on');
 const i0=els.indexOf(a),i1=Math.max(i0,els.indexOf(b)),segs=[];for(let j=i0;j<=Math.min(i1,i0+30);j++){const el=els[j];if(el.tagName!=='P')continue;const L=el.textContent.length,s0=el===a?offs(el,r.startContainer,r.startOffset):0,e0=el===b?Math.min(L,offs(el,r.endContainer,r.endOffset)):L;if(e0>s0)segs.push({p:+el.dataset.pg,i:+el.dataset.i,s:s0,e:e0,t:el.textContent.slice(s0,e0)})}
 if(!segs.length)return bar.classList.remove('on');selInfo=segs;bar.innerHTML=[0,1,2,3].map(c=>`<button class="dot c${c}" data-a="hl" data-c="${c}"></button>`).join('')+'<button class="nt" data-a="hln">✎ Заметка</button>';bar.classList.add('on')}
function addHL(c,note){if(!selInfo)return;const g=uid();selInfo.forEach(x=>{st.hl=st.hl.filter(h=>!(h.p===x.p&&h.i===x.i&&h.s<x.e&&h.e>x.s));st.hl.push({id:uid(),g,p:x.p,i:x.i,s:x.s,e:x.e,c,n:note||'',t:x.t.trim().slice(0,400),ts:Date.now()})});
 getSelection().removeAllRanges();$('#sel').classList.remove('on');hlMap();repaint(selInfo.map(x=>x.p+':'+x.i));selInfo=null;save()}
function repaint(keys){keys.forEach(k=>{const[p,i]=k.split(':');const el=$(`[data-pg="${p}"][data-i="${i}"]`);if(el&&el.tagName==='P')el.innerHTML=hlIdx[k]?hlHTML(page(+p)[+i].slice(1),hlIdx[k]):esc(page(+p)[+i].slice(1))})}
function editHL(id){const h=st.hl.find(x=>x.id===id);if(!h)return;const grp=st.hl.filter(x=>x.g===h.g),sc=sheet(`<h3>Выделение</h3><blockquote>${esc(grp.map(x=>x.t).join(' … '))}</blockquote><textarea id="nt" placeholder="Ваша заметка…">${esc(h.n)}</textarea><div class="sw">${[0,1,2,3].map(c=>`<button class="dot c${c}" data-a="hlc" data-g="${h.g}" data-c="${c}"></button>`).join('')}</div><button class="btn" data-a="hls" data-g="${h.g}">Сохранить</button><button class="btn s d" data-a="delhl" data-g="${h.g}">Удалить выделение</button>`)}
function delHL(g){const keys=st.hl.filter(h=>h.g===g).map(h=>h.p+':'+h.i);st.hl=st.hl.filter(h=>h.g!==g);hlMap();repaint(keys);save()}
// ---------- sheets ----------
function sheet(h){closeSheet();const s=document.createElement('div');s.id='sh';s.innerHTML=`<div class="bd" data-a="sx"></div><div class="sc">${h}</div>`;document.body.append(s);requestAnimationFrame(()=>s.classList.add('on'));return s.lastChild}
function closeSheet(){$('#sh')?.remove()}
function aaSheet(){const s=st.set;sheet(`<h3>Оформление</h3><div class="th">${[['light','Светлая'],['sepia','Сепия'],['dark','Тёмная'],['black','Чёрная']].map(([k,t])=>`<button data-a="theme" data-v="${k}" class="${s.theme===k?'on':''}" style="background:${{light:'#faf7f0',sepia:'#f1e6cf',dark:'#1c1c1e',black:'#000'}[k]};color:${k==='light'||k==='sepia'?'#222':'#ddd'}">${t}</button>`).join('')}</div>
<label>Размер шрифта</label><input type="range" data-s="size" min="14" max="34" step="1" value="${s.size}"><label>Межстрочный интервал</label><input type="range" data-s="lh" min="1.3" max="2" step="0.05" value="${s.lh}">
<label>Шрифт</label><div class="th" style="grid-template-columns:repeat(3,1fr)">${[['serif','С засечками'],['ny','New York'],['sans','Без засечек']].map(([k,t])=>`<button data-a="font" data-v="${k}" class="${s.font===k?'on':''}">${t}</button>`).join('')}</div>
<label><input type="checkbox" data-s="just" ${s.just?'checked':''}> Выравнивание по ширине</label>`)}
document.addEventListener('input',e=>{const k=e.target.dataset.s;if(!k)return;st.set[k]=e.target.type==='checkbox'?e.target.checked:+e.target.value;applySet();save()});
function searchSheet(){const sc=sheet(`<h3>Поиск по книге</h3><input type="search" id="q" placeholder="Слово или фраза" autocomplete="off"><div id="rs" style="margin-top:10px"></div>`);let t=0;const q=$('#q');setTimeout(()=>q.focus(),300);
 q.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{const v=q.value.trim().replace(/['ʻ’`ʼ]/g,'');if(v.length<2)return $('#rs').innerHTML='';
  const rx=new RegExp([...v].map(ch=>/\s/.test(ch)?'\\s+':/[её]/i.test(ch)?'[её]':ch.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join("['ʻ’`ʼ]*"),'ig'),out=[];let tot=0;
  B.pages.forEach((pg,pi)=>pg.forEach((x,k)=>{rx.lastIndex=0;const m=rx.exec(x);if(m){tot++;if(out.length<120){const s=Math.max(1,m.index-40);out.push(`<button class="res" data-a="jump" data-p="${B.first+pi}" data-i="${k}" data-f="1"><small>стр. ${B.first+pi} · ${esc(B.chapters[chOf(B.first+pi)].t)}</small>${s>1?'…':''}${esc(x.slice(s,m.index))}<b>${esc(m[0])}</b>${esc(x.slice(m.index+m[0].length,m.index+m[0].length+70))}</button>`)}}}));
  $('#rs').innerHTML=(tot?`<div class="mut small">Найдено: ${tot}${tot>120?' (показаны первые 120)':''}</div>`:'<div class="empty">Ничего не найдено</div>')+out.join('')},250)}}
// ---------- actions ----------
const A={
 tab:a=>setTab(a.dataset.v),cont:()=>{const p=st.pos||{p:B.first,i:0};openReader(chOf(p.p),p.p,p.i)},ch:a=>{const i=+a.dataset.i,p=st.pos;p&&chOf(p.p)===i?openReader(i,p.p,p.i):openReader(i,B.chapters[i].s,null)},
 close:()=>{$('#rd').classList.remove('on');document.body.style.overflow='';getSelection().removeAllRanges();save();setTab(tab)},
 jump:a=>{closeSheet();goTo(+a.dataset.p,+a.dataset.i,true)},search:searchSheet,aa:aaSheet,sx:closeSheet,nsub:a=>{nsub=a.dataset.v;setTab('notes')},
 theme:a=>{st.set.theme=a.dataset.v;applySet();save();aaSheet()},font:a=>{st.set.font=a.dataset.v;applySet();save();aaSheet()},
 bm:()=>{const i=st.marks.findIndex(m=>m.p===curPg);if(i>=0)st.marks.splice(i,1);else{const k=st.pos?.i||0;st.marks.push({id:uid(),p:curPg,i:k,tx:(page(curPg)[k]||'').slice(1,110),ts:Date.now()})}save();$('#bmb').classList.toggle('on',st.marks.some(m=>m.p===curPg))},
 delbm:(a,e)=>{e.stopPropagation();st.marks=st.marks.filter(m=>m.id!==a.dataset.id);save();setTab('notes')},
 delhl:(a,e)=>{e.stopPropagation();delHL(a.dataset.g);closeSheet();if(!$('#rd').classList.contains('on'))setTab('notes')},
 hl:a=>addHL(+a.dataset.c),hln:()=>{const si=selInfo;sheet('<h3>Заметка</h3><textarea id="nt" placeholder="Ваша заметка…"></textarea><div class="sw">'+[0,1,2,3].map(c=>`<button class="dot c${c}" data-a="hlnote" data-c="${c}"></button>`).join('')+'</div><div class="mut small">Выберите цвет, чтобы сохранить</div>');selInfo=si},
 hlnote:a=>{const n=$('#nt').value.trim();closeSheet();addHL(+a.dataset.c,n)},
 hlc:a=>{st.hl.filter(h=>h.g===a.dataset.g).forEach(h=>h.c=+a.dataset.c);hlMap();repaint(st.hl.filter(h=>h.g===a.dataset.g).map(h=>h.p+':'+h.i));save();$$('#sh .dot').forEach(d=>d.style.outline=d.dataset.c===a.dataset.c?'3px solid var(--acc)':'')},
 hls:a=>{const n=$('#nt').value.trim();st.hl.filter(h=>h.g===a.dataset.g).forEach(h=>h.n=n);hlMap();repaint(st.hl.filter(h=>h.g===a.dataset.g).map(h=>h.p+':'+h.i));save();closeSheet()},
 done:()=>{const c=B.chapters[cur];for(let n=c.s;n<=c.e;n++)markRead(n);if(B.chapters[cur+1]){render(cur+1);$('#tx').scrollTop=0;st.pos={p:B.chapters[cur].s,i:0};curPg=0;track()}else A.close()},
 upto:()=>{if(!st.pos)return;if(!confirm('Отметить прочитанными все страницы до стр. '+st.pos.p+'?'))return;for(let n=B.first;n<st.pos.p;n++)markRead(n);setTab('more')},
 reset:()=>{if(confirm('Сбросить все отметки прочитанного? Позиция, закладки и заметки сохранятся.')){st.read={};st.log={};save();setTab('more')}},
 exp:async()=>{const f=new File([JSON.stringify(st)],'progress-'+today()+'.json',{type:'application/json'});try{if(navigator.canShare?.({files:[f]}))return await navigator.share({files:[f]})}catch(e){return}const u=URL.createObjectURL(f),l=document.createElement('a');l.href=u;l.download=f.name;l.click()}};
document.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a&&A[a.dataset.a]&&!(a.closest('#tx')&&a.dataset.a==='bm'&&0)){A[a.dataset.a](a,e)}});
document.addEventListener('visibilitychange',()=>{pgSince=Date.now();if(document.hidden)try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}});
addEventListener('pagehide',()=>{try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}});
boot();
