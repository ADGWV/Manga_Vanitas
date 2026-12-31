function escapeHtml(s){return String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
/* ═══ ADMIN ═══════════════════════════════════════════ */
let CAD='dash';
const ADMIN_TABS=['dash','titles','add','chaps','users','reports'];
function atab(btn,id){
  ADMIN_TABS.forEach(t=>{const el=$('ad-'+t);if(el)el.style.display='none';});
  const target=$('ad-'+id);if(target)target.style.display='block';
  CAD=id;
  document.querySelectorAll('.admin-tabs .tb').forEach(b=>b.classList.remove('on'));
  if(btn)btn.classList.add('on');
  else document.querySelectorAll('.admin-tabs .tb')[ADMIN_TABS.indexOf(id)]?.classList.add('on');
  if(id==='users')loadUsers();
  if(id==='titles')rTitles();
  if(id==='reports'){const p=$('rep-page');if(p)p.value=repRoute();rReports();}
  if(id==='dash')loadReportBadge();
}
/* ═══ DELETE ══════════════════════════════════════════ */
function askDel(type,id,name){
  DELT={type,id};
  $('conf-ms').textContent=`هل متأكد من حذف "${name}"؟ لا يمكن التراجع.`;
  $('conf-ok').onclick=execDel;$('conf-m').classList.add('open');
}
function cconf(e){if(!e||e.target===$('conf-m'))$('conf-m').classList.remove('open');}
async function execDel(){
  if(!DELT) return;
  const {doc,deleteDoc,collection,getDocs}=window.$fb;
  $('conf-ok').innerHTML='<span class="spin"></span>';
  try{
    if(DELT.type==='title'){
      const cs=await getDocs(collection(window.$db,`titles/${DELT.id}/chapters`));
      for(const d of cs.docs)await deleteDoc(doc(window.$db,`titles/${DELT.id}/chapters`,d.id));
      await deleteDoc(doc(window.$db,'titles',DELT.id));
      toast('↑','تم الحذف');await loadTitles();
    }else if(DELT.type==='chap'){
      const [tid,cid]=DELT.id.split('/');
      await deleteDoc(doc(window.$db,`titles/${tid}/chapters`,cid));
      toast('↑','تم الحذف');await loadChaps(tid);
    }
  }catch(e){toast('✕',e.message);}
  $('conf-m').classList.remove('open');$('conf-ok').innerHTML='حذف';DELT=null;
}

/* ═══ CLOUDINARY ══════════════════════════════════════ */
function uploadC(file,pid,wid,fid,tid2){
  return new Promise((res,rej)=>{
    const {name,preset}=window.CLOUD;
    const fd=new FormData();
    fd.append('file',file);fd.append('upload_preset',preset);
    fd.append('public_id',pid.replace(/[^\w]/g,'_'));
    $(wid).style.display='block';
    const xhr=new XMLHttpRequest();
    xhr.open('POST',`https://api.cloudinary.com/v1_1/${name}/image/upload`);
    xhr.upload.onprogress=e=>{if(e.lengthComputable){const p=Math.round(e.loaded/e.total*100);$(fid).style.width=p+'%';$(tid2).textContent=p+'%';}};
    xhr.onload=()=>xhr.status===200?res(JSON.parse(xhr.responseText).secure_url):rej(new Error(xhr.responseText));
    xhr.onerror=()=>rej(new Error('خطأ في الاتصال'));
    xhr.send(fd);
  });
}
function prevc(inp){
  if(!inp.files[0])return;COVF=inp.files[0];
  const url=URL.createObjectURL(COVF);
  $('cprev').innerHTML=`<img src="${url}" style="max-height:120px;border-radius:7px;margin-bottom:5px"><br><span style="font-size:11px;color:var(--muted)">${COVF.name}</span>`;
}
function prevp(files){
  SPGS = Array.from(files);
  renderPagePreviews();
  toast('↑',`تم اختيار ${SPGS.length} صفحة`);
}
function addMorePages(files){
  const newFiles = Array.from(files);
  SPGS = [...SPGS, ...newFiles];
  renderPagePreviews();
  toast('+',`أُضيف ${newFiles.length} صفحة — الإجمالي: ${SPGS.length}`);
}
function clearPages(){
  SPGS=[];
  $('ptrow').innerHTML='';
  $('pg-bar').style.display='none';
  $('pg-counter').style.display='none';
  $('pz-inner').innerHTML='<div class="uz-i" style="font-size:28px;color:var(--muted)">↑</div><div class="uz-t">اسحب الصفحات أو اضغط للاختيار</div><div class="uz-s">يمكنك اختيار أكثر من صورة دفعة واحدة · بالترتيب</div>';
  $('pi').value='';
  toast('↑','تم مسح الصفحات');
}
function renderPagePreviews(){
  const bar=$('pg-bar'),ctr=$('pg-counter'),num=$('pg-num');
  const n=SPGS.length;
  if(!n){bar.style.display='none';ctr.style.display='none';return;}
  bar.style.display='block';
  ctr.style.display='inline-flex';
  num.textContent=n;
  ctr.textContent=n+' صفحة';
  $('pz-inner').innerHTML=`<div class="uz-i">✅</div><div class="uz-t" style="color:var(--green)">${n} صفحة جاهزة للرفع</div><div class="uz-s">اضغط لتغيير الاختيار</div>`;
  $('ptrow').innerHTML=SPGS.map((f,i)=>{
    const url=URL.createObjectURL(f);
    return `<div class="pth" style="position:relative;cursor:pointer" onclick="removePage(${i})" title="اضغط لحذف هذه الصفحة">
      <img src="${url}">
      <div class="pth-n">${i+1}</div>
      <div style="position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;
                  background:rgba(230,57,70,.85);color:#fff;font-size:9px;
                  display:flex;align-items:center;justify-content:center;font-weight:700">✕</div>
    </div>`;
  }).join('');
}
function removePage(idx){
  SPGS.splice(idx,1);
  renderPagePreviews();
  if(!SPGS.length) clearPages();
}
function dov(e,id){e.preventDefault();$(id).classList.add('drag');}
function dlv(id){$(id).classList.remove('drag');}
function dropc(e){e.preventDefault();dlv('cz');if(e.dataTransfer.files[0])prevc({files:e.dataTransfer.files});}
function dropp(e){e.preventDefault();dlv('pz');if(e.dataTransfer.files.length)prevp(e.dataTransfer.files);}

/* ═══ BUG REPORTS (admin only) ════════════════════════ */
// Firestore: bug_reports/{id} = {desc, page, browser, console, imageUrl, uid, email, status:'new'|'fixed', createdAt}
// Rules must allow the owner account only (see the rules snippet in the PR).

function repRoute(){
  const h = location.hash || '';
  return h ? h : '/';
}
function repImgFile(){
  const el = $('rep-img');
  return el && el.files && el.files[0] ? el.files[0] : null;
}
function prevRepImg(){
  const f = repImgFile();
  const box = $('rep-file');
  if(box) box.textContent = f ? (f.name + ' · ' + Math.round(f.size/1024) + ' KB') : '';
}
function showRepMsg(kind, text){
  const m = $('rep-msg');
  if(!m) return;
  m.className = 'rep-msg ' + kind;
  m.textContent = text;
  m.style.display = 'block';
}
function repErrorText(e){
  const raw = (e && (e.code || e.message)) || '';
  const s = String(raw);
  if(s.includes('permission-denied') || s.includes('insufficient permissions')){
    return 'القواعد الحالية بتمنع الوصول لـ bug_reports. لازم تلزق قواعد البلاغات في Firebase Console الأول (النص في وصف الـPR)، وبعدها جرّب تاني.';
  }
  if(s.includes('unavailable') || s.includes('offline')){
    return 'مفيش اتصال بـ Firestore دلوقتي. اتأكد من النت وجرّب تاني.';
  }
  return 'حصل خطأ: ' + (s || 'غير معروف');
}

async function sendReport(){
  const desc = ($('rep-desc').value || '').trim();
  if(!desc){
    showRepMsg('error', 'اكتب وصف المشكلة الأول.');
    $('rep-desc').focus();
    return;
  }
  const btn = $('rep-send');
  btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> جاري الإرسال...';
  const msg = $('rep-msg');
  if(msg) msg.style.display = 'none';
  try{
    let imageUrl = '';
    const f = repImgFile();
    if(f) imageUrl = await uploadC(f, 'bug_' + Date.now(), 'rep-pw', 'rep-pf', 'rep-pt');
    const {collection, addDoc, serverTimestamp} = window.$fb;
    await addDoc(collection(window.$db, 'bug_reports'), {
      desc: desc,
      page: repRoute(),
      browser: navigator.userAgent,
      console: (($('rep-console').value) || '').trim(),
      imageUrl: imageUrl,
      uid: window.ME ? window.ME.uid : '',
      email: window.ME ? window.ME.email : '',
      status: 'new',
      createdAt: serverTimestamp()
    });
    $('rep-desc').value = '';
    $('rep-console').value = '';
    $('rep-img').value = '';
    prevRepImg();
    showRepMsg('ok', 'تم إرسال البلاغ ✓');
    await rReports();
  }catch(e){
    console.error(e);
    showRepMsg('error', repErrorText(e));
  }finally{
    btn.disabled = false;
    btn.innerHTML = 'إرسال البلاغ';
    const pw = $('rep-pw');
    if(pw) pw.style.display = 'none';
  }
}

function repDate(x){
  const s = x && x.seconds;
  if(!s) return '';
  return new Date(s * 1000).toLocaleString('ar-EG', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
}

async function rReports(){
  const box = $('rep-list');
  if(!box) return;
  try{
    const {collection, getDocs} = window.$fb;
    const snap = await getDocs(collection(window.$db, 'bug_reports'));
    const items = [];
    snap.forEach(d => items.push(Object.assign({id: d.id}, d.data())));
    items.sort((a, b) => ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
    const open = items.filter(x => x.status !== 'fixed').length;
    const cnt = $('rep-cnt');
    if(cnt) cnt.textContent = items.length ? (items.length + ' بلاغ · ' + open + ' مفتوح') : '';
    setReportBadge(open);
    if(!items.length){
      box.innerHTML = '<div class="rep-empty">مفيش بلاغات لسه.</div>';
      return;
    }
    box.innerHTML = items.map(x => {
      const fixed = x.status === 'fixed';
      const ua = String(x.browser || '');
      const short = ua.length > 60 ? ua.slice(0, 60) + '…' : ua;
      return `<div class="rep-item ${fixed ? 'fixed' : ''}">
        <div class="rep-head">
          <span class="rep-status ${fixed ? 'fixed' : 'new'}">${fixed ? 'اتصلح' : 'جديد'}</span>
          <span class="rep-date">${repDate(x.createdAt)}</span>
        </div>
        <div class="rep-desc">${escapeHtml(x.desc || '')}</div>
        <div class="rep-meta">
          <span>الصفحة: <b dir="ltr">${escapeHtml(x.page || '/')}</b></span>
          ${x.email ? `<span>${escapeHtml(x.email)}</span>` : ''}
        </div>
        ${x.console ? `<pre class="rep-console">${escapeHtml(x.console)}</pre>` : ''}
        ${x.imageUrl ? `<a class="rep-img" href="${x.imageUrl}" target="_blank" rel="noopener"><img src="${x.imageUrl}" alt=""></a>` : ''}
        <div class="rep-foot">
          <span class="rep-ua" title="${escapeHtml(ua)}">${escapeHtml(short)}</span>
          <button class="ba2 sm ${fixed ? '' : 'bar'}" onclick="setReportStatus('${x.id}','${fixed ? 'new' : 'fixed'}')">${fixed ? 'رجّع للجديد' : 'اتصلح ✓'}</button>
        </div>
      </div>`;
    }).join('');
  }catch(e){
    console.error(e);
    box.innerHTML = `<div class="rep-msg error">${escapeHtml(repErrorText(e))}</div>`;
    setReportBadge(0);
  }
}

async function setReportStatus(id, status){
  try{
    const {doc, updateDoc} = window.$fb;
    await updateDoc(doc(window.$db, 'bug_reports', id), {status: status});
    toast('✓', status === 'fixed' ? 'اتعلّم كمتصلح' : 'رجّعناه جديد');
    await rReports();
  }catch(e){
    console.error(e);
    toast('✕', repErrorText(e));
  }
}

function setReportBadge(n){
  const b = $('rep-badge');
  if(!b) return;
  if(n > 0){ b.textContent = n; b.style.display = 'inline-block'; }
  else { b.style.display = 'none'; }
}
async function loadReportBadge(){
  try{
    const {collection, getDocs} = window.$fb;
    const snap = await getDocs(collection(window.$db, 'bug_reports'));
    let n = 0;
    snap.forEach(d => { if((d.data().status || 'new') !== 'fixed') n++; });
    setReportBadge(n);
  }catch(e){ setReportBadge(0); }
}
