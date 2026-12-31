/* ═══ STATE ═══════════════════════════════════════════ */
let TITLES=[], CUR='home', PREV='home', Q='', F='all', MLT='watching';
let RC=[], RI=0, RTID=null, SPGS=[], COVF=null, DELT=null;
window.MY_LIST = JSON.parse(localStorage.getItem('vl')||'{}');
const persist = () => localStorage.setItem('vl', JSON.stringify(window.MY_LIST));
const $ = id => document.getElementById(id);

/* ═══ HELPERS ═════════════════════════════════════════ */
const TL = t => ({anime:'أنمي',manga:'مانجا',manhwa:'مانهوا',manhua:'مانهوا صينية'}[t]||'مانجا');
const TC  = t => ({anime:'ta',manga:'tm',manhwa:'tmh',manhua:'tmu'}[t]||'tm');
const TStatus = s => {
  if(!s) return '—';
  if(s==='ongoing'||s==='Ongoing') return 'جاري';
  if(s==='completed'||s==='Completed') return 'مكتمل';
  if(s==='paused'||s==='Paused') return 'متوقف';
  return s;
};
const TAC = t => ({anime:'ba',manga:'bm',manhwa:'bmh',manhua:'bmh'}[t]||'bm');

const NSFW_GENRES = ['هنتاي','إيتشي','ecchi','hentai','adult','18+','+18','يوري','ياوي','yaoi','yuri','بالغين','للبالغين','مثير','جنسي'];
const isNSFW = t => {
  if(t.nsfw) return true;
  const genres = (t.genres||[]).map(g=>g.toLowerCase().trim());
  return genres.some(g => NSFW_GENRES.some(n => g.includes(n.toLowerCase())));
};
// 18+ entries are only reachable for a signed-in account with the preference on.
const nsfwUnlocked = () => !!(window.ME && window.NSFW);
const visibleTitles = () => nsfwUnlocked() ? TITLES : TITLES.filter(t => !isNSFW(t));

/* ═══ MODAL ═══════════════════════════════════════════ */
function openM(tab){$('auth-m').classList.add('open');sw(tab);$('m-ok').style.display='none';}
function closeM(){$('auth-m').classList.remove('open');}
function closeOut(e){if(e.target===$('auth-m'))closeM();}
function sw(t){
  ['mf-li','mf-su','m-ok'].forEach(id=>{const el=$(id);if(el)el.style.display='none';});
  $('mt-li').classList.toggle('on',t==='login');
  $('mt-su').classList.toggle('on',t==='signup');
  if(t==='login')$('mf-li').style.display='block';
  else if(t==='signup')$('mf-su').style.display='block';
}
function showOK(ti,ms){
  ['mf-li','mf-su'].forEach(id=>{const el=$(id);if(el)el.style.display='none';});
  $('m-ok').style.display='block';$('ok-ti').textContent=ti;$('ok-ms').textContent=ms;setTimeout(closeM,2200);
}

/* ═══ NAVIGATION ══════════════════════════════════════ */
/* ═══ TOAST & MISC ════════════════════════════════════ */
function toast(ico,msg){
  const el=$('toast-el');$('t-ico').textContent=ico;$('t-msg').textContent=msg;
  el.classList.add('show');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2600);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeM();cconf();}});

function go(pg){
  if(pg==='admin'&&!window.IS_ADMIN){go('home');return;}
  const el=$('pg-'+pg); if(!el) return;
  document.querySelectorAll('.pg').forEach(p=>p.classList.remove('on'));
  el.classList.add('on');PREV=CUR;CUR=pg;
  window.scrollTo({top:0,behavior:'smooth'});
  // Update URL
  const _routes={home:'/',search:'/search',mylist:'/mylist',settings:'/settings',profile:'/profile',admin:'/admin'};
  if(_routes[pg]) pushRoute(_routes[pg]);
  if(pg==='search')rSearch();
  if(pg==='mylist')rMyList(MLT);
  // Update sidebar active
  document.querySelectorAll('.sb-item').forEach(i=>i.classList.remove('on'));
  const map={home:'sbi-home',search:'sbi-all',mylist:'sbi-list',profile:'sbi-prof',settings:'sbi-set',admin:'sbi-adm'};
  if(map[pg])$(map[pg])?.classList.add('on');
  // Update mobile nav
  document.querySelectorAll('.mob-ni').forEach(i=>i.classList.remove('on'));
  const mmap={home:'mni-home',search:'mni-search',mylist:'mni-mylist',profile:'mni-prof',settings:'mni-settings'};
  if(mmap[pg])$(mmap[pg])?.classList.add('on');
}
function goBack(){go(['detail','reader'].includes(PREV)?'home':PREV);}
