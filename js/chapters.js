/* ═══ READER ══════════════════════════════════════════ */
function openR(tid,idx){
  // Lock check: index > 0 requires login
  if(idx > 0 && !window.ME){
    showLockMsg();
    return;
  }
  RTID=tid;RI=idx;RC=window._ch||[];PREV=CUR;go('reader');rReader();
}
/* ═══ READER MODE ═════════════════════════════════════ */
let RMODE = localStorage.getItem('rmode')||'scroll'; // 'scroll' or 'page'
let RPAGE = 0; // current page index in page mode
let _rtimeInterval = null;

function toggleRMode(){
  RMODE = RMODE==='scroll'?'page':'scroll';
  localStorage.setItem('rmode', RMODE);
  rReader();
}

function updateRTime(){
  const el=$('r-time'); if(!el) return;
  const now=new Date();
  el.textContent=now.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
}

function startRTime(){
  updateRTime();
  if(_rtimeInterval) clearInterval(_rtimeInterval);
  _rtimeInterval = setInterval(updateRTime, 30000);
}

function rReader(){
  if(!RC.length) return;
  const c=RC[RI],t=TITLES.find(x=>x.id===RTID);
  $('r-nm').textContent=t?.nameAr||'—';
  $('r-ch').textContent=c.name||'الفصل '+c.number;
  $('r-cnt').textContent=`${RI+1} / ${RC.length}`;
  $('r-info').textContent=`الفصل ${RI+1} من ${RC.length}`;
  const pgs=c.pages||[];
  RPAGE=0;

  // Update mode button
  const mb=$('rmode-btn');
  if(mb) mb.textContent = RMODE==='scroll'?'صفحة بصفحة':'تمرير';

  // Start clock
  startRTime();

  if(RMODE==='page'){
    // Page-by-page mode
    const pw=$('r-pgs');
    pw.className='pw paged';
    if(!pgs.length){pw.innerHTML='<div class="empty"><p>لا توجد صفحات</p></div>';return;}
    pw.innerHTML = pgs.map((u,i)=>`<img class="pimg${i>0?' hidden':''}" src="${u}" alt="صفحة ${i+1}" draggable="false" onerror="this.classList.add('hidden');rPageNav(1)">`).join('')
      + `<div class="swipe-zone left" onclick="rPageNav(1)"></div>`
      + `<div class="swipe-zone right" onclick="rPageNav(-1)"></div>`;
    updatePageNo(pgs.length);
    // Touch swipe
    let tx=0;
    pw.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
    pw.addEventListener('touchend',e=>{
      const dx=tx-e.changedTouches[0].clientX;
      if(Math.abs(dx)>50) rPageNav(dx>0?1:-1);
    },{passive:true});
  } else {
    // Scroll mode
    const pw=$('r-pgs');
    pw.className='pw';
    pw.innerHTML=pgs.length?pgs.map((u,i)=>`<img class="pimg" src="${u}" alt="صفحة ${i+1}" loading="lazy" onerror="this.style.display='none'">`).join(''):'<div class="empty"><div class="ei" style="font-size:28px;opacity:.3">—</div><p>لا توجد صفحات</p></div>';
    updatePageNo(pgs.length);
  }

  if(window.ME&&window.MY_LIST[RTID]){window.MY_LIST[RTID].progress=RI+1;persist();}
}

function updatePageNo(total){
  const el=$('r-pageno'); if(!el) return;
  el.textContent = RMODE==='page'?`${RPAGE+1} / ${total}`:`${RC[RI]?.pages?.length||0} ${'صفحة'}`;
}

function rPageNav(dir){
  const pgs=RC[RI]?.pages||[];
  const imgs=$('r-pgs')?.querySelectorAll('.pimg');
  if(!imgs||!imgs.length) return;
  const newP=RPAGE+dir;
  if(newP<0){rnav(-1);return;}
  if(newP>=pgs.length){rnav(1);return;}
  imgs[RPAGE].classList.add('hidden');
  RPAGE=newP;
  imgs[RPAGE].classList.remove('hidden');
  updatePageNo(pgs.length);
}

function rnav(d){
  const n=RI+d;
  if(n<0||n>=RC.length){toast(d>0?'✓':'!',d>0?'آخر فصل':'أول فصل');return;}
  // Lock check for non-first chapters
  if(n > 0 && !window.ME){
    go(PREV||'detail');
    showLockMsg();
    return;
  }
  RI=n;rReader();const pw=$('r-pgs');if(pw)pw.parentElement.scrollTo({top:0});window.scrollTo({top:0});
}

