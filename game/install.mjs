/* PWA lifecycle belongs solely to this app. No game save, session, or legacy
   storage access; an update activates only after old game clients close. */
const button=document.getElementById('install-app');
const status=document.getElementById('offline-status');
const dialog=document.getElementById('install-dialog');
const hint=document.getElementById('install-hint');
const standaloneQuery=matchMedia('(display-mode: standalone)');
let promptEvent=null,registration=null,ready=false,checking=false,notice='';
const standalone=()=>standaloneQuery.matches||navigator.standalone===true;
function render(){
  if(button)button.hidden=standalone();
  if(!status)return;
  status.dataset.ready=String(ready);
  let label=notice||'Preparing offline play…';
  if(registration?.waiting&&navigator.serviceWorker.controller){
    label='Update ready. Close all AetherVeil tabs/app and reopen.';
  }else if(ready){label=(standalone()?'Installed · ':'')+'Offline ready';}
  status.textContent=label;
}
function verifyReady(){
  if(checking||!navigator.serviceWorker?.controller)return;
  checking=true;
  const channel=new MessageChannel();
  const timer=setTimeout(()=>{channel.port1.close();checking=false;ready=false;notice='Offline readiness could not be checked.';render();},3000);
  channel.port1.onmessage=event=>{
    clearTimeout(timer);channel.port1.close();checking=false;
    ready=event.data?.complete===true;
    notice=ready?'':'Offline files are missing. Reopen online to prepare them.';
    render();
  };
  navigator.serviceWorker.controller.postMessage('AETHERVEIL_CACHE_STATUS',[channel.port2]);
}
function watch(worker){
 if(!worker)return;
 const changed=()=>{
  if(worker.state==='redundant'&&!navigator.serviceWorker.controller){notice='Offline setup incomplete. Reopen online to try again.';}
  if(worker.state==='installed'||worker.state==='activated')verifyReady();
  render();
 };
 worker.addEventListener('statechange',changed);changed();
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;render();});
window.addEventListener('appinstalled',()=>{promptEvent=null;notice='Installed';render();});
standaloneQuery.addEventListener?.('change',render);
function platformInstructions(){
 const ua=navigator.userAgent||'', apple=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(apple)return 'In Safari, tap Share, then Add to Home Screen. Choose Open as Web App if shown. Open AetherVeil from its new icon.';
 if(/Android/i.test(ua))return 'Open this page in Chrome. From its menu choose Install app (not Create shortcut). If Install app is missing, allow offline setup to finish and try again while online.';
 if(/Chrome|Chromium|Edg/i.test(ua))return "Use your browser's Install AetherVeil option in the address bar or menu. If it is unavailable, allow offline setup to finish while online.";
 return 'Use a browser that supports installing web apps, such as Chrome, Edge, or mobile Safari. This browser may not offer standalone app installation.';
}
function openInstructions(){
 if(!dialog||!hint)return;
 hint.textContent=platformInstructions();
 if(typeof dialog.showModal==='function'&&!dialog.open)dialog.showModal();else dialog.setAttribute('open','');
}
button?.addEventListener('click',async()=>{
 if(!promptEvent){openInstructions();return;}
 const event=promptEvent;promptEvent=null;
 try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='dismissed')notice='Installation cancelled. You can try again from the browser menu.';}
 catch{openInstructions();}
 render();
});
document.getElementById('install-close')?.addEventListener('click',()=>dialog.close?.());
dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close?.();});
if('serviceWorker' in navigator&&window.isSecureContext){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{verifyReady();render();});
 window.addEventListener('online',()=>{registration?.update().catch(()=>{});verifyReady();});
 navigator.serviceWorker.register(new URL('sw.js',import.meta.url),{scope:'./',updateViaCache:'none'}).then(reg=>{
   registration=reg;
   watch(reg.installing);
   reg.addEventListener('updatefound',()=>watch(reg.installing));
   navigator.serviceWorker.ready.then(()=>{verifyReady();render();});
   verifyReady();render();
 }).catch(()=>{notice='Offline setup unavailable. Open online in a compatible browser.';render();});
}else{notice='Offline installation is unavailable in this browser.';render();}
render();