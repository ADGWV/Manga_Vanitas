/* ═══ COMMENTS ════════════════════════════════════════ */
let _cmtTid=null, _cmtStar=0, _cmtUnsub=null;

function dtab(btn,tab){
  btn.closest('.tabs').querySelectorAll('.tb').forEach(b=>b.classList.remove('on'));btn.classList.add('on');
  const ch=$('dt-ch'),rel=$('dt-rel'),cmt=$('dt-comments');
  if(ch){ch.style.display=tab==='ch'?'flex':'none';if(tab==='ch')ch.style.flexDirection='column';}
  if(rel)rel.style.display=tab==='rel'?'grid':'none';
  if(cmt)cmt.style.display=tab==='comments'?'block':'none';
  if(tab==='comments') loadComments(_cmtTid);
}

function setCmtStar(n){
  _cmtStar=n;
  document.querySelectorAll('#cmt-stars span').forEach((s,i)=>{
    s.textContent=i<n?'★':'☆';
    s.classList.toggle('on',i<n);
  });
}

async function loadComments(tid){
  if(!tid) return;
  const el=$('cmt-list'); if(!el) return;
  el.innerHTML=`<div style="color:var(--muted);font-size:13px;text-align:center;padding:16px">${'جاري التحميل...'}</div>`;
  const {collection,query,orderBy,getDocs}=window.$fb;
  try{
    const snap=await getDocs(query(collection(window.$db,`titles/${tid}/comments`),orderBy('createdAt','desc')));
    const cmts=[]; snap.forEach(d=>cmts.push({...d.data(),id:d.id}));
    const cnt=$('cmt-cnt'); if(cnt) cnt.textContent='('+cmts.length+')';
    if(!cmts.length){el.innerHTML=`<div style="color:var(--muted);font-size:13px;text-align:center;padding:24px">${'لا توجد تعليقات — كن أول من يعلّق!'}</div>`;return;}
    el.innerHTML=cmts.map(c=>cmtHTML(c,tid)).join('');
  }catch(e){el.innerHTML=`<div style="color:var(--muted);font-size:13px;text-align:center;padding:16px">${'جاري التحميل...'}</div>`;}
}

function cmtHTML(c,tid){
  const me=window.ME;
  const isMe=me&&me.uid===c.uid;
  const isAdmin=window.IS_ADMIN;
  const av=c.photoURL?`<img src="${c.photoURL}" onload="this.classList.add('loaded')">`:``;
  const initials=(c.displayName||'؟')[0];
  const stars=c.rating?'★'.repeat(c.rating)+'☆'.repeat(5-c.rating):'';
  const liked=me&&(c.likes||[]).includes(me.uid);
  const likeCnt=(c.likes||[]).length;
  const ts=c.createdAt?.seconds?new Date(c.createdAt.seconds*1000).toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric'}):'';
  // Role badge
  const roleBadge = c.role==='admin'
    ? (c.isOwner
        ? `<span class="cmt-owner-badge">👑 ${'المالك'}</span>`
        : `<span class="cmt-admin-badge">🛡️ ${'مسؤول'}</span>`)
    : '';
  return `<div class="cmt-item" id="cmt-${c.id}">
    <div class="cmt-av" onclick="showProfile('${c.uid}')">${av||initials}</div>
    <div class="cmt-body">
      <div class="cmt-meta">
        <span class="cmt-author" onclick="showProfile('${c.uid}')">${c.displayName||'مجهول'}</span>${roleBadge}
        ${stars?`<span class="cmt-stars">${stars}</span>`:''}
        <span class="cmt-date">${ts}</span>
      </div>
      <div class="cmt-text">${escHTML(c.text)}</div>
      <div class="cmt-actions">
        <button class="cmt-like-btn ${liked?'liked':''}" onclick="likeCmt('${tid}','${c.id}','${(c.likes||[]).join(',')}')">
          ♥ <span>${likeCnt||''}</span>
        </button>
        ${isMe||isAdmin?`<button class="cmt-del-btn" onclick="delCmt('${tid}','${c.id}')">${'حذف'}</button>`:''}
      </div>
    </div>
  </div>`;
}