/* ═══ CHAPTER EDIT ════════════════════════════════════ */
let _ceditTid=null, _ceditCid=null, _ceditPages=[], _ceditNewFiles=[], _ceditNewUrls=[], _ceditMT='img', _ceditPDFF=null, _ceditZIPF=null;

function openChapEdit(tid, cid, num, name, pgCount, existingPages){
  _ceditTid=tid; _ceditCid=cid; _ceditNewFiles=[]; _ceditNewUrls=[]; _ceditPDFF=null; _ceditZIPF=null;
  $('chedit-title').textContent=`تعديل الفصل ${num}`;
  $('chedit-name').value=name||`الفصل ${num}`;
  $('cedit-url-inp').value='';
  $('cedit-new-preview').style.display='none';
  $('cedit-pw').style.display='none';
  $('chedit-pgcount').textContent=`${pgCount} صفحة`;
  $('cedit-pdf-info').textContent='';$('cedit-zip-info').textContent='';
  setCEditMT('img');
  if(existingPages && existingPages.length){
    _ceditPages=[...existingPages];
    renderChapEditPages();
  } else {
    loadChapPages(tid,cid);
  }
  $('chedit-m').classList.add('open');
}

async function loadChapPages(tid,cid){
  const {doc,getDoc}=window.$fb;
  $('chedit-pglist').innerHTML='<div style="color:var(--muted);font-size:12px;padding:8px">جاري التحميل...</div>';
  try{
    const d=await getDoc(doc(window.$db,`titles/${tid}/chapters`,cid));
    _ceditPages=d.exists()?(d.data().pages||[]):[];
    renderChapEditPages();
  }catch(e){$('chedit-pglist').innerHTML=`<div style="color:var(--red);font-size:11px">${e.message}</div>`;}
}

function renderChapEditPages(){
  const n=_ceditPages.length;
  $('chedit-pgcount').textContent=`${n} صفحة`;
  if(!n){$('chedit-pglist').innerHTML='<div style="color:var(--muted);font-size:12px;padding:8px;text-align:center">لا توجد صفحات</div>';return;}
  $('chedit-pglist').innerHTML=_ceditPages.map((url,i)=>`
    <div style="position:relative;aspect-ratio:3/4">
      <img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:5px" loading="lazy">
      <button onclick="removeCEditPage(${i})" style="position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:rgba(230,57,70,.9);border:none;color:#fff;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1">✕</button>
      <div style="position:absolute;bottom:2px;right:3px;background:rgba(0,0,0,.7);color:#fff;font-size:9px;padding:1px 4px;border-radius:3px">${i+1}</div>
    </div>`).join('');
}

function removeCEditPage(i){
  _ceditPages.splice(i,1);
  renderChapEditPages();
}

function setCEditMT(m){
  _ceditMT=m;
  ['img','pdf','zip','url'].forEach(t=>{
    $(`cedit-t-${t}`)?.classList.toggle('on',t===m);
    $(`cedit-${t}`)&&($(`cedit-${t}`).style.display=t===m?'block':'none');
  });
}

function setCEditPages(files){
  _ceditNewFiles=Array.from(files);
  showCEditNewPreview(_ceditNewFiles.map(f=>URL.createObjectURL(f)));
}

function setCEditPDF(f){
  if(!f)return;
  _ceditPDFF=f;
  $('cedit-pdf-info').textContent=`📄 ${f.name} · ${(f.size/1024/1024).toFixed(2)} MB`;
}

function setCEditZIP(f){
  if(!f)return;
  _ceditZIPF=f;
  $('cedit-zip-info').textContent=`🗜 ${f.name} · ${(f.size/1024/1024).toFixed(2)} MB`;
}

function showCEditNewPreview(urls){
  if(!urls.length){$('cedit-new-preview').style.display='none';return;}
  $('cedit-new-preview').style.display='block';
  $('cedit-new-count').textContent=urls.length;
  $('cedit-new-thumbs').innerHTML=urls.map(u=>`<img src="${u}" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:5px">`).join('');
}

