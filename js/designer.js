/* ═══ DESIGNER ═════════════════════════════════════════
   Floating pencil for the admin: tap it, tap any element, restyle it.
   Overrides live in Firestore (design_overrides) and are applied for every
   visitor on load, so nothing is stored on the admin's own device only.
   The base design stays untouched: everything here is an inline layer. */
(function(){
  const COL = 'design_overrides';
  const OVER = {};                 // selector -> {selector, ...props}
  const ANIM = {
    pulse:'dsgn-a-pulse 1.8s ease-in-out infinite',
    float:'dsgn-a-float 2.6s ease-in-out infinite',
    glow :'dsgn-a-glow 2.2s ease-in-out infinite',
    fade :'dsgn-a-fade .5s ease both'
  };
  const STYLE_PROPS = ['font-size','width','color','background-color','margin','padding','transition','animation'];
  let editing=false, fab=null, bar=null, panel=null, target=null, saveT=null, obsT=null;

  /* ── stable selector for an element ─────────────────── */
  const esc = s => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^\w-]/g,'\\$&');
  function cssPath(el){
    if(!el || el.nodeType!==1) return '';
    if(el.id) return '#'+esc(el.id);
    const parts=[]; let cur=el, depth=0;
    while(cur && cur.nodeType===1 && depth<4){
      if(cur.id){ parts.unshift('#'+esc(cur.id)); break; }
      let sel = cur.tagName.toLowerCase();
      const cls = [...cur.classList].filter(c => c && !c.startsWith('dsgn'));
      if(cls.length) sel += '.'+cls.map(esc).join('.');
      const par = cur.parentElement;
      if(par){
        const same = [...par.children].filter(c => c.tagName===cur.tagName);
        if(same.length>1) sel += ':nth-of-type('+(same.indexOf(cur)+1)+')';
      }
      parts.unshift(sel);
      cur = cur.parentElement; depth++;
    }
    return parts.join(' > ');
  }
  function keyFor(sel){
    let h=0; for(let i=0;i<sel.length;i++) h=(h*31+sel.charCodeAt(i))|0;
    return sel.replace(/[^A-Za-z0-9_-]+/g,'_').slice(0,120)+'_'+(h>>>0).toString(36);
  }

  /* where a text override should land: the element's own first text node
     (keeps icons/spans inside it intact), or the element itself when empty */
  function textTarget(el){
    const tn = [...el.childNodes].find(n => n.nodeType===3 && n.textContent.trim());
    if(tn) return {node:tn, mode:'node'};
    if(el.children.length===0) return {node:null, mode:'self'};
    return null;
  }

  /* ── apply one override to one element ──────────────── */
  function applyTo(el, d){
    if(!el || !d) return;
    const set = (p,v) => el.style.setProperty(p,v,'important');
    if(d.fontSize) set('font-size', d.fontSize+'px');
    if(d.width)    set('width', d.width);
    if(d.color)    set('color', d.color);
    if(d.background) set('background-color', d.background);
    if(d.margin)   set('margin', d.margin);
    if(d.padding)  set('padding', d.padding);
    if(d.transition) set('transition','all '+(parseInt(d.transition,10)||0)+'ms ease');
    if(d.animation) set('animation', ANIM[d.animation]||'');
    if(typeof d.text==='string' && d.text.length){
      const t = textTarget(el);
      if(t){
        if(!el.hasAttribute('data-dsgn-text'))
          el.setAttribute('data-dsgn-text', JSON.stringify({mode:t.mode, value:(t.mode==='self' ? el.textContent : t.node.textContent)}));
        if(t.mode==='self') el.textContent = d.text; else t.node.textContent = d.text;
      }
    }
  }
  function nodesFor(sel){ try{ return [...document.querySelectorAll(sel)]; }catch(e){ return []; } }
  function applyAll(){
    Object.keys(OVER).forEach(sel => {
      const d = OVER[sel]; if(!d) return;
      nodesFor(sel).forEach(el => applyTo(el,d));
    });
  }

  /* ── load / save / reset ────────────────────────────── */
  async function load(){
    if(!window.$fb) return;
    try{
      const snap = await window.$fb.getDocs(window.$fb.collection(window.$db,COL));
      snap.forEach(d => { const v = d.data()||{}; if(v.selector) OVER[v.selector]=v; });
      applyAll();
    }catch(e){ console.warn('[designer] read failed', e); }
  }
  function save(sel, d){
    if(!window.$fb || !window.IS_ADMIN) return;
    const {doc,setDoc,serverTimestamp} = window.$fb;
    setStatus('…');
    setDoc(doc(window.$db,COL,keyFor(sel)), Object.assign({}, d, {selector:sel, updatedAt:serverTimestamp()}), {merge:true})
      .then(()=>setStatus('✓ اتحفظ'))
      .catch(e=>{ console.warn('[designer] save failed', e); setStatus('⚠️ مش اتحفظ'); });
  }
  function saveSoon(sel, d){
    clearTimeout(saveT);
    saveT = setTimeout(()=>save(sel, OVER[sel]||d), 650);
  }
  function reset(sel){
    delete OVER[sel];
    nodesFor(sel).forEach(el=>{
      STYLE_PROPS.forEach(p=>el.style.removeProperty(p));
      el.style.removeProperty('background-color');
      if(el.hasAttribute('data-dsgn-text')){
        try{
          const o = JSON.parse(el.getAttribute('data-dsgn-text'));
          if(o && o.mode==='node'){
            const tn = [...el.childNodes].find(n => n.nodeType===3);
            if(tn) tn.textContent = o.value; else el.insertBefore(document.createTextNode(o.value), el.firstChild);
          } else if(o) el.textContent = o.value;
        }catch(err){ el.textContent = el.getAttribute('data-dsgn-text'); }
        el.removeAttribute('data-dsgn-text');
      }
    });
    if(window.$fb && window.IS_ADMIN){
      window.$fb.deleteDoc(window.$fb.doc(window.$db,COL,keyFor(sel)))
        .then(()=>setStatus('↺ رجع للأصلي'))
        .catch(()=>setStatus('⚠️ مش رجع'));
    }
  }
  /* a saved layer can be keyed by an older selector for the same element
     (markup moved), so reset sweeps every stored override that lands on it */
  function resetFor(el, sel){
    const keys = new Set([sel]);
    Object.keys(OVER).forEach(k => { if(k!==sel && nodesFor(k).includes(el)) keys.add(k); });
    keys.forEach(k => reset(k));
  }
  function setStatus(t){ const el=document.getElementById('dsgn-status'); if(el) el.textContent=t; }

  /* ── the floating pencil ────────────────────────────── */
  function buildFab(){
    fab = document.createElement('button');
    fab.id = 'dsgn-fab';
    fab.type = 'button';
    fab.title = 'تعديل التصميم';
    fab.setAttribute('aria-label','تعديل التصميم');
    fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
    fab.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleEdit(); });
    document.body.appendChild(fab);
  }
  function syncFab(){
    if(window.IS_ADMIN){ if(!fab) buildFab(); fab.style.display=''; }
    else { if(fab) fab.style.display='none'; if(editing) toggleEdit(false); }
  }

  /* ── edit mode ──────────────────────────────────────── */
  function toggleEdit(force){
    editing = (typeof force==='boolean') ? force : !editing;
    document.body.classList.toggle('dsgn-on', editing);
    if(fab) fab.classList.toggle('on', editing);
    if(editing){
      if(!bar){
        bar = document.createElement('div');
        bar.id = 'dsgn-bar';
        bar.innerHTML = '<span>وضع التعديل: اضغط على أي عنصر</span><button type="button" id="dsgn-exit">إنهاء</button>';
        document.body.appendChild(bar);
        bar.querySelector('#dsgn-exit').addEventListener('click', ()=>toggleEdit(false));
      }
      bar.style.display = 'flex';
      document.addEventListener('click', onClick, true);
      document.addEventListener('mouseover', onOver, true);
    } else {
      if(bar) bar.style.display='none';
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('mouseover', onOver, true);
      clearHi();
      closePanel();
    }
  }
  function clearHi(){ document.querySelectorAll('.dsgn-hi').forEach(e=>e.classList.remove('dsgn-hi')); }
  function skip(el){
    return !el || !el.closest || el===document.body || el===document.documentElement ||
           !!el.closest('#dsgn-fab,#dsgn-bar,#dsgn-panel');
  }
  function onOver(e){
    if(!editing) return;
    if(skip(e.target)) { clearHi(); return; }
    clearHi(); e.target.classList.add('dsgn-hi');
  }
  function onClick(e){
    if(!editing) return;
    if(skip(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    openPanel(e.target);
  }

  /* ── control panel ──────────────────────────────────── */
  function hex(v){
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(v||'');
    if(!m) return '#000000';
    if(m[4]!==undefined && parseFloat(m[4])===0) return '#000000';
    const h = n => ('0'+parseInt(n,10).toString(16)).slice(-2);
    return '#'+h(m[1])+h(m[2])+h(m[3]);
  }
  const px = v => Math.round(parseFloat(v)||0);

  function openPanel(el){
    target = el;
    const sel = cssPath(el);
    const d = OVER[sel] || {};
    const cs = getComputedStyle(el);
    const tt = textTarget(el);
    const isText = !!tt;
    const cur = {
      text: (d.text!=null ? d.text : (tt ? (tt.mode==='self' ? el.textContent : tt.node.textContent).trim() : '')),
      fontSize: d.fontSize || px(cs.fontSize) || 16,
      width: d.width || (px(el.getBoundingClientRect().width) ? px(el.getBoundingClientRect().width)+'px' : ''),
      color: d.color || hex(cs.color),
      background: d.background || hex(cs.backgroundColor),
      padding: d.padding || px(cs.paddingTop),
      margin: d.margin || px(cs.marginTop),
      transition: d.transition || 0,
      animation: d.animation || 'none'
    };
    if(!panel){
      panel = document.createElement('div');
      panel.id = 'dsgn-panel';
      panel.dir = 'rtl';
      document.body.appendChild(panel);
    }
    panel.innerHTML =
      '<div class="dsgn-head"><div><b>تعديل العنصر</b><code id="dsgn-sel"></code></div>'+
      '<button type="button" class="dsgn-x" id="dsgn-close" aria-label="قفل">✕</button></div>'+
      '<div class="dsgn-body">'+
      (isText ? '<label class="dsgn-row dsgn-col"><span>النص</span><textarea id="dsgn-text" rows="2"></textarea></label>' : '')+
      '<label class="dsgn-row"><span>حجم الخط</span><input type="number" id="dsgn-fs" min="8" max="120" step="1"><b id="dsgn-fs-v"></b></label>'+
      '<label class="dsgn-row"><span>العرض</span><input type="text" id="dsgn-w" placeholder="auto / 240px / 100%"></label>'+
      '<label class="dsgn-row"><span>لون النص</span><input type="color" id="dsgn-color"></label>'+
      '<label class="dsgn-row"><span>الخلفية</span><input type="color" id="dsgn-bg"></label>'+
      '<label class="dsgn-row"><span>مسافة داخلية</span><input type="number" id="dsgn-pad" min="0" max="120" step="1"></label>'+
      '<label class="dsgn-row"><span>مسافة خارجية</span><input type="number" id="dsgn-mar" min="0" max="120" step="1"></label>'+
      '<label class="dsgn-row"><span>حركة</span><select id="dsgn-anim">'+
        '<option value="none">بدون</option><option value="pulse">نبض</option><option value="float">طفو</option>'+
        '<option value="glow">توهج</option><option value="fade">ظهور</option></select></label>'+
      '<label class="dsgn-row"><span>مدة الحركة</span><input type="number" id="dsgn-tr" min="0" max="2000" step="50"><i>ms</i></label>'+
      '</div>'+
      '<div class="dsgn-foot"><button type="button" id="dsgn-reset" class="dsgn-rst">رجّع الأصلي</button>'+
      '<span id="dsgn-status"></span><button type="button" id="dsgn-done" class="dsgn-ok">تم</button></div>';

    const q = id => panel.querySelector('#'+id);
    q('dsgn-sel').textContent = sel;
    if(isText) q('dsgn-text').value = cur.text;
    q('dsgn-fs').value = cur.fontSize; q('dsgn-fs-v').textContent = cur.fontSize+'px';
    q('dsgn-w').value = cur.width;
    q('dsgn-color').value = cur.color;
    q('dsgn-bg').value = cur.background;
    q('dsgn-pad').value = cur.padding;
    q('dsgn-mar').value = cur.margin;
    q('dsgn-anim').value = cur.animation;
    q('dsgn-tr').value = cur.transition;

    panel.classList.add('open');
    document.body.classList.add('dsgn-panel');
    // on a phone the sheet covers the page, so bring the element into the free half
    if(window.innerWidth<=560 && el.scrollIntoView) el.scrollIntoView({block:'center',behavior:'smooth'});

    /* live edits */
    const put = (k,v) => {
      OVER[sel] = OVER[sel] || {selector:sel};
      if(v===null || v==='' || v==='none'){ delete OVER[sel][k]; }
      else OVER[sel][k] = v;
      const live = OVER[sel];
      // repaint: clear our props first so a removed value falls back to the stylesheet
      nodesFor(sel).forEach(n => STYLE_PROPS.forEach(p=>n.style.removeProperty(p)));
      nodesFor(sel).forEach(n => applyTo(n, live));
      const left = live ? Object.keys(live).filter(k=>k!=='selector') : [];
      if(!left.length){
        delete OVER[sel];
        if(window.$fb && window.IS_ADMIN)
          window.$fb.deleteDoc(window.$fb.doc(window.$db,COL,keyFor(sel))).catch(()=>{});
      } else saveSoon(sel, live);
    };
    if(isText) q('dsgn-text').addEventListener('input', e => put('text', e.target.value));
    q('dsgn-fs').addEventListener('input', e => {
      const v = parseInt(e.target.value,10)||0;
      q('dsgn-fs-v').textContent = v+'px';
      put('fontSize', v? v : null);
    });
    q('dsgn-w').addEventListener('input', e => put('width', e.target.value.trim()));
    q('dsgn-color').addEventListener('input', e => put('color', e.target.value));
    q('dsgn-bg').addEventListener('input', e => put('background', e.target.value));
    q('dsgn-pad').addEventListener('input', e => { const v=parseInt(e.target.value,10); put('padding', v>0? v+'px': null); });
    q('dsgn-mar').addEventListener('input', e => { const v=parseInt(e.target.value,10); put('margin', v>0? v+'px': null); });
    q('dsgn-anim').addEventListener('change', e => put('animation', e.target.value==='none'? null : e.target.value));
    q('dsgn-tr').addEventListener('input', e => { const v=parseInt(e.target.value,10); put('transition', v>0? v : null); });
    q('dsgn-reset').addEventListener('click', () => { resetFor(el, sel); closePanel(); });
    q('dsgn-done').addEventListener('click', closePanel);
    q('dsgn-close').addEventListener('click', closePanel);
  }
  function closePanel(){
    if(panel) panel.classList.remove('open');
    document.body.classList.remove('dsgn-panel');
    target = null;
  }

  /* ── wire up ────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => { load(); syncFab(); });
  if(window._authReady && window._authReady.then) window._authReady.then(syncFab);
  const _login = window.onLogin, _logout = window.onLogout;
  window.onLogin = function(u){ if(typeof _login==='function') _login(u); syncFab(); };
  window.onLogout = function(){ if(typeof _logout==='function') _logout(); syncFab(); };

  // pages re-render on navigation, so re-apply the saved layer after each render
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => {
      clearTimeout(obsT);
      obsT = setTimeout(applyAll, 250);
    }).observe(document.body, {childList:true, subtree:true});
  });

  window.DESIGN = { overrides: OVER, applyAll, reload: load, path: cssPath };
})();