function escHTML(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

async function postComment(){
  if(!window.ME){toast('!','سجّل دخول أولاً');return;}
  const txt=$('cmt-txt').value.trim();
  if(!txt){toast('!','اكتب تعليقاً');return;}
  const {collection,addDoc,serverTimestamp}=window.$fb;
  try{
    await addDoc(collection(window.$db,`titles/${_cmtTid}/comments`),{
      uid:window.ME.uid,
      displayName:window.ME.displayName||window.ME.email.split('@')[0],
      photoURL:window.ME.photoURL||null,
      role:window.IS_ADMIN?'admin':'user',
      isOwner:window.ME.email===window.ADMIN,
      text:txt,
      rating:_cmtStar||null,
      likes:[],
      createdAt:serverTimestamp()
    });
    $('cmt-txt').value='';setCmtStar(0);
    toast('✓','نُشر تعليقك!');
    loadComments(_cmtTid);
  }catch(e){toast('!','خطأ: '+e.message);}
}

async function likeCmt(tid,cid,likesStr){
  if(!window.ME){toast('!','سجّل دخول');return;}
  const uid=window.ME.uid;
  const likes=likesStr?likesStr.split(',').filter(Boolean):[];
  const {doc,updateDoc}=window.$fb;
  const newLikes=likes.includes(uid)?likes.filter(x=>x!==uid):[...likes,uid];
  await updateDoc(doc(window.$db,`titles/${tid}/comments`,cid),{likes:newLikes});
  loadComments(tid);
}

async function delCmt(tid,cid){
  if(!confirm('حذف التعليق؟')) return;
  const {doc,deleteDoc}=window.$fb;
  await deleteDoc(doc(window.$db,`titles/${tid}/comments`,cid));
  toast('✓','تم الحذف');loadComments(tid);
}

/* ═══ CHAPTER LOCK ════════════════════════════════════ */
/* ═══ LIKES SYSTEM ════════════════════════════════════ */
// likes stored in Firestore: titles/{id}.likesCount (number) + likedBy (array of uid or guestId)
let _guestId = localStorage.getItem('guestId') || (() => {
  const id = 'g_' + Math.random().toString(36).slice(2,10);
  localStorage.setItem('guestId', id);
  return id;
})();

function _likeKey(){ return window.ME ? window.ME.uid : _guestId; }

async function loadLikes(titleId){
  try {
    const {doc, getDoc} = window.$fb;
    const snap = await getDoc(doc(window.$db, 'titles', titleId));
    if(!snap.exists()) return;
    const data = snap.data();
    const count = data.likesCount || 0;
    const likedBy = data.likedBy || [];
    const liked = likedBy.includes(_likeKey());
    const btn = $('d-heart');
    if(!btn) return;
    btn.querySelector('#d-likes').textContent = count >= 1000 ? (count/1000).toFixed(1)+'K' : count;
    btn.classList.toggle('liked', liked);
  } catch(e){}
}

async function toggleLike(){
  if(!_detId) return;
  const btn = $('d-heart');
  const wasLiked = btn.classList.contains('liked');
  const countEl = $('d-likes');
  const cur = parseNum(countEl.textContent);
  const newCount = wasLiked ? Math.max(0, cur-1) : cur+1;
  // Optimistic UI
  countEl.textContent = newCount >= 1000 ? (newCount/1000).toFixed(1)+'K' : newCount;
  btn.classList.toggle('liked', !wasLiked);
  try {
    const {doc, setDoc, arrayUnion, arrayRemove, increment} = window.$fb;
    const ref = doc(window.$db, 'titles', _detId);
    if(wasLiked){
      await setDoc(ref, {likedBy: arrayRemove(_likeKey()), likesCount: increment(-1)}, {merge:true});
    } else {
      await setDoc(ref, {likedBy: arrayUnion(_likeKey()), likesCount: increment(1)}, {merge:true});
      btn.classList.remove('liked');
      void btn.offsetWidth;
      btn.classList.add('liked');
    }
    const t = TITLES.find(x=>x.id===_detId);
    if(t) t.likesCount = newCount;
  } catch(e) {
    countEl.textContent = cur >= 1000 ? (cur/1000).toFixed(1)+'K' : cur;
    btn.classList.toggle('liked', wasLiked);
    toast('✕', 'خطأ: '+e.message);
    console.error('toggleLike error:',e);
  }
}

function parseNum(s){
  s = String(s).trim();
  if(s.endsWith('K')) return Math.round(parseFloat(s)*1000);
  return parseInt(s)||0;
}

function showLockMsg(){
  // Show login prompt inline above chapters
  const existing=$('lock-banner');
  if(existing){existing.remove();return;}
  const banner=document.createElement('div');
  banner.id='lock-banner';
  banner.className='lock-banner';
  banner.innerHTML=`
    <h4>${'هذا الفصل للمشتركين فقط'}</h4>
    <p>${'سجّل دخول لقراءة باقي الفصول مجاناً'}</p>
    <button class="ba2 bar sm" onclick="openM('login');this.closest('#lock-banner').remove()">${'تسجيل الدخول'}</button>
    <button class="ba2 bag sm" onclick="openM('signup');this.closest('#lock-banner').remove()" style="margin-right:8px">${'حساب جديد'}</button>
  `;
  $('dt-ch').before(banner);
  banner.scrollIntoView({behavior:'smooth',block:'center'});
}