async function saveChapEdit(){
  const btn=$('chedit-save');
  btn.disabled=true;btn.innerHTML='<span class="spin"></span> جاري...';
  $('cedit-pw').style.display='none';
  try{
    let newUrls=[];
    // Upload new pages based on method
    if(_ceditMT==='img'&&_ceditNewFiles.length){
      const tot=_ceditNewFiles.length;
      $('cedit-pw').style.display='block';
      for(let i=0;i<tot;i++){
        $('cedit-pt').textContent=`صفحة ${i+1} من ${tot}`;
        newUrls.push(await uploadC(_ceditNewFiles[i],`ch_edit_${_ceditCid}_p${_ceditPages.length+i+1}_${Date.now()}`,'cedit-pw','cedit-pf','cedit-pt'));
      }
    } else if(_ceditMT==='pdf'&&_ceditPDFF){
      toast('⏳','جاري تحويل PDF...');
      const pages=await extractPDFPages(_ceditPDFF);
      const tot=pages.length;
      $('cedit-pw').style.display='block';
      for(let i=0;i<tot;i++){
        $('cedit-pt').textContent=`صفحة ${i+1} من ${tot}`;
        newUrls.push(await uploadC(pages[i],`ch_edit_${_ceditCid}_p${_ceditPages.length+i+1}_${Date.now()}`,'cedit-pw','cedit-pf','cedit-pt'));
      }
    } else if(_ceditMT==='zip'&&_ceditZIPF){
      toast('⏳','جاري استخراج ZIP...');
      const pages=await extractZIPImages(_ceditZIPF);
      const tot=pages.length;
      $('cedit-pw').style.display='block';
      for(let i=0;i<tot;i++){
        $('cedit-pt').textContent=`صفحة ${i+1} من ${tot}`;
        newUrls.push(await uploadC(pages[i],`ch_edit_${_ceditCid}_p${_ceditPages.length+i+1}_${Date.now()}`,'cedit-pw','cedit-pf','cedit-pt'));
      }
    } else if(_ceditMT==='url'){
      const raw=$('cedit-url-inp').value.trim();
      newUrls=raw.split('\n').map(u=>u.trim()).filter(u=>u.startsWith('http'));
    }

    // Merge: existing (possibly with deletions) + new
    const finalPages=[..._ceditPages,...newUrls];
    const newName=$('chedit-name').value.trim();

    const {doc,updateDoc}=window.$fb;
    await updateDoc(doc(window.$db,`titles/${_ceditTid}/chapters`,_ceditCid),{
      pages:finalPages,
      name:newName
    });

    toast('✓',`تم الحفظ! ${finalPages.length} صفحة`);
    closeChapEdit();
    await loadChaps(_ceditTid);
  }catch(e){toast('✕','خطأ: '+e.message);console.error(e);}
  finally{btn.disabled=false;btn.innerHTML='💾 حفظ التعديلات';}
}

function closeChapEdit(){
  $('chedit-m').classList.remove('open');
  _ceditTid=null;_ceditCid=null;_ceditNewFiles=[];_ceditPDFF=null;_ceditZIPF=null;
  $('cedit-new-preview').style.display='none';
  $('cedit-pw').style.display='none';
}

async function fixAllChapterCounts(){
  const btn=$('fix-cnt-btn');
  const res=$('fix-cnt-res');
  btn.disabled=true;btn.innerHTML='<span class="spin"></span> جاري...';
  res.textContent='';
  const {collection,getDocs,doc,updateDoc}=window.$fb;
  try{
    let fixed=0;
    for(const t of TITLES){
      const snap=await getDocs(collection(window.$db,`titles/${t.id}/chapters`));
      const realCount=snap.size;
      if(t.chaptersCount!==realCount){
        await updateDoc(doc(window.$db,'titles',t.id),{chaptersCount:realCount});
        t.chaptersCount=realCount;
        fixed++;
      }
    }
    rTitles();
    res.textContent=`✓ تم إصلاح ${fixed} عنوان`;
    res.style.color='var(--green)';
    toast('✓',`تم إصلاح ${fixed} عنوان`);
  }catch(e){res.textContent='خطأ: '+e.message;res.style.color='var(--red)';}
  finally{btn.disabled=false;btn.innerHTML='🔄 إصلاح عدادات الفصول';}
}

