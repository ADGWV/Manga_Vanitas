  // Register the service worker so browsers offer "Install app" / add-to-home-screen.
  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('sw.js').catch(function(e){ console.warn('Service worker registration failed', e); });
    });
  }
