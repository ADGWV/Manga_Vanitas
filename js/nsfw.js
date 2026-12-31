/* ═══ NSFW ════════════════════════════════════════════ */
if(typeof window.NSFW === 'undefined') window.NSFW = localStorage.getItem('nsfw')==='1';
function toggleNSFW(el){
  if(!window.ME){ openM('login'); return; }
  window.NSFW=!window.NSFW;
  localStorage.setItem('nsfw',window.NSFW?'1':'0');
  if(el) el.classList.toggle('on',window.NSFW);
  const warn=$('nsfw-warn');
  if(warn) warn.style.display=window.NSFW?'block':'none';
  toast(window.NSFW?'18+':'✓',window.NSFW?'تم تفعيل المحتوى 18+':'تم إيقاف المحتوى 18+');
  // Save the preference on the account
  if(window.ME){
    try{
      const {doc:fdoc,setDoc:fsetDoc}=window.$fb;
      fsetDoc(fdoc(window.$db,'users',window.ME.uid),{nsfw:window.NSFW},{merge:true}).catch(()=>{});
    }catch(e){}
  }
  loadTitles();
}
function initNSFW(){
  const sw=$('nsfw-sw');
  if(!sw) return;
  const on=nsfwUnlocked();
  sw.classList.toggle('on',on);
  const w=$('nsfw-warn');
  if(w) w.style.display=on?'block':'none';
}
