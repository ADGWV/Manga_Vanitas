/* ═══ PROFILE ═════════════════════════════════════════ */
let _profUid=null;

async function showProfile(uid){
  _profUid=uid;
  pushRoute(`/user/${uid}`);
  const isMe=window.ME&&window.ME.uid===uid;
  const ew=$('prof-edit-wrap'); if(ew) ew.style.display=isMe?'block':'none';
  const {doc,getDoc,collection,getDocs,query,where}=window.$fb;
  try{
    const ud=await getDoc(doc(window.$db,'users',uid));
    const u=ud.exists()?ud.data():{};
    // Avatar
    const img=$('prof-av-img'),txt=$('prof-av-txt');
    if(u.photoURL){img.src=u.photoURL;img.classList.add('loaded');txt.style.display='none';}
    else{img.classList.remove('loaded');txt.style.display='';txt.textContent=(u.name||u.email||'؟')[0].toUpperCase();}
    $('prof-name').textContent=u.name||u.email||'مستخدم';
    // Role badge
    const badgeEl=$('prof-role-badge');
    if(badgeEl){
      const isOwner = u.email === window.ADMIN;
      const isAdm = u.role === 'admin';
      if(isOwner){
        badgeEl.style.display='block';
        badgeEl.innerHTML=`<span style="display:inline-flex;align-items:center;gap:4px;background:linear-gradient(135deg,#e11d48,#be123c);color:#fff;font-size:11px;font-weight:800;padding:2px 10px;border-radius:20px;letter-spacing:.5px">👑 ${'المالك'}</span>`;
      } else if(isAdm){
        badgeEl.style.display='block';
        badgeEl.innerHTML=`<span style="display:inline-flex;align-items:center;gap:4px;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;font-size:11px;font-weight:800;padding:2px 10px;border-radius:20px;letter-spacing:.5px">🛡️ ${'أدمن'}</span>`;
      } else {
        badgeEl.style.display='none';
        badgeEl.innerHTML='';
      }
    }
    $('prof-joined').textContent=u.createdAt?.seconds?'انضم'+' '+new Date(u.createdAt.seconds*1000).toLocaleDateString('ar-EG',{month:'long',year:'numeric'}):'';
    $('prof-bio').textContent=u.bio||'لا توجد نبذة';
    const em=$('prof-email');
    if(em){ em.textContent = isMe ? (u.email||window.ME.email||'') : ''; em.style.display = isMe && (u.email||window.ME.email) ? 'block' : 'none'; }
    // Counts
    if($('prof-followers')) $('prof-followers').textContent=u.followersCount||0;
    if($('prof-following')) $('prof-following').textContent=u.followingCount||0;
    // Social
    const soc=$('prof-social');
    const links=[];
    if(u.facebook) links.push(`<a class="soc-btn" href="${u.facebook}" target="_blank">فيسبوك</a>`);
    if(u.telegram) links.push(`<a class="soc-btn" href="${u.telegram}" target="_blank">تيليجرام</a>`);
    if(u.twitter)  links.push(`<a class="soc-btn" href="${u.twitter}"  target="_blank">تويتر</a>`);
    if(u.discord)  links.push(`<span class="soc-btn">${u.discord}</span>`);
    soc.innerHTML=links.length?`<div class="social-links">${links.join('')}</div>`:'<div style="color:var(--muted);font-size:13px;text-align:center;padding:8px">لا توجد روابط</div>';
    // Pre-fill edit form
    if(isMe){
      $('edit-bio').value=u.bio||'';$('edit-fb').value=u.facebook||'';
      $('edit-tg').value=u.telegram||'';$('edit-tw').value=u.twitter||'';
      $('edit-dc').value=u.discord||'';
    }
    // Follow / Friend buttons for other users
    const actions=$('prof-actions');
    if(actions && !isMe && window.ME){
      const myUid=window.ME.uid;
      const fwSnap=await getDoc(doc(window.$db,`users/${myUid}/following`,uid));
      const isFollowing=fwSnap.exists();
      const frSnap=await getDocs(query(collection(window.$db,'friendRequests'),where('from','==',myUid),where('to','==',uid)));
      const frSnap2=await getDocs(query(collection(window.$db,'friendRequests'),where('from','==',uid),where('to','==',myUid),where('status','==','accepted')));
      const reqSent=!frSnap.empty;
      const areFriends=!frSnap2.empty||(!frSnap.empty&&frSnap.docs[0].data().status==='accepted');
      if($('prof-friends')) $('prof-friends').textContent=u.friendsCount||0;
      actions.innerHTML=`
        <button class="follow-btn ${isFollowing?'following':''}" onclick="followUser('${uid}')">
          ${isFollowing?'✓ يتابع':'+ متابعة'}
        </button>
        <button class="follow-btn ${areFriends?'following':reqSent?'requested':''}" onclick="sendFriendReq('${uid}')">
          ${areFriends?'اصدقاء':reqSent?'بانتظار الرد':'طلب صداقة'}
        </button>`;
    } else if(actions && isMe){
      actions.innerHTML='';
    } else if(actions){
      actions.innerHTML=`<button class="follow-btn" onclick="openM('login')">+ متابعة</button>`;
    }
    // List stats
    const lsnap=await getDocs(collection(window.$db,`users/${uid}/list`));
    let watch=0,done=0,fav=0;const items=[];
    lsnap.forEach(d=>{const x=d.data();items.push(x);if(x.status==='watching')watch++;if(x.status==='done')done++;if(x.status==='fav')fav++;});
    $('prof-cnt-watch').textContent=watch;
    $('prof-cnt-done').textContent=done;
    $('prof-cnt-fav').textContent=fav;
    const pl=$('prof-lists');
    const groups=[['watching','بكمّل'],['done','أتممت'],['fav','مفضلة']];
    const secs=groups.map(([st,label])=>{
      const g=items.filter(x=>x.status===st);
      if(!g.length) return '';
      const cards=g.slice(0,12).map(x=>`<div class="prof-list-card" onclick="showDet('${x.titleId||''}')" title="${(x.title||'').replace(/"/g,'')}"><img src="${x.img||''}" alt="" onerror="this.style.display='none'"></div>`).join('');
      return `<div class="prof-group"><div class="prof-group-h">${label}<span>${g.length}</span></div><div class="prof-list-grid">${cards}</div></div>`;
    }).filter(Boolean).join('');
    pl.innerHTML=secs||'<div style="color:var(--muted);font-size:13px;text-align:center;padding:8px">المكتبة فارغة</div>';
  }catch(e){console.error(e);}
  go('profile');
}

