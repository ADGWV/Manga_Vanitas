import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
         signOut, onAuthStateChanged, GoogleAuthProvider,
         GithubAuthProvider, signInWithPopup,
         updateProfile, updatePassword, deleteUser, reauthenticateWithCredential, EmailAuthProvider }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, deleteDoc,
         addDoc, updateDoc, query, orderBy, serverTimestamp, where, limit, onSnapshot, increment, arrayUnion, arrayRemove }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const ADMIN = 'remysan102030@gmail.com';
const cfg = {
  apiKey: "AIzaSyBsUgAqgBRuSdggBq706jXlJ_EM451B8hI",
  authDomain: "vanitas-manga.firebaseapp.com",
  projectId: "vanitas-manga",
  storageBucket: "vanitas-manga.firebasestorage.app",
  messagingSenderId: "474926712582",
  appId: "1:474926712582:web:942392692103a4e3008087"
};
const app  = initializeApp(cfg);
const auth = getAuth(app);
const db   = getFirestore(app);
const gp   = new GoogleAuthProvider();
gp.setCustomParameters({ prompt: 'select_account' });
const ghp  = new GithubAuthProvider();

window.$auth = auth; window.$db = db; window.$gp = gp;
window.ADMIN = ADMIN;
window._ownerUid = null;
window.CLOUD = { name: 'djv9uolbx', preset: 'fnnukmsu' };
window.$fb = {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, signInWithPopup,
  updateProfile, updatePassword, deleteUser,
  reauthenticateWithCredential, EmailAuthProvider,
  GithubAuthProvider, ghp,
  collection, getDocs, doc, getDoc, setDoc, deleteDoc,
  addDoc, updateDoc, query, orderBy, serverTimestamp, where, limit, onSnapshot, increment, arrayUnion, arrayRemove
};

onAuthStateChanged(auth, async user => {
  window.ME = user;
  if(user && user.email === ADMIN) window._ownerUid = user.uid;
  if (user) {
    const isOwner = user.email === ADMIN;
    try {
      const snap = await getDoc(doc(db,'users',user.uid));
      const udata = snap.data()||{};
      const firestoreRole = udata.role;
      // Owner always gets admin, others keep their Firestore role
      window.IS_ADMIN = isOwner || firestoreRole === 'admin';
      // Ensure owner always has role:admin in Firestore
      if (isOwner && firestoreRole !== 'admin')
        await setDoc(doc(db,'users',user.uid),{role:'admin'},{merge:true});
      // Sync the 18+ preference saved on the account
      if(typeof udata.nsfw !== 'undefined'){
        window.NSFW = !!udata.nsfw;
        localStorage.setItem('nsfw', window.NSFW?'1':'0');
      }
    } catch(e) { window.IS_ADMIN = isOwner; }
    if(window._authResolve){ window._authResolve(user); window._authResolve=null; }
    onLogin(user);
    syncList(user.uid);
  } else {
    window.IS_ADMIN = false;
    window.NSFW = false;
    localStorage.setItem('nsfw','0');
    if(window._authResolve){ window._authResolve(null); window._authResolve=null; }
    onLogout();
  }
});

async function syncList(uid) {
  try {
    const snap = await getDocs(collection(db,`users/${uid}/list`));
    snap.forEach(d => { window.MY_LIST[d.id] = d.data(); });
    persist();
  } catch(e) {}
}
window._syncList = syncList;