function rAdDash(){
  $('ad-rec').innerHTML=[...TITLES].reverse().slice(0,5).map(t=>`
    <div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--brd)">
      <img src="${t.coverUrl||''}" onerror="this.style.display='none'" style="width:32px;height:46px;border-radius:4px;object-fit:cover">
      <div style="flex:1"><div style="font-size:13px;font-weight:700">${t.nameAr}</div><div style="font-size:11px;color:var(--muted)">${TL(t.type)} · ${t.status||'—'}</div></div>
      <span class="tbg ${TAC(t.type)}">${TL(t.type)}</span>
    </div>`).join('')||'<p style="color:var(--muted);text-align:center;padding:16px">لا توجد عناوين</p>';
}
function rTitles(){
  const tb=$('ttb'); if(!tb) return;
  if(!TITLES.length){tb.innerHTML=`<tr><td colspan="6" style="text-align:center;padding:22px;color:var(--muted)">${'لا توجد عناوين'}</td></tr>`;return;}
  
  tb.innerHTML=TITLES.map(t=>`
    <tr>
      <td><img src="${t.coverUrl||''}" class="tc" onerror="this.style.display='none'"></td>
      <td><div style="font-weight:700">${t.nameAr}</div><div style="font-size:11px;color:var(--muted)">${t.nameEn||''}</div></td>
      <td><span class="tbg ${TAC(t.type)}">${TL(t.type)}</span></td>
      <td style="color:var(--muted);font-size:12px">${t.chaptersCount||0}</td>
      <td style="font-size:12px;color:${t.status==='جاري'||t.status==='ongoing'?'var(--green)':'var(--muted)'}">${TStatus(t.status)||'—'}</td>
      <td style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="ba2 bag sm" onclick="editT('${t.id}')"><svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'/></svg></button>
        <button class="ba2 bad sm" onclick="askDel('title','${t.id}','${t.nameAr}')"><svg width='13' height='13' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><polyline points='3 6 5 6 21 6'/><path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6'/><path d='M10 11v6M14 11v6'/><path d='M9 6V4h6v2'/></svg></button>
      </td>
    </tr>`).join('');
}
function fillSel(){
  const s=$('csel'); if(!s) return;
  s.innerHTML='<option value="">-- اختر عنواناً --</option>'+TITLES.map(t=>`<option value="${t.id}">${t.nameAr}</option>`).join('');
}
async function selT(id){
  if(!id){$('cup').style.display='none';$('clist').style.display='none';return;}
  $('cup').style.display='block';$('clist').style.display='block';
  $('ch-tnm').textContent=TITLES.find(x=>x.id===id)?.nameAr||'—';
  await loadChaps(id);
}
async function saveTitle(){
  const ar=$('t-ar').value.trim(),desc=$('t-desc').value.trim();
  if(!ar||!desc){toast('✕','يرجى ملء الاسم والوصف');return;}
  const btn=$('stb');btn.disabled=true;btn.innerHTML='<span class="spin"></span> جاري...';
  try{
    const {collection,addDoc,doc,updateDoc,serverTimestamp}=window.$fb;
    let cu=$('eid').dataset.cover||'';
    if(COVF) cu=await uploadC(COVF,'cover_'+Date.now(),'cpw','cpf','cpt');
    else if(window._importCoverUrl) cu=window._importCoverUrl;
    const nsfw=$('t-nsfw')?$('t-nsfw').checked:false;
    let genres=$('t-gen').value.split('،').map(g=>g.trim()).filter(Boolean);
    if(nsfw && !genres.includes('18+')) genres.unshift('18+');
    if(!nsfw) genres=genres.filter(g=>!['18+','هنتاي','إيتشي'].includes(g));
    const data={nameAr:ar,nameEn:$('t-en').value.trim(),type:$('t-type').value,status:$('t-stat').value,
                studio:$('t-auth').value.trim(),year:parseInt($('t-yr').value)||new Date().getFullYear(),
                genres,desc,rating:parseFloat($('t-rat').value)||null,nsfw,coverUrl:cu,updatedAt:serverTimestamp()};
    const eid=$('eid').value;
    if(eid){
      await updateDoc(doc(window.$db,'titles',eid),data);
      toast('✓','تم التحديث!');
    } else {
      // Add title
      const importChaps = window._importChaps||[];
      data.chaptersCount=importChaps.length;
      data.createdAt=serverTimestamp();
      const ref=await addDoc(collection(window.$db,'titles'),data);
      const tid=ref.id;
      // Save imported chapters (without pages — pages added via CBZ/URL later)
      if(importChaps.length){
        const base=window._importBase||'';
        for(const ch of importChaps){
          await addDoc(collection(window.$db,`titles/${tid}/chapters`),{
            number:ch.number,
            name:ch.name||`الفصل ${ch.number}`,
            pages:[],
            sourceUrl: ch.url?(base+ch.url):'',
            cbzFile: ch.file||'',
            createdAt:serverTimestamp()
          });
        }
        toast('✓',`تم إضافة "${ar}" مع ${importChaps.length} فصل ✓`);
      } else {
        toast('✓','تم الإضافة!');
      }
    }
    // Clear import state
    window._importCoverUrl=null;window._importChaps=null;window._importBase=null;
    $('ktsu-json').value='';$('ktsu-res').textContent='';
    resetTF();await loadTitles();atab(null,'titles');
  }catch(e){toast('✕','خطأ: '+e.message);console.error(e);}
  finally{btn.disabled=false;btn.innerHTML='حفظ';}
}
function editT(id){
  const t=TITLES.find(x=>x.id===id); if(!t) return;
  $('eid').value=id;$('eid').dataset.cover=t.coverUrl||'';
  $('t-ar').value=t.nameAr||'';$('t-en').value=t.nameEn||'';
  $('t-type').value=t.type||'manga';$('t-stat').value=t.status||'جاري';
  $('t-auth').value=t.studio||'';$('t-yr').value=t.year||'';
  const dg=(t.genres||[]).filter(g=>g!=='18+').join('، ');
  $('t-gen').value=dg;$('t-desc').value=t.desc||'';
  $('t-rat').value=t.rating||'';
  if($('t-nsfw'))$('t-nsfw').checked=!!(t.nsfw||(t.genres||[]).includes('18+'));
  $('add-h').textContent='تعديل: '+t.nameAr;
  if(t.coverUrl)$('cprev').innerHTML=`<img src="${t.coverUrl}" style="max-height:110px;border-radius:7px;margin-bottom:5px">`;
  atab(null,'add');window.scrollTo({top:0,behavior:'smooth'});
}
/* ═══ KOTATSU IMPORT ══════════════════════════════════ */
async function importKotatsu(){
  const raw = $('ktsu-json').value.trim();
  const res = $('ktsu-res');
  if(!raw){res.textContent='الصق JSON أولاً';res.style.color='var(--red)';return;}
  let obj;
  try{ obj=JSON.parse(raw); }
  catch(e){res.textContent='JSON غير صحيح';res.style.color='var(--red)';return;}

  res.textContent='⏳ جاري الاستيراد...';res.style.color='var(--muted)';

  // ── Fill title fields ──
  $('t-ar').value = obj.title||'';
  $('t-en').value = obj.title_alt||obj.title||'';
  $('t-desc').value = obj.description||'';
  $('t-auth').value = (obj.authors||[]).join('، ')||'';
  $('t-rat').value = obj.rating?Math.round(obj.rating*10*10)/10:'';
  if($('t-nsfw'))$('t-nsfw').checked = !!obj.nsfw;

  // State
  const stateMap={'ONGOING':'جاري','FINISHED':'مكتمل','PAUSED':'متوقف','ABANDONED':'متوقف'};
  const stat=$('t-stat');
  const mappedStat=stateMap[obj.state]||'جاري';
  for(const o of stat.options) if(o.value===mappedStat){stat.value=mappedStat;break;}

  // Tags
  const tags=(obj.tags||[]).map(t=>t.title).filter(Boolean);
  $('t-gen').value=tags.join('، ');

  // Source type guess
  const src=(obj.source||'').toLowerCase();
  const typeMap={'manhwa':'manhwa','manhua':'manhua','anime':'anime'};
  let guessedType='manga';
  for(const [k,v] of Object.entries(typeMap)){if(src.includes(k)||tags.some(t=>t.includes(k))){guessedType=v;break;}}
  $('t-type').value=guessedType;

  // Chapters count
  const chaps=obj.chapters?Object.values(obj.chapters):[];
  $('t-yr').value='';

  // ── Cover ──
  if(obj.cover){
    // Show cover preview
    const cprev=$('cprev');
    cprev.innerHTML=`<img src="${obj.cover}" style="width:100%;height:100%;object-fit:cover;border-radius:8px" onerror="this.parentElement.innerHTML='<div style=\\'padding:10px;color:var(--muted);font-size:11px\\'>تعذر تحميل الغلاف</div>'">`;
    // Store cover URL for saving
    window._importCoverUrl = obj.cover;
    COVF = null; // no file, we'll use URL directly
  }

  // ── Store chapters for later upload ──
  window._importChaps = chaps.sort((a,b)=>a.number-b.number);

  // ── Source base URL ──
  window._importBase = obj.public_url ? new URL(obj.public_url).origin : '';

  const chapCount=chaps.length;
  res.textContent=`✓ جاهز — ${chapCount} فصل · اضغط "حفظ" لإضافة العنوان`;
  res.style.color='var(--green)';

  // Show chapter count hint
  if($('t-ar').value) $('add-h').textContent=`إضافة: ${$('t-ar').value}`;

  toast('✓',`تم استيراد "${obj.title}" — ${chapCount} فصل`);
}

