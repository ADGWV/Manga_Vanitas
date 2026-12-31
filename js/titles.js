/* ═══ LOAD ════════════════════════════════════════════ */
async function loadTitles(){
  skels('hg',8); skels('ng',6);
  try {
    const {collection,getDocs}=window.$fb;
    const snap=await getDocs(collection(window.$db,'titles'));
    TITLES=[]; let ct=0;
    snap.forEach(d=>{const t={...d.data(),id:d.id};TITLES.push(t);ct+=t.chaptersCount||0;});
    const vis=visibleTitles();
    $('hn-t').textContent='+'+vis.length;
    $('hn-c').textContent='+'+ct;
    rGrid('hg',vis);
    rGrid('ng',[...vis].reverse().slice(0,6));
    $('as-t').textContent=TITLES.length;
    $('as-c').textContent=ct;
    rAdDash(); rTitles(); fillSel();
  } catch(e){
    console.error('loadTitles error:', e);
    $('hg').innerHTML=`<div class="empty" style="grid-column:1/-1"><div class="ei" style="font-size:28px;opacity:.3">!</div><p style="color:var(--muted);font-size:12px">${e.message}</p></div>`;
  }
}

async function loadUsers(){
  const {collection,getDocs}=window.$fb;
  try {
    const snap=await getDocs(collection(window.$db,'users'));
    $('as-u').textContent=snap.size;
    $('u-cnt').textContent=snap.size+' مستخدم';
    const us=[]; snap.forEach(d=>us.push({...d.data(),id:d.id}));
    const ownerEmail = window.ADMIN;
    $('u-list').innerHTML=us.length?us.map(u=>{
      const isOwner = u.email === ownerEmail;
      const isAdm = u.role === 'admin';
      return `
      <div class="urow">
        <div class="uavt">${(u.name||u.email||'?')[0].toUpperCase()}</div>
        <div style="flex:1;min-width:0">
          <div class="unm3">${u.name||'بدون اسم'}${isOwner?` <span style="background:var(--red);color:#fff;font-size:9px;padding:1px 6px;border-radius:4px;font-weight:700">مالك</span>`:isAdm?` <span style="background:#2563eb;color:#fff;font-size:9px;padding:1px 6px;border-radius:4px;font-weight:700">أدمن</span>`:''}
          </div>
          <div class="uem">${u.email||u.id}</div>
        </div>
        <span class="urole ${isAdm?'adm':''}">${isAdm?'أدمن':'مستخدم'}</span>
        ${!isAdm?`<button class="ba2 bagr sm" onclick="mkAdm('${u.id}')">أدمن ↑</button>`:''}
        ${isAdm&&!isOwner?`<button class="ba2 bad sm" onclick="rmAdm('${u.id}','${u.name||u.email||''}')">إزالة</button>`:''}
      </div>`;
    }).join(''):'<p style="color:var(--muted);text-align:center;padding:16px">لا يوجد مستخدمون</p>';
  } catch(e){}
}

async function loadChaps(tid){
  const {collection,getDocs,query,orderBy,doc,updateDoc}=window.$fb;
  $('ch-list').innerHTML='<p style="color:var(--muted)">جاري التحميل...</p>';
  try {
    const snap=await getDocs(query(collection(window.$db,`titles/${tid}/chapters`),orderBy('number')));
    const ch=[]; snap.forEach(d=>ch.push({...d.data(),id:d.id}));
    const realCount=ch.length;
    $('ch-cnt').textContent=realCount+' فصل';
    // Chapter count is derived from the chapters list; nothing is written back to Firestore
    const t=TITLES.find(x=>x.id===tid);
    if(t) t.chaptersCount=realCount;
    $('ch-list').innerHTML=realCount?ch.map(c=>`
      <div class="chrow">
        <div class="ch-n">${c.number}</div>
        <div style="flex:1"><div class="ch-nm">${c.name||'الفصل '+c.number}</div><div class="ch-pg">${(c.pages||[]).length} صفحة ${c.sourceUrl?`· <a href="${c.sourceUrl}" target="_blank" style="color:var(--muted);font-size:10px">رابط ↗</a>`:''}</div></div>
        <div style="display:flex;gap:5px">
          <button class="ba2 bag sm ch-edit-btn" data-tid="${tid}" data-cid="${c.id}" data-num="${c.number}" data-pgcount="${(c.pages||[]).length}">✏️</button>
          <button class="ba2 bad sm" onclick="askDel('chap','${tid}/${c.id}','الفصل ${c.number}')"><svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6M14 11v6'/><path d='M9 6V4h6v2'/></svg></button>
        </div>
      </div>`).join(''):'<p style="color:var(--muted);text-align:center;padding:14px">لا توجد فصول بعد</p>';
    // Bind edit buttons via event delegation (avoids quote escaping issues)
    $('ch-list').querySelectorAll('.ch-edit-btn').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const chData = ch.find(x=>x.id===btn.dataset.cid);
        openChapEdit(btn.dataset.tid, btn.dataset.cid, btn.dataset.num, chData?.name||'', btn.dataset.pgcount, chData?.pages||[]);
      });
    });
  } catch(e){$('ch-list').innerHTML=`<p style="color:var(--muted)">خطأ: ${e.message}</p>`;}
}

