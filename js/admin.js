/* ═══ ADMIN ═══════════════════════════════════════════ */
let CAD='dash';
function atab(btn,id){
  ['dash','titles','add','chaps','users'].forEach(t=>{const el=$('ad-'+t);if(el)el.style.display='none';});
  const target=$('ad-'+id);if(target)target.style.display='block';
  CAD=id;
  document.querySelectorAll('.admin-tabs .tb').forEach(b=>b.classList.remove('on'));
  if(btn)btn.classList.add('on');
  else document.querySelectorAll('.admin-tabs .tb')[['dash','titles','add','chaps','users'].indexOf(id)]?.classList.add('on');
  if(id==='users')loadUsers();
  if(id==='titles')rTitles();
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