function resetTF(){
  COVF=null;$('eid').value='';$('eid').dataset.cover='';
  ['t-ar','t-en','t-auth','t-yr','t-gen','t-desc','t-rat'].forEach(i=>$(i).value='');
  $('t-type').value='manga';$('t-stat').value='جاري';
  if($('t-nsfw'))$('t-nsfw').checked=false;
  $('add-h').textContent='إضافة عنوان جديد';
  $('cprev').innerHTML='<div class="uz-i" style="font-size:28px;color:var(--muted)">↑</div><div class="uz-t">اسحب الغلاف أو اضغط</div><div class="uz-s">PNG · JPG · WEBP</div>';
  $('cpw').style.display='none';
}

async function mkAdm(uid){
  if(!window.IS_ADMIN){toast('✕','ليس لديك صلاحية');return;}
  const {doc,updateDoc}=window.$fb;
  try{
    await updateDoc(doc(window.$db,'users',uid),{role:'admin'});
    toast('✓','تم منح الصلاحية ✓');
    loadUsers();
  }catch(e){
    toast('✕','خطأ في الصلاحيات — تأكد من تحديث Firestore Rules');
    console.error('mkAdm error:',e);
  }
}

async function rmAdm(uid, name){
  if(!window.IS_ADMIN){toast('✕','ليس لديك صلاحية');return;}
  if(uid === window.ME?.uid){toast('!','لا يمكنك إزالة صلاحيتك');return;}
  const confirm = window.confirm(`إزالة صلاحية الأدمن من "${name}"؟`);
  if(!confirm) return;
  const {doc,updateDoc}=window.$fb;
  try{
    await updateDoc(doc(window.$db,'users',uid),{role:'user'});
    toast('✓','تم إزالة الصلاحية');
    loadUsers();
  }catch(e){
    toast('✕','خطأ: '+e.message);
  }
}