window.addEventListener('DOMContentLoaded',()=>{
  window._authReady.then(() => { loadTitles(); initNSFW(); });
  loadUsers();
  initNSFW();
  initRouting();
  // Restore saved theme
  const saved=localStorage.getItem('theme');
  if(saved){document.documentElement.setAttribute('data-theme',saved);updThemeUI(saved==='dark');}
  const dark=document.documentElement.getAttribute('data-theme')==='dark';
  const tbtn=$('tbtn');
  if(tbtn) tbtn.innerHTML=`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${dark?'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>':'<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'}</svg> ${dark?'الوضع الداكن':'الوضع الفاتح'}`;
});

/* ═══ RENDER ══════════════════════════════════════════ */
function rGrid(id,items){
  const el=$(id); if(!el) return;
  if(!items.length){el.innerHTML=`<div class="empty"><div class="ei" style="font-size:28px;opacity:.3">—</div><p>${'لا توجد عناوين'}</p></div>`;return;}
  el.innerHTML=items.map(t=>{
    const prog=window.MY_LIST[t.id];
    const pct=prog&&t.chaptersCount?(Math.min(100,Math.round((prog.progress/t.chaptersCount)*100))):-1;
    return `
    <div class="card" onclick="showDet('${t.id}')">
      <div class="ci">
        <img src="${t.coverUrl||''}" alt="${t.nameAr||''}" loading="lazy"
          onerror="this.parentElement.innerHTML='<div style=\\'display:flex;align-items:center;justify-content:center;height:100%;font-size:20px;background:var(--brd);color:var(--muted)\\'>؟</div>'">
        <span class="cb-tag ${TC(t.type)}">${TL(t.type)}</span>
        ${pct>=0?`<span style="position:absolute;bottom:5px;left:5px;background:rgba(0,0,0,.75);color:#fff;font-size:9px;font-weight:700;padding:1px 5px;border-radius:4px">${pct}%</span>`:''}
      </div>
      <div class="cb">
        <div class="cn">${t.nameAr||'—'}</div>
        <div class="cf">
          <span class="cr2">${t.rating?'⭐ '+t.rating:'—'}</span>
          <span class="ce">${t.chaptersCount||0} ${t.type==='anime'?'حلقة':'فصل'}</span>
        </div>
      </div>
    </div>`}).join('');
  fi(el.querySelectorAll('.card'));
}

function fi(cards){
  const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.style.opacity='1';e.target.style.transform='translateY(0)'}}),{threshold:.1});
  cards.forEach((c,i)=>{c.style.opacity='0';c.style.transform='translateY(12px)';c.style.transition=`opacity .35s ease ${i*.035}s,transform .35s ease ${i*.035}s`;obs.observe(c);});
}

function skels(id,n){const el=$(id);if(el)el.innerHTML=Array(n).fill('<div class="skel"><div class="ski"></div><div class="skl"></div><div class="skl s"></div></div>').join('');}
function htab(btn,f){btn.closest('.tabs').querySelectorAll('.tb').forEach(b=>b.classList.remove('on'));btn.classList.add('on');const vis=visibleTitles();rGrid('hg',f==='all'?vis:vis.filter(t=>t.type===f));}

