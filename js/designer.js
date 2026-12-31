/* ═══ DESIGNER / SITE EDITOR ═══════════════════════════
   Admin-only floating pencil. Tap it → tap any element → restyle it, move it,
   hide it, or add new elements. Everything is saved in Firestore and applied
   for every visitor on load, so nothing lives on the admin's device only.
   The base design stays untouched: this is an inline layer over the CSS.

   Collections
     design_overrides/{key(selector)}  style + text + hidden per element
     design_blocks/{blockId}           elements added from the panel
     design_layout/{key(parentSel)}    child order per container            */
(function(){
  const COL_OV='design_overrides', COL_BL='design_blocks', COL_LY='design_layout';
  const OVER={}, BLOCKS={}, LAYOUT={};
  const ANIM={
    pulse:'dsgn-a-pulse 1.8s ease-in-out infinite',
    float:'dsgn-a-float 2.6s ease-in-out infinite',
    glow :'dsgn-a-glow 2.2s ease-in-out infinite',
    fade :'dsgn-a-fade .5s ease both'
  };
  const STYLE_PROPS=['font-size','width','color','background-color','margin','padding','transition','animation'];
  let editing=false, showHidden=false, fab=null, bar=null, panel=null, menu=null;
  let target=null, saveT=null, obsT=null, dragEl=null;

  /* ── selectors ──────────────────────────────────────── */
  const esc=s=>(window.CSS&&CSS.escape)?CSS.escape(s):String(s).replace(/[^\w-]/g,'\\$&');
  function cssPath(el){
    if(!el||el.nodeType!==1) return '';
    if(el.dataset&&el.dataset.blk) return '[data-blk="'+el.dataset.blk+'"]';
    if(el.id) return '#'+esc(el.id);
    const parts=[]; let cur=el, depth=0;
    while(cur&&cur.nodeType===1&&depth<4){
      if(cur.dataset&&cur.dataset.blk){ parts.unshift('[data-blk="'+cur.dataset.blk+'"]'); break; }
      if(cur.id){ parts.unshift('#'+esc(cur.id)); break; }
      let sel=cur.tagName.toLowerCase();
      const cls=[...cur.classList].filter(c=>c&&!c.startsWith('dsgn'));
      if(cls.length) sel+='.'+cls.map(esc).join('.');
      const par=cur.parentElement;
      if(par){
        const same=[...par.children].filter(c=>c.tagName===cur.tagName);
        if(same.length>1) sel+=':nth-of-type('+(same.indexOf(cur)+1)+')';
      }
      parts.unshift(sel); cur=cur.parentElement; depth++;
    }
    return parts.join(' > ');
  }
  function keyFor(sel){
    let h=0; for(let i=0;i<sel.length;i++) h=(h*31+sel.charCodeAt(i))|0;
    return sel.replace(/[^A-Za-z0-9_-]+/g,'_').slice(0,110)+'_'+(h>>>0).toString(36);
  }
  const nodesFor=sel=>{ try{ return [...document.querySelectorAll(sel)]; }catch(e){ return []; } };
  const fb=()=>window.$fb&&window.$db?window.$fb:null;

  /* ── text targets ───────────────────────────────────── */
  function textTarget(el){
    const tn=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());
    if(tn) return {node:tn,mode:'node'};
    if(el.children.length===0) return {node:null,mode:'self'};
    return null;
  }

  /* ── apply one override ─────────────────────────────── */
  function applyTo(el,d){
    if(!el||!d) return;
    const set=(p,v)=>el.style.setProperty(p,v,'important');
    if(d.fontSize) set('font-size',d.fontSize+'px');
    if(d.width) set('width',d.width);
    if(d.color) set('color',d.color);
    if(d.background) set('background-color',d.background);
    if(d.margin) set('margin',d.margin);
    if(d.padding) set('padding',d.padding);
    if(d.transition) set('transition','all '+(parseInt(d.transition,10)||0)+'ms ease');
    if(d.animation) set('animation',ANIM[d.animation]||'');
    el.classList.toggle('dsgn-hidden', !!d.hidden);
    if(typeof d.text==='string'&&d.text.length){
      const t=textTarget(el);
      if(t){
        if(!el.hasAttribute('data-dsgn-text'))
          el.setAttribute('data-dsgn-text',JSON.stringify({mode:t.mode,value:(t.mode==='self'?el.textContent:t.node.textContent)}));
        if(t.mode==='self') el.textContent=d.text; else t.node.textContent=d.text;
      }
    }
  }
  function applyOverrides(){
    Object.keys(OVER).forEach(sel=>{ const d=OVER[sel]; if(d) nodesFor(sel).forEach(el=>applyTo(el,d)); });
  }

  /* ── elements added from the panel ──────────────────── */
  const KINDS={
    text:    {label:'نص',        icon:'T'},
    heading: {label:'عنوان',     icon:'H'},
    image:   {label:'صورة',      icon:'▣'},
    video:   {label:'فيديو',     icon:'▶'},
    button:  {label:'زر',        icon:'◉'},
    banner:  {label:'بانر',      icon:'▤'},
    divider: {label:'فاصل',      icon:'—'}
  };
  function ytEmbed(url){
    const m=/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{6,})/.exec(url||'');
    return m? 'https://www.youtube.com/embed/'+m[1] : '';
  }
  function renderBlock(b){
    const p=b.props||{}, el=document.createElement(
      b.kind==='heading'?'h2':b.kind==='text'?'p':b.kind==='image'?'figure':
      b.kind==='video'?'div':b.kind==='button'?'a':b.kind==='divider'?'hr':'div');
    el.dataset.blk=b.id;
    el.className='dsgn-el dsgn-el-'+b.kind;
    if(b.kind==='text') el.textContent=p.text||'نص جديد';
    else if(b.kind==='heading') el.textContent=p.text||'عنوان جديد';
    else if(b.kind==='divider') el.className+='';
    else if(b.kind==='image'){
      const img=document.createElement('img');
      img.src=p.src||''; img.alt=p.alt||''; img.loading='lazy';
      el.appendChild(img);
      if(p.text){ const cap=document.createElement('figcaption'); cap.textContent=p.text; el.appendChild(cap); }
    } else if(b.kind==='video'){
      const embed=ytEmbed(p.src);
      if(embed){
        const f=document.createElement('iframe');
        f.src=embed; f.loading='lazy'; f.allow='accelerometer; encrypted-media; picture-in-picture';
        f.setAttribute('allowfullscreen','');
        el.appendChild(f);
      } else {
        const v=document.createElement('video');
        v.src=p.src||''; v.controls=true; v.playsInline=true;
        el.appendChild(v);
      }
    } else if(b.kind==='button'){
      el.href=p.href||'#'; el.textContent=p.text||'زر';
      if(p.href&&p.href!=='#'){ el.target='_blank'; el.rel='noopener'; }
    } else if(b.kind==='banner'){
      const h=document.createElement('b'); h.textContent=p.text||'عنوان البانر';
      const s=document.createElement('span'); s.textContent=p.sub||'وصف قصير للبانر';
      el.appendChild(h); el.appendChild(s);
    }
    return el;
  }
  function parentForBlock(b){
    const list=b.parent?nodesFor(b.parent):[];
    return list[0]||null;
  }
  function applyBlocks(){
    Object.keys(BLOCKS).forEach(id=>{
      const b=BLOCKS[id]; if(!b) return;
      if(document.querySelector('[data-blk="'+id+'"]')) return;
      const parent=parentForBlock(b);
      if(!parent) return;
      const node=renderBlock(b);
      const idx=typeof b.index==='number'? b.index : parent.children.length;
      parent.insertBefore(node, parent.children[idx]||null);
    });
  }

  /* ── order of children inside a container ───────────── */
  function persistLayout(parentEl){
    if(!parentEl||!parentEl.children.length) return;
    const parentSel=cssPath(parentEl);
    const order=[...parentEl.children]
      .filter(el=>!el.classList.contains('dsgn-ui'))
      .map(el=>cssPath(el)).filter(Boolean);
    LAYOUT[parentSel]={parent:parentSel,order:order};
    saveDoc(COL_LY,keyFor(parentSel),{parent:parentSel,order:order});
  }
  function applyLayout(){
    Object.keys(LAYOUT).forEach(sel=>{
      const row=LAYOUT[sel]; if(!row||!row.order) return;
      const parent=nodesFor(sel)[0]; if(!parent) return;
      row.order.forEach(childSel=>{
        const el=nodesFor(childSel)[0];
        if(el&&el.parentElement===parent) parent.appendChild(el);
      });
    });
  }

  /* ── firestore writes ───────────────────────────────── */
  function saveDoc(col,id,data){
    const F=fb();
    if(!F||!window.IS_ADMIN) return Promise.resolve(false);
    setStatus('…');
    return F.setDoc(F.doc(window.$db,col,id),Object.assign({},data,{updatedAt:F.serverTimestamp()}),{merge:true})
      .then(()=>{ setStatus('✓ اتحفظ'); return true; })
      .catch(e=>{ console.warn('[designer] save failed',e); setStatus('⚠️ مش اتحفظ'); return false; });
  }
  function delDoc(col,id){
    const F=fb();
    if(!F||!window.IS_ADMIN) return Promise.resolve(false);
    return F.deleteDoc(F.doc(window.$db,col,id))
      .then(()=>{ setStatus('↺ رجع للأصلي'); return true; })
      .catch(()=>{ setStatus('⚠️ مش اتمسح'); return false; });
  }
  function setStatus(t){ const el=document.getElementById('dsgn-status'); if(el) el.textContent=t; }

  /* ── reset / hide / unhide ──────────────────────────── */
  function reset(sel){
    delete OVER[sel];
    nodesFor(sel).forEach(el=>{
      STYLE_PROPS.forEach(p=>el.style.removeProperty(p));
      el.classList.remove('dsgn-hidden');
      if(el.hasAttribute('data-dsgn-text')){
        try{
          const o=JSON.parse(el.getAttribute('data-dsgn-text'));
          if(o&&o.mode==='node'){
            const tn=[...el.childNodes].find(n=>n.nodeType===3);
            if(tn) tn.textContent=o.value; else el.insertBefore(document.createTextNode(o.value),el.firstChild);
          } else if(o) el.textContent=o.value;
        }catch(err){ el.textContent=el.getAttribute('data-dsgn-text'); }
        el.removeAttribute('data-dsgn-text');
      }
    });
    delDoc(COL_OV,keyFor(sel));
  }
  function resetFor(el,sel){
    const keys=new Set([sel]);
    Object.keys(OVER).forEach(k=>{ if(k!==sel&&nodesFor(k).includes(el)) keys.add(k); });
    keys.forEach(k=>reset(k));
  }

  /* ── the floating pencil ────────────────────────────── */
  function buildFab(){
    fab=document.createElement('button');
    fab.id='dsgn-fab'; fab.type='button';
    fab.className='dsgn-ui';
    fab.title='تعديل التصميم'; fab.setAttribute('aria-label','تعديل التصميم');
    fab.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
    fab.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleEdit();});
    document.body.appendChild(fab);
  }
  function syncFab(){
    if(window.IS_ADMIN){ if(!fab) buildFab(); fab.style.display=''; }
    else { if(fab) fab.style.display='none'; if(editing) toggleEdit(false); }
  }

  /* ── edit mode ──────────────────────────────────────── */
  function buildBar(){
    bar=document.createElement('div');
    bar.id='dsgn-bar'; bar.className='dsgn-ui';
    bar.innerHTML='<span class="dsgn-tip">وضع التعديل: اضغط على أي عنصر</span>'+
      '<button type="button" id="dsgn-add">+ عنصر</button>'+
      '<button type="button" id="dsgn-hidden">المخفي</button>'+
      '<button type="button" id="dsgn-exit">إنهاء</button>';
    document.body.appendChild(bar);
    bar.querySelector('#dsgn-add').addEventListener('click',e=>{e.stopPropagation();openMenu();});
    bar.querySelector('#dsgn-hidden').addEventListener('click',e=>{e.stopPropagation();toggleHidden();});
    bar.querySelector('#dsgn-exit').addEventListener('click',e=>{e.stopPropagation();toggleEdit(false);});
  }
  function toggleEdit(force){
    editing=(typeof force==='boolean')?force:!editing;
    document.body.classList.toggle('dsgn-on',editing);
    if(fab) fab.classList.toggle('on',editing);
    if(editing){
      if(!bar) buildBar();
      bar.style.display='flex';
      document.addEventListener('click',onClick,true);
      document.addEventListener('mouseover',onOver,true);
      document.addEventListener('dragstart',onDragStart,true);
      document.addEventListener('dragover',onDragOver,true);
      document.addEventListener('drop',onDrop,true);
      document.addEventListener('dragend',onDragEnd,true);
    } else {
      if(bar) bar.style.display='none';
      if(showHidden) toggleHidden();
      closePanel(); closeMenu();
      document.removeEventListener('click',onClick,true);
      document.removeEventListener('mouseover',onOver,true);
      document.removeEventListener('dragstart',onDragStart,true);
      document.removeEventListener('dragover',onDragOver,true);
      document.removeEventListener('drop',onDrop,true);
      document.removeEventListener('dragend',onDragEnd,true);
    }
  }
  function toggleHidden(){
    showHidden=!showHidden;
    document.body.classList.toggle('dsgn-showhidden',showHidden);
    const b=document.getElementById('dsgn-hidden');
    if(b) b.classList.toggle('on',showHidden);
  }
  function isUI(el){ return !el||!el.closest||!!el.closest('#dsgn-fab,#dsgn-bar,#dsgn-panel,#dsgn-menu'); }
  function skip(el){ return isUI(el)||el===document.body||el===document.documentElement; }
  function clearHi(){ document.querySelectorAll('.dsgn-hi').forEach(e=>e.classList.remove('dsgn-hi')); }
  function onOver(e){
    if(!editing||skip(e.target)) { if(skip(e.target)) clearHi(); return; }
    clearHi(); e.target.classList.add('dsgn-hi');
    if(e.target.setAttribute) e.target.setAttribute('draggable','true');
  }
  function onClick(e){
    if(!editing||skip(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    openPanel(e.target);
  }
  /* drag to reorder inside the same container */
  function onDragStart(e){
    if(!editing||skip(e.target)) return;
    dragEl=e.target; e.dataTransfer.effectAllowed='move';
    try{ e.dataTransfer.setData('text/plain',cssPath(e.target)); }catch(err){}
    dragEl.classList.add('dsgn-dragging');
  }
  function onDragOver(e){
    if(!editing||!dragEl) return;
    const over=e.target;
    if(skip(over)||over===dragEl||!dragEl.parentElement||over.parentElement!==dragEl.parentElement) return;
    e.preventDefault();
    const r=over.getBoundingClientRect();
    const before=(e.clientY-r.top)<r.height/2;
    dragEl.parentElement.insertBefore(dragEl, before?over:over.nextSibling);
  }
  function onDrop(e){
    if(!editing||!dragEl) return;
    e.preventDefault();
    persistLayout(dragEl.parentElement);
  }
  function onDragEnd(){
    if(dragEl){ dragEl.classList.remove('dsgn-dragging'); dragEl.removeAttribute('draggable'); }
    dragEl=null;
  }

  /* ── add-element menu ───────────────────────────────── */
  function insertParent(){
    if(target&&target.parentElement&&!target.parentElement.classList.contains('pg')) return target.parentElement;
    const pg=document.getElementById('pg-'+(window.CUR||'home'))||document.querySelector('.main')||document.body;
    let zone=pg.querySelector(':scope > .dsgn-zone');
    if(!zone){ zone=document.createElement('section'); zone.className='dsgn-zone'; pg.appendChild(zone); }
    return zone;
  }
  function openMenu(){
    closePanel();
    if(!menu){
      menu=document.createElement('div');
      menu.id='dsgn-menu'; menu.className='dsgn-ui'; menu.dir='rtl';
      menu.innerHTML=
        '<div class="dsgn-mhead"><b>إضافة عنصر</b><button type="button" id="dsgn-mx" aria-label="قفل">✕</button></div>'+
        '<div class="dsgn-kinds">'+Object.keys(KINDS).map(k=>
          '<button type="button" class="dsgn-kind" data-kind="'+k+'"><i>'+KINDS[k].icon+'</i><span>'+KINDS[k].label+'</span></button>').join('')+'</div>'+
        '<div class="dsgn-fields">'+
          '<label class="dsgn-f" data-for="text"><span>النص</span><input type="text" id="dsgn-f-text" placeholder="اكتب النص"></label>'+
          '<label class="dsgn-f" data-for="heading"><span>العنوان</span><input type="text" id="dsgn-f-head" placeholder="عنوان"></label>'+
          '<label class="dsgn-f" data-for="image video"><span>الرابط</span><input type="text" id="dsgn-f-src" placeholder="https://…"></label>'+
          '<label class="dsgn-f" data-for="image"><span>وصف الصورة</span><input type="text" id="dsgn-f-cap" placeholder="اختياري"></label>'+
          '<label class="dsgn-f" data-for="button"><span>نص الزر</span><input type="text" id="dsgn-f-bt" placeholder="اضغط هنا"></label>'+
          '<label class="dsgn-f" data-for="button"><span>لينك الزر</span><input type="text" id="dsgn-f-href" placeholder="https://… أو #/manga/ID"></label>'+
          '<label class="dsgn-f" data-for="banner"><span>عنوان البانر</span><input type="text" id="dsgn-f-bt2" placeholder="عنوان"></label>'+
          '<label class="dsgn-f" data-for="banner"><span>وصف البانر</span><input type="text" id="dsgn-f-sub" placeholder="وصف قصير"></label>'+
          '<button type="button" id="dsgn-addok" class="dsgn-ok">أضف العنصر</button>'+
        '</div>';
      document.body.appendChild(menu);
      menu.querySelector('#dsgn-mx').addEventListener('click',e=>{e.stopPropagation();closeMenu();});
      menu.querySelectorAll('.dsgn-kind').forEach(btn=>{
        btn.addEventListener('click',e=>{
          e.stopPropagation();
          menu.querySelectorAll('.dsgn-kind').forEach(b=>b.classList.remove('on'));
          btn.classList.add('on');
          menu.dataset.kind=btn.dataset.kind;
          const kind=btn.dataset.kind;
          menu.querySelectorAll('.dsgn-f').forEach(f=>{
            const forK=(f.dataset.for||'').split(' ');
            f.style.display=forK.includes(kind)?'flex':'none';
          });
        });
      });
      menu.querySelector('#dsgn-addok').addEventListener('click',e=>{e.stopPropagation();addBlock();});
    }
    menu.classList.add('open');
    const first=menu.querySelector('.dsgn-kind');
    if(first&&!menu.dataset.kind) first.click();
  }
  function closeMenu(){ if(menu) menu.classList.remove('open'); }

  function addBlock(){
    const kind=menu&&menu.dataset.kind; if(!kind) return;
    const val=id=>{ const el=menu.querySelector('#'+id); return el?el.value.trim():''; };
    const props={};
    if(kind==='text') props.text=val('dsgn-f-text')||'نص جديد';
    if(kind==='heading') props.text=val('dsgn-f-head')||'عنوان جديد';
    if(kind==='image'){ props.src=val('dsgn-f-src'); props.text=val('dsgn-f-cap'); if(!props.src) return setMenuErr('محتاج رابط صورة'); }
    if(kind==='video'){ props.src=val('dsgn-f-src'); if(!props.src) return setMenuErr('محتاج رابط فيديو'); }
    if(kind==='button'){ props.text=val('dsgn-f-bt')||'زر'; props.href=val('dsgn-f-href')||'#'; }
    if(kind==='banner'){ props.text=val('dsgn-f-bt2')||'عنوان البانر'; props.sub=val('dsgn-f-sub')||''; }
    const parent=insertParent();
    const parentSel=cssPath(parent);
    const id='blk_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const index=target&&target.parentElement===parent? [...parent.children].indexOf(target)+1 : parent.children.length;
    const block={id:id,kind:kind,props:props,parent:parentSel,index:index};
    BLOCKS[id]=block;
    const node=renderBlock(block);
    parent.insertBefore(node,parent.children[index]||null);
    saveDoc(COL_BL,id,block);
    persistLayout(parent);
    closeMenu();
    setTimeout(()=>openPanel(node),60);
  }
  function setMenuErr(msg){
    const el=document.getElementById('dsgn-mnote');
    if(el) el.textContent=msg;
    return false;
  }

  /* ── control panel ──────────────────────────────────── */
  function hex(v){
    const m=/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(v||'');
    if(!m) return '#000000';
    if(m[4]!==undefined&&parseFloat(m[4])===0) return '#000000';
    const h=n=>('0'+parseInt(n,10).toString(16)).slice(-2);
    return '#'+h(m[1])+h(m[2])+h(m[3]);
  }
  const px=v=>Math.round(parseFloat(v)||0);

  function openPanel(el){
    target=el;
    const sel=cssPath(el);
    const d=OVER[sel]||{};
    const cs=getComputedStyle(el);
    const tt=textTarget(el);
    const isBlock=!!el.dataset.blk;
    const blk=isBlock?BLOCKS[el.dataset.blk]:null;
    const cur={
      text:(d.text!=null?d.text:(tt?(tt.mode==='self'?el.textContent:tt.node.textContent).trim():'')),
      fontSize:d.fontSize||px(cs.fontSize)||16,
      width:d.width||(px(el.getBoundingClientRect().width)?px(el.getBoundingClientRect().width)+'px':''),
      color:d.color||hex(cs.color),
      background:d.background||hex(cs.backgroundColor),
      padding:d.padding||px(cs.paddingTop),
      margin:d.margin||px(cs.marginTop),
      transition:d.transition||0,
      animation:d.animation||'none'
    };
    if(!panel){
      panel=document.createElement('div');
      panel.id='dsgn-panel'; panel.className='dsgn-ui'; panel.dir='rtl';
      document.body.appendChild(panel);
    }
    panel.innerHTML=
      '<div class="dsgn-head"><div><b>تعديل العنصر</b><code id="dsgn-sel"></code></div>'+
      '<button type="button" class="dsgn-x" id="dsgn-close" aria-label="قفل">✕</button></div>'+
      '<div class="dsgn-body">'+
      (tt?'<label class="dsgn-row dsgn-col"><span>النص</span><textarea id="dsgn-text" rows="2"></textarea></label>':'')+
      (isBlock?'<label class="dsgn-row dsgn-col"><span>الرابط / المصدر</span><input type="text" id="dsgn-src" placeholder="https://…"></label>':'')+
      '<label class="dsgn-row"><span>حجم الخط</span><input type="number" id="dsgn-fs" min="8" max="140" step="1"><b id="dsgn-fs-v"></b></label>'+
      '<label class="dsgn-row"><span>العرض</span><input type="text" id="dsgn-w" placeholder="auto / 240px / 100%"></label>'+
      '<label class="dsgn-row"><span>لون النص</span><input type="color" id="dsgn-color"></label>'+
      '<label class="dsgn-row"><span>الخلفية</span><input type="color" id="dsgn-bg"></label>'+
      '<label class="dsgn-row"><span>مسافة داخلية</span><input type="number" id="dsgn-pad" min="0" max="160" step="1"></label>'+
      '<label class="dsgn-row"><span>مسافة خارجية</span><input type="number" id="dsgn-mar" min="0" max="160" step="1"></label>'+
      '<label class="dsgn-row"><span>حركة</span><select id="dsgn-anim">'+
        '<option value="none">بدون</option><option value="pulse">نبض</option><option value="float">طفو</option>'+
        '<option value="glow">توهج</option><option value="fade">ظهور</option></select></label>'+
      '<label class="dsgn-row"><span>مدة الحركة</span><input type="number" id="dsgn-tr" min="0" max="3000" step="50"><i>ms</i></label>'+
      '<div class="dsgn-row"><span>المكان</span><span class="dsgn-move"><button type="button" id="dsgn-up" title="فوق">▲</button>'+
        '<button type="button" id="dsgn-down" title="تحت">▼</button></span></div>'+
      '</div>'+
      '<div class="dsgn-foot"><button type="button" id="dsgn-del" class="dsgn-del">حذف</button>'+
      '<button type="button" id="dsgn-reset" class="dsgn-rst">رجّع الأصلي</button>'+
      '<span id="dsgn-status"></span><button type="button" id="dsgn-done" class="dsgn-ok">تم</button></div>';

    const q=id=>panel.querySelector('#'+id);
    q('dsgn-sel').textContent=sel;
    if(tt) q('dsgn-text').value=cur.text;
    if(isBlock) q('dsgn-src').value=(blk&&(blk.props&&(blk.props.src||blk.props.href)))||'';
    q('dsgn-fs').value=cur.fontSize; q('dsgn-fs-v').textContent=cur.fontSize+'px';
    q('dsgn-w').value=cur.width; q('dsgn-color').value=cur.color; q('dsgn-bg').value=cur.background;
    q('dsgn-pad').value=cur.padding; q('dsgn-mar').value=cur.margin;
    q('dsgn-anim').value=cur.animation; q('dsgn-tr').value=cur.transition;

    panel.classList.add('open');
    document.body.classList.add('dsgn-panel');
    if(window.innerWidth<=560&&el.scrollIntoView) el.scrollIntoView({block:'center',behavior:'smooth'});

    const put=(k,v)=>{
      OVER[sel]=OVER[sel]||{selector:sel};
      if(v===null||v===''||v==='none') delete OVER[sel][k]; else OVER[sel][k]=v;
      const live=OVER[sel];
      nodesFor(sel).forEach(n=>STYLE_PROPS.forEach(p=>n.style.removeProperty(p)));
      nodesFor(sel).forEach(n=>applyTo(n,live));
      const left=Object.keys(live).filter(x=>x!=='selector');
      if(!left.length){ delete OVER[sel]; delDoc(COL_OV,keyFor(sel)); }
      else { clearTimeout(saveT); saveT=setTimeout(()=>saveDoc(COL_OV,keyFor(sel),OVER[sel]),650); }
    };
    if(tt) q('dsgn-text').addEventListener('input',e=>put('text',e.target.value));
    if(isBlock) q('dsgn-src').addEventListener('input',e=>{
      const v=e.target.value.trim();
      const b=BLOCKS[el.dataset.blk]; if(!b) return;
      b.props=b.props||{};
      if(b.kind==='button') b.props.href=v; else b.props.src=v;
      const fresh=renderBlock(b);
      el.replaceWith(fresh); target=fresh;
      saveDoc(COL_BL,b.id,b);
    });
    q('dsgn-fs').addEventListener('input',e=>{ const v=parseInt(e.target.value,10)||0; q('dsgn-fs-v').textContent=v+'px'; put('fontSize',v||null); });
    q('dsgn-w').addEventListener('input',e=>put('width',e.target.value.trim()));
    q('dsgn-color').addEventListener('input',e=>put('color',e.target.value));
    q('dsgn-bg').addEventListener('input',e=>put('background',e.target.value));
    q('dsgn-pad').addEventListener('input',e=>{ const v=parseInt(e.target.value,10); put('padding',v>0?v+'px':null); });
    q('dsgn-mar').addEventListener('input',e=>{ const v=parseInt(e.target.value,10); put('margin',v>0?v+'px':null); });
    q('dsgn-anim').addEventListener('change',e=>put('animation',e.target.value==='none'?null:e.target.value));
    q('dsgn-tr').addEventListener('input',e=>{ const v=parseInt(e.target.value,10); put('transition',v>0?v:null); });
    q('dsgn-up').addEventListener('click',()=>move(-1));
    q('dsgn-down').addEventListener('click',()=>move(1));
    q('dsgn-del').addEventListener('click',()=>removeElement(el,sel));
    q('dsgn-reset').addEventListener('click',()=>{ resetFor(el,sel); closePanel(); });
    q('dsgn-done').addEventListener('click',closePanel);
    q('dsgn-close').addEventListener('click',closePanel);
  }
  function closePanel(){
    if(panel) panel.classList.remove('open');
    document.body.classList.remove('dsgn-panel');
    target=null;
  }
  function move(dir){
    const el=target; if(!el||!el.parentElement) return;
    const parent=el.parentElement;
    const sibs=[...parent.children];
    const i=sibs.indexOf(el);
    const j=i+dir;
    if(j<0||j>=sibs.length) return;
    if(dir<0) parent.insertBefore(el,sibs[j]);
    else parent.insertBefore(el,sibs[j].nextSibling);
    persistLayout(parent);
    if(el.scrollIntoView) el.scrollIntoView({block:'center'});
  }
  function removeElement(el,sel){
    const parent=el.parentElement;
    if(el.dataset.blk){
      delete BLOCKS[el.dataset.blk];
      el.remove();
      delDoc(COL_BL,el.dataset.blk);
    } else {
      OVER[sel]=Object.assign({},OVER[sel]||{selector:sel},{hidden:true});
      el.classList.add('dsgn-hidden');
      saveDoc(COL_OV,keyFor(sel),OVER[sel]);
    }
    if(parent) persistLayout(parent);
    closePanel();
  }

  /* ── load ───────────────────────────────────────────── */
  function applyAll(){ applyOverrides(); applyBlocks(); applyLayout(); }
  async function load(){
    const F=fb(); if(!F) return;
    try{
      const [ov,bl,ly]=await Promise.all([
        F.getDocs(F.collection(window.$db,COL_OV)),
        F.getDocs(F.collection(window.$db,COL_BL)),
        F.getDocs(F.collection(window.$db,COL_LY))
      ]);
      ov.forEach(d=>{ const v=d.data()||{}; if(v.selector) OVER[v.selector]=v; });
      bl.forEach(d=>{ const v=d.data()||{}; if(v.id) BLOCKS[v.id]=v; });
      ly.forEach(d=>{ const v=d.data()||{}; if(v.parent) LAYOUT[v.parent]=v; });
      applyAll();
    }catch(e){ console.warn('[designer] load failed',e); }
  }

  /* ── wire up ────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded',()=>{
    load(); syncFab();
    new MutationObserver(()=>{ clearTimeout(obsT); obsT=setTimeout(applyAll,250); })
      .observe(document.body,{childList:true,subtree:true});
  });
  if(window._authReady&&window._authReady.then) window._authReady.then(syncFab);
  const _login=window.onLogin,_logout=window.onLogout;
  window.onLogin=function(u){ if(typeof _login==='function') _login(u); syncFab(); };
  window.onLogout=function(){ if(typeof _logout==='function') _logout(); syncFab(); };

  window.DESIGN={overrides:OVER,blocks:BLOCKS,layout:LAYOUT,applyAll:applyAll,reload:load,path:cssPath};
})();