/* ═══ UPLOAD METHOD TABS ══════════════════════════════ */
let CUR_UMT = 'img'; // current upload method
function setUMT(m){
  CUR_UMT=m;
  ['img','pdf','zip','url','json'].forEach(t=>{
    $(`umt-${t}`)?.classList.toggle('on',t===m);
    $(`um-${t}`)&&($(`um-${t}`).style.display=t===m?'block':'none');
  });
}

/* ─── PDF Upload ─── */
let PDF_FILE=null;
function dropPDF(e){e.preventDefault();dlv('pdf-zone');const f=e.dataTransfer.files[0];if(f)selPDF(f);}
function selPDF(f){
  if(!f||f.type!=='application/pdf'&&!f.name.endsWith('.pdf')){toast('✕','اختر ملف PDF');return;}
  PDF_FILE=f;
  const info=$('pdf-info');
  info.style.display='block';
  info.innerHTML=`📄 <strong>${f.name}</strong> · ${(f.size/1024/1024).toFixed(2)} MB<br><span style="color:var(--muted);font-size:11px">سيتم تحويل كل صفحة إلى صورة عند الرفع</span>`;
  $('pdf-zone-inner').innerHTML=`<div style="font-size:22px">✓</div><div style="font-size:12px;color:var(--green)">${f.name}</div>`;
}

async function extractPDFPages(file){
  // Load pdf.js from CDN
  if(!window.pdfjsLib){
    await new Promise((res,rej)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload=res;s.onerror=rej;document.head.appendChild(s);
    });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const ab=await file.arrayBuffer();
  const pdf=await window.pdfjsLib.getDocument({data:ab}).promise;
  const files=[];
  for(let i=1;i<=pdf.numPages;i++){
    const page=await pdf.getPage(i);
    const vp=page.getViewport({scale:1.5});
    const canvas=document.createElement('canvas');
    canvas.width=vp.width;canvas.height=vp.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.92));
    files.push(new File([blob],`page_${String(i).padStart(3,'0')}.jpg`,{type:'image/jpeg'}));
  }
  return files;
}

/* ─── ZIP/CBZ Upload ─── */
let ZIP_FILE=null;
function dropZIP(e){e.preventDefault();dlv('zip-zone');const f=e.dataTransfer.files[0];if(f)selZIP(f);}
function selZIP(f){
  if(!f){toast('✕','اختر ملف ZIP أو CBZ');return;}
  ZIP_FILE=f;
  const info=$('zip-info');
  info.style.display='block';
  info.innerHTML=`🗜 <strong>${f.name}</strong> · ${(f.size/1024/1024).toFixed(2)} MB<br><span style="color:var(--muted);font-size:11px">سيتم استخراج الصور تلقائياً</span>`;
  $('zip-zone-inner').innerHTML=`<div style="font-size:22px">✓</div><div style="font-size:12px;color:var(--green)">${f.name}</div>`;
}

async function extractZIPImages(file){
  if(!window.JSZip){
    await new Promise((res,rej)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
      s.onload=res;s.onerror=rej;document.head.appendChild(s);
    });
  }
  const zip=await window.JSZip.loadAsync(file);
  const imgs=Object.keys(zip.files)
    .filter(n=>/\.(jpe?g|png|webp|gif)$/i.test(n)&&!zip.files[n].dir)
    .sort();
  const files=[];
  for(const name of imgs){
    const blob=await zip.files[name].async('blob');
    const ext=name.split('.').pop().toLowerCase();
    files.push(new File([blob],name,{type:`image/${ext==='jpg'?'jpeg':ext}`}));
  }
  return files;
}

