  (function(){
    var t=localStorage.getItem('theme');
    if(t) document.documentElement.setAttribute('data-theme',t);
    // Auth ready promise - must be created before module script
    window._authReady = new Promise(function(r){ window._authResolve = r; });
  })();
