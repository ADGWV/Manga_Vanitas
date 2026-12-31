/* ═══ SETTINGS ════════════════════════════════════════ */
function openSettings(){
  if(!window.ME){openM('login');return;}
  const u=window.ME,nm=u.displayName||'';
  $('set-nm').value=nm;$('set-em').value=u.email||'';
  if(u.photoURL){$('set-av-img').src=u.photoURL;$('set-av-img').style.display='block';$('set-av-txt').style.display='none';}
  else{$('set-av-txt').textContent=nm[0]?.toUpperCase()||'أ';$('set-av-img').style.display='none';$('set-av-txt').style.display='block';}
  const dark=document.documentElement.getAttribute('data-theme')==='dark';
  updThemeUI(dark);
  const notifs=JSON.parse(localStorage.getItem('notifs')||'{}');
  if(notifs['new_chap'])activSw($('notif-ch'));
  if(notifs['updates'])activSw($('notif-up'));
  go('settings');
}
function updThemeUI(dark){
  const t=document.documentElement.getAttribute('data-theme');
  const sw=$('theme-sw');if(sw)sw.classList.toggle('on',t!=='light');
  ['th-dark','th-amoled','th-light'].forEach(id=>{const el=$(id);if(el)el.classList.remove('on');});
  const cur=$(t==='dark'?'th-dark':t==='amoled'?'th-amoled':'th-light');
  if(cur)cur.classList.add('on');
}
function setTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  localStorage.setItem('theme',t);
  updThemeUI(t==='dark');
  const label={'dark':'الوضع الداكن','amoled':'الوضع الأسود','light':'الوضع الفاتح'}[t]||t;
  toast('◐',label);
}
function toggleTheme(){
  const t=document.documentElement.getAttribute('data-theme');
  setTheme(t==='dark'?'light':t==='light'?'amoled':'dark');
}
async function saveName(){
  const nm=$('set-nm').value.trim();
  if(!nm){toast('✕','ادخل اسماً صالحاً');return;}
  if(!window.ME) return;
  try{
    const {updateProfile,doc,updateDoc}=window.$fb;
    await updateProfile(window.ME,{displayName:nm});
    await updateDoc(doc(window.$db,'users',window.ME.uid),{name:nm});
    $('sb-nm').textContent=nm;$('sb-av').textContent=nm[0].toUpperCase();
    $('set-av-txt').textContent=nm[0].toUpperCase();
    toast('✓','تم حفظ الاسم!');
  }catch(e){toast('✕','خطأ: '+e.message);}
}
async function changePW(){
  const cur=$('pw-cur').value,nw=$('pw-new').value,con=$('pw-con').value;
  if(!cur||!nw||!con){serr('pw-err','يرجى ملء جميع الحقول');return;}
  if(nw.length<8){serr('pw-err','8 أحرف على الأقل');return;}
  if(nw!==con){serr('pw-err','كلمتا المرور غير متطابقتين');return;}
  try{
    const {reauthenticateWithCredential,EmailAuthProvider,updatePassword}=window.$fb;
    const cred=EmailAuthProvider.credential(window.ME.email,cur);
    await reauthenticateWithCredential(window.ME,cred);
    await updatePassword(window.ME,nw);
    $('pw-cur').value='';$('pw-new').value='';$('pw-con').value='';
    toast('✓','تم تغيير كلمة المرور!');
  }catch(e){serr('pw-err',aerr(e.code));}
}
async function changeAvatar(inp){
  if(!inp.files[0]||!window.ME) return;
  toast('⏳','جاري رفع الصورة...');
  try{
    // Upload directly to Cloudinary without progress bar
    const file=inp.files[0];
    const fd=new FormData();
    fd.append('file',file);
    fd.append('upload_preset','fnnukmsu');
    fd.append('public_id','avatar_'+window.ME.uid);
    const r=await fetch('https://api.cloudinary.com/v1_1/djv9uolbx/image/upload',{method:'POST',body:fd});
    const data=await r.json();
    if(!data.secure_url) throw new Error('Upload failed');
    const url=data.secure_url;
    const {updateProfile,doc,updateDoc}=window.$fb;
    await updateProfile(window.ME,{photoURL:url});
    await updateDoc(doc(window.$db,'users',window.ME.uid),{photoURL:url});
    $('set-av-img').src=url;$('set-av-img').style.display='block';$('set-av-txt').style.display='none';
    const sbav=$('sb-av'); if(sbav) sbav.innerHTML=`<img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    const mobav=$('mob-av'); if(mobav) mobav.innerHTML=`<img src="${url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
    toast('✓','تم تغيير الصورة!');
  }catch(e){toast('✕','خطأ: '+e.message);}
}
async function removeAvatar(){
  if(!window.ME) return;
  try{
    const {updateProfile,doc,updateDoc}=window.$fb;
    await updateProfile(window.ME,{photoURL:null});
    await updateDoc(doc(window.$db,'users',window.ME.uid),{photoURL:null});
    const nm=window.ME.displayName||'أ';
    $('set-av-img').style.display='none';$('set-av-txt').style.display='block';
    $('set-av-txt').textContent=nm[0].toUpperCase();
    $('sb-av').textContent=nm[0].toUpperCase();
    $('mob-av').textContent=nm[0].toUpperCase();
    toast('✓','تم حذف الصورة');
  }catch(e){toast('✕','خطأ: '+e.message);}
}
function togNotif(el,key){
  const notifs=JSON.parse(localStorage.getItem('notifs')||'{}');
  if(notifs[key]){delete notifs[key];el.classList.remove('on');toast('!','تم إيقاف الإشعار');}
  else{notifs[key]=true;activSw(el);toast('!','تم تفعيل الإشعار');}
  localStorage.setItem('notifs',JSON.stringify(notifs));
}
function activSw(el){el.classList.add('on');}
function clearAllList(){
  if(!confirm('هل متأكد من مسح كل القوائم؟')) return;
  window.MY_LIST={};persist();
  if(window.ME){
    const {collection,getDocs,doc,deleteDoc}=window.$fb;
    getDocs(collection(window.$db,`users/${window.ME.uid}/list`))
      .then(snap=>snap.forEach(d=>deleteDoc(doc(window.$db,`users/${window.ME.uid}/list`,d.id)))).catch(()=>{});
  }
  toast('↑','تم مسح كل القوائم');
}
async function deleteAcc(){
  if(!window.ME) return;
  const pw=prompt('ادخل كلمة المرور للتأكيد:');
  if(!pw) return;
  try{
    const {reauthenticateWithCredential,EmailAuthProvider,deleteUser}=window.$fb;
    const {doc,deleteDoc}=window.$fb;
    const cred=EmailAuthProvider.credential(window.ME.email,pw);
    await reauthenticateWithCredential(window.ME,cred);
    await deleteDoc(doc(window.$db,'users',window.ME.uid));
    await deleteUser(window.ME);
    window.MY_LIST={};persist();onLogout();go('home');
    toast('✓','تم حذف الحساب');
  }catch(e){toast('✕',aerr(e.code));}
}
