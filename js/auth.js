/* ═══ AUTH ════════════════════════════════════════════ */
async function doLogin(){
  const em=$('li-em').value.trim(),pw=$('li-pw').value;
  if(!em||!pw){serr('li-err','يرجى ملء جميع الحقول');return;}
  const btn=$('li-btn');ld(btn,true);
  try{await window.$fb.signInWithEmailAndPassword(window.$auth,em,pw);showOK('مرحبا بعودتك! ','تم تسجيل الدخول');}
  catch(e){serr('li-err',aerr(e.code));}finally{ld(btn,false,'دخول ←');}
}
async function doSignup(){
  const nm=$('su-nm').value.trim(),em=$('su-em').value.trim(),pw=$('su-pw').value;
  if(!nm||!em||!pw){serr('su-err','يرجى ملء جميع الحقول');return;}
  if(pw.length<8){serr('su-err','كلمة المرور 8 أحرف على الأقل');return;}
  const btn=$('su-btn');ld(btn,true);
  try{
    const {createUserWithEmailAndPassword,updateProfile,doc,setDoc,serverTimestamp}=window.$fb;
    const cr=await createUserWithEmailAndPassword(window.$auth,em,pw);
    await updateProfile(cr.user,{displayName:nm});
    const isAdm=em===window.ADMIN;
    await setDoc(doc(window.$db,'users',cr.user.uid),{name:nm,email:em,uid:cr.user.uid,role:isAdm?'admin':'user',createdAt:serverTimestamp()});
    showOK(`${'مرحباً'} ${nm}!`, 'تم إنشاء حسابك بنجاح');
  }catch(e){serr('su-err',aerr(e.code));}finally{ld(btn,false,'سجّل مجانًا ←');}
}
async function doGoogle(){
  try{
    const {signInWithPopup,doc,setDoc,serverTimestamp}=window.$fb;
    const r=await signInWithPopup(window.$auth,window.$gp);
    const u=r.user,isAdm=u.email===window.ADMIN;
    await setDoc(doc(window.$db,'users',u.uid),{name:u.displayName,email:u.email,uid:u.uid,role:isAdm?'admin':'user',lastLogin:serverTimestamp()},{merge:true});
    showOK(`مرحباً ${u.displayName||''}!`, 'تم الدخول بـ Google');
  }catch(e){if(e.code!=='auth/popup-closed-by-user')serr('li-err',aerr(e.code));}
}

async function doGithub(){
  try{
    const {signInWithPopup,doc,setDoc,serverTimestamp,ghp}=window.$fb;
    const r=await signInWithPopup(window.$auth,ghp);
    const u=r.user;
    await setDoc(doc(window.$db,'users',u.uid),{name:u.displayName||u.email?.split('@')[0]||'GitHub User',email:u.email||'',uid:u.uid,photoURL:u.photoURL||'',role:'user',lastLogin:serverTimestamp()},{merge:true});
    showOK(`مرحباً ${u.displayName||''}!`, 'تم الدخول بـ GitHub');
  }catch(e){if(e.code!=='auth/popup-closed-by-user')serr('li-err',aerr(e.code));}
}

async function doOut(){
  await window.$fb.signOut(window.$auth);
  window.MY_LIST={};persist();onLogout();toast('!','تم تسجيل الخروج');
}

function onLogin(user){
  $('sb-g').style.display='none';
  $('sb-u').style.display='block';
  const nm=user.displayName||user.email?.split('@')[0]||'مستخدم';
  $('sb-nm').textContent=nm;
  $('sb-em').textContent=user.email||'';
  const imgHtml=user.photoURL?`<img src="${user.photoURL}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`:'';
  const letter=nm[0].toUpperCase();
  if(user.photoURL){
    $('sb-av').innerHTML=imgHtml;
    $('mob-av').innerHTML=imgHtml;
  } else {
    $('sb-av').textContent=letter;
    $('mob-av').textContent=letter;
  }
  // Show avatar, hide login btn
  $('mob-login-btn').style.display='none';
  $('mob-av').style.display='flex';
  if(window.IS_ADMIN){
    $('sbi-adm').style.display='flex';
    const admBtn=$('mob-adm-btn');
    if(admBtn) admBtn.style.display='flex';
  }
  // Load friend requests badge
  setTimeout(loadFriendRequests, 500);
  // Reload titles to apply the 18+ filter for this account
  if(typeof initNSFW==='function') initNSFW();
  if(typeof loadTitles==='function') loadTitles();
}
function onLogout(){
  $('sb-g').style.display='flex';$('sb-u').style.display='none';
  const adm=$('sbi-adm');if(adm)adm.style.display='none';
  // Show login btn, hide avatar
  $('mob-login-btn').style.display='block';
  $('mob-av').style.display='none';
  const admBtn=$('mob-adm-btn');if(admBtn)admBtn.style.display='none';
  window.ME=null;
  // Reload titles to hide 18+ entries from signed-out visitors
  if(typeof initNSFW==='function') initNSFW();
  if(typeof loadTitles==='function') loadTitles();
}
window.onLogin=onLogin; window.onLogout=onLogout;

function aerr(code){
  return({
    'auth/user-not-found':'البريد غير مسجل',
    'auth/wrong-password':'كلمة المرور غلط',
    'auth/invalid-credential':'البريد أو كلمة المرور غلط',
    'auth/email-already-in-use':'البريد مستخدم من قبل',
    'auth/weak-password':'كلمة المرور ضعيفة جداً',
    'auth/network-request-failed':'خطأ في الشبكة',
    'auth/too-many-requests':'محاولات كثيرة، انتظر قليلاً',
    'auth/requires-recent-login':'يرجى تسجيل الدخول مجدداً',
    'auth/account-exists-with-different-credential':'الحساب مسجل بطريقة أخرى',
    'auth/popup-blocked':'البراوزر حجب النافذة، اسمح بـ popups',
    'auth/cancelled-popup-request':'تم إلغاء الطلب',
    'auth/invalid-phone-number':'رقم الهاتف غير صحيح',
    'auth/invalid-verification-code':'كود التحقق غير صحيح',
    'auth/code-expired':'انتهت صلاحية الكود، أعد الإرسال',
    'auth/missing-phone-number':'أدخل رقم الهاتف',
  })[code]||'خطأ: '+code;
}
function serr(id,msg){const el=$(id);if(!el)return;el.textContent=msg;el.style.display='block';setTimeout(()=>el.style.display='none',4500);}
function ld(btn,on,lbl=''){btn.disabled=on;btn.innerHTML=on?'<span class="spin"></span> جاري...':lbl;}