function showMyProfile(){
  if(window.ME) showProfile(window.ME.uid);
  else openM('login');
}

async function saveProfile(){
  if(!window.ME) return;
  const {doc,updateDoc}=window.$fb;
  try{
    await updateDoc(doc(window.$db,'users',window.ME.uid),{
      bio:$('edit-bio').value.trim(),
      facebook:$('edit-fb').value.trim(),
      telegram:$('edit-tg').value.trim(),
      twitter:$('edit-tw').value.trim(),
      discord:$('edit-dc').value.trim(),
    });
    toast('✓','تم الحفظ!');showProfile(window.ME.uid);
  }catch(e){toast('!','خطأ: '+e.message);}
}

/* ═══ FOLLOW SYSTEM ═══════════════════════════════════ */
// Firestore paths:
// users/{uid}/following/{targetUid}  → {createdAt}
// users/{uid}/followers/{myUid}      → auto-written

async function followUser(targetUid){
  if(!window.ME){openM('login');return;}
  const myUid=window.ME.uid;
  if(myUid===targetUid) return;
  const {doc,setDoc,deleteDoc,serverTimestamp,increment,updateDoc,getDoc}=window.$fb;
  const fwRef=doc(window.$db,`users/${myUid}/following`,targetUid);
  const frRef=doc(window.$db,`users/${targetUid}/followers`,myUid);
  const isFollowing=(await getDoc(fwRef)).exists();
  if(isFollowing){
    await deleteDoc(fwRef); await deleteDoc(frRef);
    // decrement counts
    await updateDoc(doc(window.$db,'users',myUid),{followingCount:increment(-1)}).catch(()=>{});
    await updateDoc(doc(window.$db,'users',targetUid),{followersCount:increment(-1)}).catch(()=>{});
    toast('✓','تم إلغاء المتابعة');
  } else {
    await setDoc(fwRef,{createdAt:serverTimestamp()});
    await setDoc(frRef,{createdAt:serverTimestamp()});
    await updateDoc(doc(window.$db,'users',myUid),{followingCount:increment(1)}).catch(()=>{});
    await updateDoc(doc(window.$db,'users',targetUid),{followersCount:increment(1)}).catch(()=>{});
    toast('✓','تمت المتابعة');
  }
  showProfile(targetUid);
}

/* ═══ FRIEND REQUEST SYSTEM ═══════════════════════════ */
// Firestore paths:
// friendRequests/{reqId}  → {from, to, status:'pending'|'accepted', createdAt}

async function sendFriendReq(targetUid){
  if(!window.ME){openM('login');return;}
  const myUid=window.ME.uid;
  const {collection,addDoc,serverTimestamp,query,where,getDocs,doc,updateDoc,deleteDoc}=window.$fb;
  // Check existing
  const q=query(collection(window.$db,'friendRequests'),where('from','==',myUid),where('to','==',targetUid));
  const snap=await getDocs(q);
  if(!snap.empty){
    // Cancel request
    await deleteDoc(doc(window.$db,'friendRequests',snap.docs[0].id));
    toast('✓','تم إلغاء طلب الصداقة');
    showProfile(targetUid); return;
  }
  // Check reverse (they sent us one → accept it)
  const q2=query(collection(window.$db,'friendRequests'),where('from','==',targetUid),where('to','==',myUid),where('status','==','pending'));
  const snap2=await getDocs(q2);
  if(!snap2.empty){
    await updateDoc(doc(window.$db,'friendRequests',snap2.docs[0].id),{status:'accepted'});
    toast('✓','قبلت طلب الصداقة!');
    showProfile(targetUid); return;
  }
  await addDoc(collection(window.$db,'friendRequests'),{from:myUid,fromName:window.ME.displayName||window.ME.email.split('@')[0],to:targetUid,status:'pending',createdAt:serverTimestamp()});
  toast('✓','تم إرسال طلب الصداقة');
  showProfile(targetUid);
}