/* ─── JSON Parser ─── */
let JSON_CHAPS=[];
function parseJSONChaps(){
  const raw=$('json-inp').value.trim();
  if(!raw){toast('✕','الصق JSON أولاً');return;}
  try{
    const obj=JSON.parse(raw);
    // Support kotatsu format: {chapters:{id:{number,name,url}}}
    // Support arabtoons array or object
    let chaps=[];
    if(obj.chapters&&typeof obj.chapters==='object'){
      chaps=Object.values(obj.chapters).map(c=>({number:c.number,name:c.name||`الفصل ${c.number}`,url:c.url||'',pages:[]}));
    } else if(Array.isArray(obj)){
      chaps=obj.map(c=>({number:c.number||c.num,name:c.name||`الفصل ${c.number||c.num}`,url:c.url||'',pages:[]}));
    } else if(obj.url||obj.public_url){
      // Single title JSON — extract chapters if present
      chaps=obj.chapters?Object.values(obj.chapters).map(c=>({number:c.number,name:c.name,url:c.url||'',pages:[]})):[];
    }
    chaps.sort((a,b)=>a.number-b.number);
    JSON_CHAPS=chaps;
    const res=$('json-res');
    if(!chaps.length){res.textContent='لم يتم العثور على فصول';res.style.color='var(--red)';return;}
    res.textContent=`✓ ${chaps.length} فصل جاهز للرفع`;res.style.color='var(--green)';
    const cl=$('json-clist');cl.style.display='block';
    cl.innerHTML=chaps.map((c,i)=>`
      <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--brd)">
        <span style="font-size:11px;color:var(--muted);width:28px">${c.number}</span>
        <span style="flex:1;font-size:12px">${c.name}</span>
        ${c.url?`<span style="font-size:10px;color:var(--muted);direction:ltr;overflow:hidden;text-overflow:ellipsis;max-width:120px">${c.url}</span>`:''}
      </div>`).join('');
  }catch(e){$('json-res').textContent='JSON غير صحيح: '+e.message;$('json-res').style.color='var(--red)';}
}