/* ═══ SEARCH ══════════════════════════════════════════ */
function rSearch(){
  const ch=$('fc');
    const CHIPS_S=[{id:"all",l:"الكل"},{id:"manga",l:"مانجا"},{id:"manhwa",l:"مانهوا"},{id:"anime",l:"أنمي"},{id:"completed",l:"مكتمل"},{id:"ongoing",l:"جاري"}];
  if(ch) ch.innerHTML=CHIPS_S.map(c=>`<button class="chip ${c.id===F?'on':''}" onclick="sf('${c.id}')">${c.l}</button>`).join('');
  let res=visibleTitles();
  if(Q.trim()){const q=Q.toLowerCase();res=res.filter(t=>(t.nameAr||'').toLowerCase().includes(q)||(t.nameEn||'').toLowerCase().includes(q)||(t.genres||[]).some(g=>g.toLowerCase().includes(q)));}
  if(F==='manga')res=res.filter(t=>t.type==='manga');
  if(F==='manhwa')res=res.filter(t=>t.type==='manhwa');
  if(F==='anime')res=res.filter(t=>t.type==='anime');
  if(F==='completed')res=res.filter(t=>t.status==='مكتمل'||t.status==='completed');
  if(F==='ongoing')res=res.filter(t=>t.status==='جاري'||t.status==='ongoing'||t.status==='Ongoing');
  $('s-cnt').textContent=res.length+' نتيجة';
  $('s-ti').textContent=Q?`نتائج "${Q}"`:'كل العناوين';
  const g=$('sg'),e=$('s-emp');
  if(res.length){g.style.display='grid';e.style.display='none';rGrid('sg',res);}
  else{g.style.display='none';e.style.display='block';}
}
function sf(f){F=f;if(CUR!=='search')go('search');else rSearch();}
function ds(q){Q=q;if($('nsi'))$('nsi').value=q;if(CUR!=='search')go('search');else rSearch();}
function nq(q){Q=q;if($('si'))$('si').value=q;if(CUR!=='search')go('search');else rSearch();}

/* ═══ DETAIL ══════════════════════════════════════════ */
let _detId=null;
window._ch = undefined; // undefined = never loaded, null = loading/cleared, array = loaded
const genTag = g => `<span class="gt" style="cursor:pointer" onclick="searchByGenre('${g}')">${g}</span>`;
// Genres are sometimes stored as one comma-joined string; split them so each tag wraps on its own.
const genreList = t => (t.genres||[]).flatMap(g=>String(g).split(/[,،]/)).map(s=>s.trim()).filter(Boolean);