async function respondFriendReq(reqId,accept){
  const {doc,updateDoc,deleteDoc}=window.$fb;
  if(accept){
    await updateDoc(doc(window.$db,'friendRequests',reqId),{status:'accepted'});
    toast('✓','قبلت الطلب!');
  } else {
    await deleteDoc(doc(window.$db,'friendRequests',reqId));
    toast('✓','تم الرفض');
  }
  loadFriendRequests();
}

async function loadFriendRequests(){
  if(!window.ME) return;
  const {collection,query,where,getDocs}=window.$fb;
  const box=$('friend-reqs-box'),list=$('friend-reqs-list'),badge=$('freq-badge');
  if(!box) return;
  const snap=await getDocs(query(collection(window.$db,'friendRequests'),where('to','==',window.ME.uid),where('status','==','pending')));
  const reqs=[]; snap.forEach(d=>reqs.push({...d.data(),id:d.id}));
  box.style.display=reqs.length?'block':'none';
  if(badge){badge.textContent=reqs.length;badge.style.display=reqs.length?'inline':'none';}
  if(!list) return;
  list.innerHTML=reqs.length?reqs.map(r=>`
    <div class="friend-req-banner">
      <b style="cursor:pointer;color:var(--red)" onclick="showProfile('${r.from}')">${r.fromName||'مستخدم'}</b> أرسل لك طلب صداقة
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="ba2 bar sm" onclick="respondFriendReq('${r.id}',true)">قبول</button>
        <button class="ba2 bag sm" onclick="respondFriendReq('${r.id}',false)">رفض</button>
      </div>
    </div>`).join(''):'<div style="color:var(--muted);font-size:13px;text-align:center;padding:8px">لا توجد طلبات</div>';
}

/* ═══ FOLLOWERS / FOLLOWING LIST ══════════════════════ */
async function showFriendsList(kind){
  const uid=_profUid||(window.ME&&window.ME.uid);
  if(!uid){openM('login');return;}
  const isFollowing = kind==='following';
  const title = isFollowing?'يتابع':'متابعون';
  openUserList(title,'<div style="color:var(--muted);font-size:13px;text-align:center;padding:14px">جاري التحميل...</div>');
  try{
    const {collection,getDocs,doc,getDoc}=window.$fb;
    const sub = isFollowing?'following':'followers';
    const snap=await getDocs(collection(window.$db,`users/${uid}/${sub}`));
    const ids=[];snap.forEach(d=>ids.push(d.id));
    if(!ids.length){
      openUserList(title,`<div style="color:var(--muted);font-size:13px;text-align:center;padding:14px">${isFollowing?'لا يتابع أحداً بعد':'لا يوجد متابعون بعد'}</div>`);
      return;
    }
    const rows=[];
    for(const id of ids.slice(0,60)){
      let u={};
      try{const ud=await getDoc(doc(window.$db,'users',id)); if(ud.exists())u=ud.data();}catch(e){}
      const initial=((u.name||u.email||'؟')[0]||'؟').toUpperCase();
      const av=u.photoURL?`<img src="${u.photoURL}" alt="">`:initial;
      rows.push(`<div class="ul-row" onclick="closeUserList();showProfile('${id}')"><div class="ul-av">${av}</div><div class="ul-nm">${u.name||u.email||'مستخدم'}</div></div>`);
    }
    openUserList(title,rows.join(''));
  }catch(e){
    openUserList(title,'<div style="color:var(--muted);font-size:13px;text-align:center;padding:14px">تعذر تحميل القائمة</div>');
  }
}
function openUserList(title,html){
  let el=$('user-list-ov');
  if(!el){
    el=document.createElement('div');
    el.id='user-list-ov';
    el.className='ul-ov';
    el.innerHTML='<div class="ul-box"><div class="ul-h"><span id="ul-title"></span><button class="ul-x" onclick="closeUserList()">✕</button></div><div class="ul-body" id="ul-body"></div></div>';
    el.addEventListener('click',e=>{if(e.target===el)closeUserList();});
    document.body.appendChild(el);
  }
  $('ul-title').textContent=title;
  $('ul-body').innerHTML=html;
  el.classList.add('open');
}
function closeUserList(){const el=$('user-list-ov');if(el)el.classList.remove('open');}