/* ─── Updated saveChap ─── */
async function saveChap(){
  const tid=$('csel').value,num=parseFloat($('ch-n').value);
  if(!tid||isNaN(num)){toast('✕','اختر عنواناً ورقم الفصل');return;}
  const btn=$('schb');btn.disabled=true;btn.innerHTML='<span class="spin"></span> جاري الرفع...';
  try{
    let urls=[];
    if(CUR_UMT==='img'){
      if(!SPGS.length){toast('✕','اختر صور الصفحات');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      const tot=SPGS.length;
      for(let i=0;i<tot;i++){
        $('ppt').textContent=`صفحة ${i+1} من ${tot}`;
        urls.push(await uploadC(SPGS[i],`ch${num}_p${i+1}_${Date.now()}`,'ppw','ppf','ppt'));
      }
    } else if(CUR_UMT==='pdf'){
      if(!PDF_FILE){toast('✕','اختر ملف PDF');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      toast('⏳','جاري تحويل PDF...');
      const pages=await extractPDFPages(PDF_FILE);
      const tot=pages.length;
      $('ppw').style.display='block';
      for(let i=0;i<tot;i++){
        $('ppt').textContent=`صفحة ${i+1} من ${tot}`;
        urls.push(await uploadC(pages[i],`ch${num}_p${i+1}_${Date.now()}`,'ppw','ppf','ppt'));
      }
      PDF_FILE=null;
    } else if(CUR_UMT==='zip'){
      if(!ZIP_FILE){toast('✕','اختر ملف ZIP');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      toast('⏳','جاري استخراج ZIP...');
      const pages=await extractZIPImages(ZIP_FILE);
      if(!pages.length){toast('✕','لم يتم العثور على صور في الملف');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      const tot=pages.length;
      $('ppw').style.display='block';
      for(let i=0;i<tot;i++){
        $('ppt').textContent=`صفحة ${i+1} من ${tot}`;
        urls.push(await uploadC(pages[i],`ch${num}_p${i+1}_${Date.now()}`,'ppw','ppf','ppt'));
      }
      ZIP_FILE=null;
    } else if(CUR_UMT==='url'){
      const raw=$('url-inp').value.trim();
      if(!raw){toast('✕','أدخل روابط الصور');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      urls=raw.split('\n').map(u=>u.trim()).filter(u=>u.startsWith('http'));
      if(!urls.length){toast('✕','لم يتم العثور على روابط صحيحة');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
    } else if(CUR_UMT==='json'){
      // Save each chapter from parsed JSON
      if(!JSON_CHAPS.length){toast('✕','استخرج الفصول أولاً');btn.disabled=false;btn.innerHTML='رفع الفصل ↑';return;}
      const {collection,addDoc,doc,updateDoc,serverTimestamp}=window.$fb;
      const t=TITLES.find(x=>x.id===tid);
      let added=0;
      for(const ch of JSON_CHAPS){
        await addDoc(collection(window.$db,`titles/${tid}/chapters`),{
          number:ch.number,name:ch.name,pages:ch.pages,sourceUrl:ch.url||'',createdAt:serverTimestamp()
        });
        added++;
      }
      if(t){await updateDoc(doc(window.$db,'titles',tid),{chaptersCount:(t.chaptersCount||0)+added});t.chaptersCount=(t.chaptersCount||0)+added;}
      toast('✓',`تم رفع ${added} فصل من JSON`);
      $('ch-n').value='';JSON_CHAPS=[];$('json-inp').value='';$('json-clist').style.display='none';$('json-res').textContent='';
      $('ppw').style.display='none';
      await loadChaps(tid);
      btn.disabled=false;btn.innerHTML='رفع الفصل ↑';
      return;
    }
    const {collection,addDoc,doc,updateDoc,serverTimestamp}=window.$fb;
    await addDoc(collection(window.$db,`titles/${tid}/chapters`),{
      number:num,name:$('ch-nm2').value.trim()||`الفصل ${num}`,pages:urls,createdAt:serverTimestamp()
    });
    const t=TITLES.find(x=>x.id===tid);
    if(t){await updateDoc(doc(window.$db,'titles',tid),{chaptersCount:(t.chaptersCount||0)+1});t.chaptersCount=(t.chaptersCount||0)+1;}
    toast('✓',`تم رفع الفصل ${num}! (${urls.length} صفحة)`);
    $('ch-n').value='';$('ch-nm2').value='';
    if(CUR_UMT==='img')clearPages();
    else if(CUR_UMT==='url')$('url-inp').value='';
    $('ppw').style.display='none';
    await loadChaps(tid);
  }catch(e){toast('✕','خطأ: '+e.message);console.error(e);}
  finally{btn.disabled=false;btn.innerHTML='رفع الفصل ↑';}
}

/* ═══ DOWNLOAD ════════════════════════════════════════ */
async function dlChap(tid, idx){
  const ch=(window._ch||[])[idx];
  if(!ch||!ch.pages||!ch.pages.length){toast('✕','لا توجد صور للتحميل');return;}
  // Load JSZip
  if(!window.JSZip){
    await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s);});
  }
  toast('⏳',`جاري تحميل الفصل ${ch.number}...`);
  try{
    const zip=new window.JSZip();
    const folder=zip.folder(`الفصل_${ch.number}`);
    for(let i=0;i<ch.pages.length;i++){
      const res=await fetch(ch.pages[i]);
      const blob=await res.blob();
      const ext=blob.type.includes('png')?'png':'jpg';
      folder.file(`${String(i+1).padStart(3,'0')}.${ext}`,blob);
    }
    const content=await zip.generateAsync({type:'blob'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(content);
    a.download=`${_detId}_فصل_${ch.number}.zip`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('✓','تم التحميل!');
  }catch(e){toast('✕','خطأ في التحميل: '+e.message);}
}

async function dlAllChaps(){
  const ch=window._ch||[];
  if(!ch.length){toast('✕','لا توجد فصول');return;}
  if(!window.JSZip){
    await new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s);});
  }
  const btn=$('dl-all-btn');btn.disabled=true;btn.innerHTML='<span class="spin"></span> جاري...';
  try{
    const t=TITLES.find(x=>x.id===_detId);
    const zip=new window.JSZip();
    for(const c of ch){
      if(!c.pages||!c.pages.length)continue;
      const folder=zip.folder(`الفصل_${c.number}`);
      for(let i=0;i<c.pages.length;i++){
        toast('⏳',`فصل ${c.number} — صفحة ${i+1}/${c.pages.length}`);
        const res=await fetch(c.pages[i]);
        const blob=await res.blob();
        const ext=blob.type.includes('png')?'png':'jpg';
        folder.file(`${String(i+1).padStart(3,'0')}.${ext}`,blob);
      }
    }
    const content=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(content);
    a.download=`${t?.nameAr||_detId}_كامل.zip`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('✓','تم تحميل كل الفصول!');
  }catch(e){toast('✕','خطأ: '+e.message);}
  finally{btn.disabled=false;btn.innerHTML='⬇ تحميل الكل ZIP';}
}
