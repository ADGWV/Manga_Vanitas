/* ═══ URL ROUTING ═════════════════════════════════════ */
// GitHub Pages serves this site from a sub-path and has no SPA fallback, so
// path based routes (/manga/<id>) 404 on reload. Routes live in the hash:
// #/manga/<id>, #/user/<uid>, #/profile, #/search, #/mylist, #/settings, #/admin
// Old path based links are still understood on first load.
function basePath(){
  return location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
}
function parseRoute(){
  let raw = location.hash ? location.hash.slice(1) : '';
  if(!raw){
    const p = location.pathname;
    const m = p.match(/\/(manga|user)\/([^\/?#]+)/);
    if(m) raw = '/' + m[1] + '/' + m[2];
    else if(/\/admin\/?$/.test(p)) raw = '/admin';
  }
  if(!raw.startsWith('/')) raw = '/' + raw;
  let m = raw.match(/^\/manga\/([^\/?#]+)/);
  if(m) return {name:'manga', id:decodeURIComponent(m[1])};
  m = raw.match(/^\/user\/([^\/?#]+)/);
  if(m) return {name:'user', id:decodeURIComponent(m[1])};
  const page = raw.replace(/^\//, '').replace(/\/$/, '');
  if(['home','search','mylist','settings','profile','admin'].includes(page)) return {name:'page', page:page};
  return {name:'home'};
}
function pushRoute(path){
  const hash = '#' + (path.startsWith('/') ? path : '/' + path);
  if(location.hash !== hash && history.pushState) history.pushState(null, '', hash);
}
function applyRoute(){
  const r = parseRoute();
  if(r.name === 'manga'){
    window._authReady.then(async () => {
      if(!TITLES.length) await loadTitles();
      showDet(r.id);
    });
    return;
  }
  if(r.name === 'user'){ window._authReady.then(() => showProfile(r.id)); return; }
  if(r.name === 'page'){
    window._authReady.then(() => {
      if(r.page === 'admin'){ if(window.IS_ADMIN) go('admin'); else go('home'); return; }
      if(r.page === 'profile'){ showMyProfile(); return; }
      if(r.page === 'settings'){ openSettings(); return; }
      go(r.page);
    });
    return;
  }
  go('home');
}
function initRouting(){ applyRoute(); }
window.addEventListener('popstate', applyRoute);
window.addEventListener('hashchange', applyRoute);