async function showDet(id){
  // If titles not loaded yet, wait for them
  if(!TITLES.length){
    go('detail');
    const loadingEl = document.createElement('div');
    loadingEl.style.cssText='display:flex;align-items:center;justify-content:center;height:200px;color:var(--muted)';
    loadingEl.textContent='جاري التحميل...';
    const db2=document.querySelector('#pg-detail .db');
    if(db2) db2.prepend(loadingEl);
    await window._authReady;
    if(!TITLES.length) await loadTitles();
    loadingEl.remove();
  }
  const t=TITLES.find(x=>x.id===id); if(!t) return;
  if(isNSFW(t) && !nsfwUnlocked()){
    toast('18+','هذا العنوان للمحتوى 18+ — سجّل دخولك وفعّل المحتوى من الإعدادات');
    go('home'); return;
  }
  _detId=id; PREV=CUR;
  window._ch=null;
  pushRoute(`/manga/${id}`); // clear old chapters
  $('d-bg').src=$('d-cov').src=t.coverUrl||'';
  $('d-tag').textContent=TL(t.type);
  $('d-nm').textContent=t.nameAr||'—';
  $('d-en').textContent=t.nameEn||'';
  $('d-syn').textContent=t.desc||'—';
  // Desktop sidebar
  $('si-type').textContent=TL(t.type);
  $('si-stat').textContent=TStatus(t.status);
  $('si-auth').textContent=t.studio||'—';
  if($('si-auth2')) $('si-auth2').textContent=t.studio||'—';
  $('si-yr').textContent=t.year||'—';$('si-ch').textContent=t.chaptersCount||0;
  $('si-gen').innerHTML=genreList(t).map(genTag).join('');
  // Mobile info panel
  if($('m-rat'))  $('m-rat').textContent=t.rating?'★ '+t.rating:'—';
  if($('m-type')) $('m-type').textContent=TL(t.type);
  if($('m-stat')) $('m-stat').textContent=TStatus(t.status);
  if($('m-auth')) $('m-auth').textContent=t.studio||'—';
  if($('m-studio')) $('m-studio').textContent=t.studio||'—';
  if($('m-yr'))   $('m-yr').textContent=t.year||'—';
  if($('m-ch'))   $('m-ch').textContent=(t.chaptersCount||0)+' '+(t.type==='anime'?'حلقة':'فصل');
  if($('m-gen'))  $('m-gen').innerHTML=genreList(t).map(genTag).join('');
  rActBtns(id);
  loadLikes(id);
  _cmtTid=id;
  // Comments form visibility
  const cf=$('cmt-form'),cl=$('cmt-login-hint');
  if(window.ME){if(cf)cf.style.display='block';if(cl)cl.style.display='none';}
  else{if(cf)cf.style.display='none';if(cl)cl.style.display='block';}
  go('detail');
  await loadDetChapters(id);
  rGrid('dt-rel',visibleTitles().filter(x=>x.id!==id&&x.type===t.type).slice(0,4));
}

async function loadDetChapters(id){
  $('dt-ch').innerHTML='<div class="empty"><p style="color:var(--muted)">جاري التحميل...</p></div>';
  try {
    const {collection,getDocs,query,orderBy,doc,updateDoc}=window.$fb;
    const snap=await getDocs(query(collection(window.$db,`titles/${id}/chapters`),orderBy('number')));
    const ch=[]; snap.forEach(d=>ch.push({...d.data(),id:d.id}));
    window._ch=ch;
    // Chapter count is derived from the chapters list; nothing is written back to Firestore
    const realCount=ch.length;
    const t=TITLES.find(x=>x.id===id);
    if(t){ t.chaptersCount=realCount; }
    // Update visible counters on detail page
    if($('si-ch')) $('si-ch').textContent=realCount;
    if($('m-ch')) $('m-ch').textContent=realCount+' '+(t?.type==='anime'?'حلقة':'فصل');
    renderChapterList(id, ch);
  } catch(e){$('dt-ch').innerHTML=`<div class="empty"><p style="color:var(--red);font-size:12px">خطأ: ${e.message}</p></div>`;}
}

function renderChapterList(id, ch){
  // Show download bar when chapters exist
  const dlBar=$('dl-bar');
  if(dlBar) dlBar.style.display=ch&&ch.length?'flex':'none';

  if(!ch||!ch.length){
    $('dt-ch').innerHTML='<div class="empty"><div class="ei" style="font-size:28px;opacity:.4">□</div><p>لا توجد فصول</p></div>';
    return;
  }
  $('dt-ch').innerHTML=ch.map((c,idx)=>{
    const free = idx===0;
    const locked = !free && !window.ME;
    const freeLabel = free && !window.ME ? ' · <span style="color:var(--green);font-size:10px">مجاني</span>' : '';
    const chName = c.name||'الفصل '+c.number;
    const dlBtn = (!locked && c.pages && c.pages.length) ?
      `<button onclick="event.stopPropagation();dlChap('${id}',${idx})" title="تحميل" style="padding:4px 7px;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid var(--brd);color:var(--muted);font-size:11px;transition:all .2s" onmouseover="this.style.borderColor='var(--red)';this.style.color='var(--red)'" onmouseout="this.style.borderColor='var(--brd)';this.style.color='var(--muted)'">⬇</button>` : '';
    return `<div class="cr-row ${locked?'locked-row':''}" onclick="${locked?`showLockMsg()`:`openR('${id}',${idx})`}">
      <div class="cn2">${c.number}</div>
      <div style="flex:1">
        <div class="cnm">${chName}</div>
        <div class="cpg">${(c.pages||[]).length} صفحة${freeLabel}</div>
      </div>
      <div style="display:flex;align-items:center;gap:7px">
        ${dlBtn}
        <div class="cpl">${locked?'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>':'▶'}</div>
      </div>
    </div>`;
  }).join('');
}

function searchByGenre(g){
  Q=g;F='all';
  const si=$('si'),nsi=$('nsi');
  if(si)si.value=g; if(nsi)nsi.value=g;
  go('search');
}


/* ═══ MY LIST ═════════════════════════════════════════ */
function rActBtns(id){
  const e=window.MY_LIST[id];
  const BTNS=[
    {s:'watching',ico:'▶',get lbl(){return 'أضف للمتابعة'},main:true},
    {s:'plan',ico:'＋',get lbl(){return 'ناوي أشوف'},main:false},
    {s:'fav',ico:'♡',get lbl(){return 'المفضلة'},main:false},
    {s:'done',ico:'✓',get lbl(){return 'أتممت'},main:false},
  ];
  const html=BTNS.map(b=>{
    const act=e?.status===b.s;
    return `<button class="abtn ${act?'active':b.main?'abtn-pri':''}" onclick="toggleL('${id}','${b.s}')">${act?'✓':b.ico} ${act?'تم الإضافة':b.lbl}</button>`;
  }).join('');
  // Desktop sidebar
  const ab=$('act-btns');
  if(ab) ab.innerHTML=html;
  // Mobile row above chapters
  const mab=$('mob-act-row');
  if(mab) mab.innerHTML=html;
}
async function toggleL(id,status){
  const t=TITLES.find(x=>x.id===id); if(!t) return;
  if(window.MY_LIST[id]?.status===status){delete window.MY_LIST[id];await syncI(id,null);toast('↑','تم الحذف');}
  else{
    const d={status,title:t.nameAr,img:t.coverUrl||'',type:t.type,eps:t.chaptersCount||0,progress:window.MY_LIST[id]?.progress||0};
    window.MY_LIST[id]=d;await syncI(id,d);
    toast('✓',{watching:'أُضيف للمتابعة ✓',plan:'أُضيف للناوي ✓',fav:'أُضيف للمفضلة',done:'مكتمل ✓'}[status]);
  }
  persist();rActBtns(id);
}
async function syncI(id,data){
  if(!window.ME) return;
  const {doc,setDoc,deleteDoc}=window.$fb;
  try{if(data)await setDoc(doc(window.$db,`users/${window.ME.uid}/list`,id),data);else await deleteDoc(doc(window.$db,`users/${window.ME.uid}/list`,id));}catch(e){}
}
function rMyList(tab){
  MLT=tab;
  const items=Object.entries(window.MY_LIST).filter(([,v])=>v.status===tab).map(([id,v])=>({id,...v}));
  const el=$('ml-body'); if(!el) return;
  if(!items.length){el.innerHTML=`<div class="empty"><div class="ei"></div><p>${'القائمة فارغة'}</p><br><button class="btn-r" onclick="go('search')" style="margin-top:12px">${'استكشف'}</button></div>`;return;}
  el.innerHTML=items.map(item=>{
    const pct=Math.min(100,Math.round((item.progress/(item.eps||1))*100));
    return `<div class="mi" onclick="showDet('${item.id}')">
      <div class="mt2"><img src="${item.img}" onerror="this.parentElement.innerHTML='?'"></div>
      <div style="flex:1;min-width:0"><div class="mnm">${item.title}</div><div class="mpr">الفصل ${item.progress||0} من ${item.eps||'?'}</div><div class="mpb"><div class="mpf" style="width:${pct}%"></div></div></div>
      <button class="mdl" onclick="event.stopPropagation();delI('${item.id}')"><svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6M14 11v6'/><path d='M9 6V4h6v2'/></svg></button>
    </div>`;
  }).join('');
}
function mltab(btn,tab){btn.closest('.tabs').querySelectorAll('.tb').forEach(b=>b.classList.remove('on'));btn.classList.add('on');rMyList(tab);}
async function delI(id){delete window.MY_LIST[id];persist();await syncI(id,null);rMyList(MLT);toast('↑','تم الحذف');}
