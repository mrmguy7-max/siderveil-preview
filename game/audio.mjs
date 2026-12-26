// AetherVeil soundtrack owner. Audio assets are unchanged original SIDERVEIL
// project files; loop boundaries are those verified in its source manifest.
// Each document owns at most one context; a short same-tab checkpoint carries
// transport OR a genuine pending playback intent after deliberate navigation.
// The browser always controls cross-document autoplay; a new trusted gesture
// can recover a blocked resume. Original cue buffers are reused for variants.
const PREF_KEY='aetherveil.preview.v2.audio.preferences';
const HANDOFF_KEY='aetherveil.preview.v2.audio.handoff';
const TRACKS=Object.freeze({'music-veil':{start:.5,end:64.5},'music-crossing':{start:.5,end:48.5}});
const CUES=Object.freeze(['select','dispatch','arrival','capture','lost','supply-cut','supply-restore']);
const cueSet=new Set(CUES),FADE=1.8,HANDOFF_TTL=15000,AUDIO_ROOT=new URL('./audio/',import.meta.url);
const VARIANTS=Object.freeze({
  select:{asset:'select',rate:1,gain:.60,min:160},
  dispatch:{asset:'dispatch',rate:1,gain:.90,min:120},
  arrival:{asset:'arrival',rate:1,gain:.54,min:350},
  capture:{asset:'capture',rate:1,gain:.88,min:220},
  lost:{asset:'lost',rate:1,gain:.82,min:300},
  'supply-cut':{asset:'supply-cut',rate:1,gain:.8,min:250},
  'supply-restore':{asset:'supply-restore',rate:1,gain:.8,min:250},
  upgrade:{asset:'supply-restore',rate:1.2,gain:.92,min:110},
  power:{asset:'supply-cut',rate:.86,gain:.85,min:160},
  victory:{asset:'capture',rate:.86,gain:1,min:800},
  defeat:{asset:'lost',rate:.82,gain:.95,min:800}
});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const saneVolume=(v,fallback=.8)=>typeof v==='number'&&Number.isFinite(v)?clamp(v):fallback;
const validTrack=id=>Object.hasOwn(TRACKS,id);
// Existing saves used a single volume/mute for both channels. Read them as
// equal initial preferences without touching campaign state or forcing a write.
function readPrefs(){try{const v=JSON.parse(localStorage.getItem(PREF_KEY));const volume=saneVolume(v?.volume),muted=v?.muted===true;
  return {volume,muted,sfxVolume:saneVolume(v?.sfxVolume,volume),sfxMuted:typeof v?.sfxMuted==='boolean'?v.sfxMuted:muted}
}catch{return {volume:.8,muted:false,sfxVolume:.8,sfxMuted:false}}}
let prefs=readPrefs(),scene='home',desired='music-veil',activeId=null,context=null,musicGain=null,cueGain=null,musicMeter=null,cueMeter=null;
let started=false,installed=false,gestureSeen=false,handoff=null,handoffUsed=false,syncPromise=null,serial=0,failures=0,sceneRevision=0,pendingCues=0,pageHidden=false;
const bytes=new Map(),decoded=new Map(),voices=new Map(),listeners=new Set(),cueVoices=new Set(),cueTimes=new Map(),transitions=[],cueHistory=[];
const notify=()=>{for(const f of listeners){try{f({...prefs})}catch{}}};
function persist(){try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs))}catch{}}
function applyPrefs(){if(!context||!musicGain)return;const now=context.currentTime;
  for(const [g,target] of [[musicGain,prefs.muted?0:.45*prefs.volume],[cueGain,prefs.sfxMuted?0:.52*prefs.sfxVolume]]){
    g.gain.cancelScheduledValues(now);
    // Idle buses may stop sample processing; commit their target directly
    // so the next effect starts at the new volume, not a stale ramp value.
    if((g===cueGain&&cueVoices.size===0)||(g===musicGain&&voices.size===0))g.gain.value=target;
    else g.gain.setTargetAtTime(target,now,.06);
  }
}
export function getAudioPrefs(){return {...prefs}}
export function subscribeAudio(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);try{fn({...prefs})}catch{}return()=>listeners.delete(fn)}
export function setVolume(value){prefs={...prefs,volume:saneVolume(value,prefs.volume)};persist();applyPrefs();notify();return prefs.volume}
export function setMuted(value){prefs={...prefs,muted:Boolean(value)};persist();applyPrefs();notify();return prefs.muted}
export function setSfxVolume(value){prefs={...prefs,sfxVolume:saneVolume(value,prefs.sfxVolume)};persist();applyPrefs();notify();return prefs.sfxVolume}
export function setSfxMuted(value){prefs={...prefs,sfxMuted:Boolean(value)};persist();applyPrefs();notify();return prefs.sfxMuted}
// Fetching ahead may reduce the gesture-to-first-sound delay, but it does not
// create an AudioContext, initiate playback, or affect user/system volume.
function fetchBytes(id){if(!validTrack(id)&&!cueSet.has(id))return Promise.resolve(null);if(bytes.has(id))return bytes.get(id);
  const task=fetch(new URL(id+'.mp3',AUDIO_ROOT),{credentials:'same-origin'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()}).catch(()=>{bytes.delete(id);failures++;return null});
  bytes.set(id,task);return task;
}
function decode(id){if(!context)return Promise.resolve(null);if(decoded.has(id))return decoded.get(id);
  let task=fetchBytes(id).then(buf=>buf?context.decodeAudioData(buf.slice(0)):null).catch(()=>{failures++;return null}).then(b=>{if(!b)decoded.delete(id);return b});
  decoded.set(id,task);return task;
}
function sceneTrack(value,biome){const v=String(value||'home').toLowerCase(),b=String(biome||'').toLowerCase();
  // Keep an existing track uninterrupted when opening a map or outcome.
  // Only deliberate late-biome transitions change the musical palette.
  if(v==='result'||v==='map'||v==='powers'||v==='appearance'||v==='settings')return desired;
  if(v.startsWith('battle')&&(/plasma|warped|fauna/.test(v+' '+b)))return 'music-crossing';
  if(v.startsWith('battle')&&!(v.includes(':')||b))return desired;
  return 'music-veil';
}
export function setScene(value='home',biome){if(value&&typeof value==='object'){biome=value.biome;value=value.scene??'home'}scene=String(value||'home');const next=sceneTrack(scene,biome);if(next!==desired){desired=next;sceneRevision++}
  fetchBytes(desired);if(context?.state==='running'&&!pageHidden)void sync();return desired}
function readHandoff(){try{let h=JSON.parse(sessionStorage.getItem(HANDOFF_KEY));sessionStorage.removeItem(HANDOFF_KEY);let age=Date.now()-h?.at;
  if(!validTrack(h?.id)||!Number.isFinite(age)||age<0||age>=HANDOFF_TTL)return null;
  if(h.started===true&&Number.isFinite(h.offset)&&h.offset>=TRACKS[h.id].start&&h.offset<TRACKS[h.id].end)return h;
  if(h.started===false&&h.pending===true)return {...h,offset:null};
}catch{}return null}
function offset(v){const now=context?.currentTime??0,span=v.end-v.begin;
  return v.begin+((v.offset-v.begin+Math.max(0,now-v.start))%span+span)%span;
}
function currentGain(v,now){let e=v.envelope;if(now<=e.start)return e.from;if(now>=e.end)return e.to;
  return e.from+(e.to-e.from)*(now-e.start)/(e.end-e.start);
}
function retire(v){if(v.timer!==null)clearTimeout(v.timer);let wait=()=>{if(voices.get(v.id)!==v||v.envelope.to!==0)return;
    let left=v.envelope.end-context.currentTime;if(left>.015){v.timer=setTimeout(wait,Math.max(30,left*1000+20));return;}
    try{v.source.stop()}catch{}try{v.source.disconnect();v.gain.disconnect()}catch{}voices.delete(v.id);v.timer=null;
  };v.timer=setTimeout(wait,Math.max(30,(v.envelope.end-context.currentTime)*1000+25));
}
function fade(v,to,duration){const now=context.currentTime,from=currentGain(v,now);
  if(v.timer!==null){clearTimeout(v.timer);v.timer=null}
  v.gain.gain.cancelScheduledValues(now);v.gain.gain.setValueAtTime(from,now);v.gain.gain.linearRampToValueAtTime(to,now+duration);
  v.envelope={from,to,start:now,end:now+duration};if(!to)retire(v);
}
async function activate(id,initialOffset){if(context?.state!=='running'||pageHidden||!validTrack(id))return false;
  if(activeId===id&&voices.has(id)&&voices.get(id).envelope.to===1)return true;
  const b=await decode(id);if(!b||context?.state!=='running'||pageHidden)return false;
  let now=context.currentTime,current=voices.get(id),prev=activeId;
  if(!current){const t=TRACKS[id],end=Math.min(t.end,b.duration);
    if(end<=t.start+.25){failures++;return false}
    const src=context.createBufferSource(),gain=context.createGain();
    src.buffer=b;src.loop=true;src.loopStart=t.start;src.loopEnd=end;gain.gain.value=0;src.connect(gain);gain.connect(musicGain);
    let off=Number.isFinite(initialOffset)?clamp(initialOffset,t.start,end-.001):t.start;
    src.start(0,off);
    current={id,source:src,gain,serial:++serial,start:now,offset:off,begin:t.start,end,envelope:{from:0,to:0,start:now,end:now},timer:null};voices.set(id,current);
  }
  const duration=prev?FADE:Number.isFinite(initialOffset)?.18:.6;
  for(const v of voices.values())if(v!==current&&v.envelope.to!==0)fade(v,0,duration);
  fade(current,1,duration);activeId=id;started=true;transitions.push({from:prev,to:id,at:now,duration,serial:current.serial});
  if(transitions.length>30)transitions.shift();return true;
}
function sync(){if(syncPromise)return syncPromise;if(context?.state!=='running'||pageHidden)return Promise.resolve(false);
  let observed=sceneRevision;
  syncPromise=(async()=>{let ok=false;
    if(!handoffUsed&&handoff&&!activeId){handoffUsed=true;
      // A pending (never-audible) source need not play before the new scene.
      if(handoff.started)ok=await activate(handoff.id,handoff.offset)
    }
    // Keep the old audible voice until the latest target buffer can start.
    // A maximum of two source tracks exist, regardless of scene churn.
    for(let i=0;i<4&&context?.state==='running'&&!pageHidden;i++){
      observed=sceneRevision;const id=desired;ok=await activate(id)||ok;if(id===desired)break;
    }
    return ok;
  })().catch(()=>{failures++;return false}).finally(()=>{syncPromise=null;if(!pageHidden&&sceneRevision!==observed&&context?.state==='running')void sync()});
  return syncPromise;
}
function createContext(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
  try{context=new AC();musicGain=context.createGain();cueGain=context.createGain();
    musicGain.gain.value=prefs.muted?0:.45*prefs.volume;cueGain.gain.value=prefs.sfxMuted?0:.52*prefs.sfxVolume;
    // Analysers are passive graph taps: measurements confirm decoded signal
    // reached each output bus without changing the device's volume.
    musicMeter=context.createAnalyser();cueMeter=context.createAnalyser();
    musicMeter.fftSize=1024;cueMeter.fftSize=1024;
    musicGain.connect(musicMeter);cueGain.connect(cueMeter);musicMeter.connect(context.destination);cueMeter.connect(context.destination);return true
  }catch{context=null;musicGain=cueGain=musicMeter=cueMeter=null;failures++;return false}
}
async function runningContext(){
  if(!gestureSeen&&navigator.userActivation?.isActive===true)gestureSeen=true;
  if(pageHidden||(!gestureSeen&&!handoff&&!started))return false;
  if(!context&&!createContext())return false;
  try{if(context.state!=='running')await context.resume();return context.state==='running'&&!pageHidden}catch{failures++;return false}
}
async function resumeImpl(){
  if(!await runningContext())return false;
  // Cues warm independently, so the first command is not held behind a
  // multi-megabyte music decode.
  for(const id of CUES)void decode(id);
  return sync();
}
export function start(){if(!installed)ensure(scene);return resumeImpl()}
export function resume(){return start()}
function onGesture(e){if(!e.isTrusted||(e.type==='pointerdown'&&e.pointerType==='touch'))return;
  // Explicit user activation is required from actual browser events.
  gestureSeen=true;void resumeImpl()
}
function saveTransport(){
  const v=voices.get(activeId),now=Date.now();
  let record=null;
  if(v&&started)record={id:v.id,offset:offset(v),at:now,started:true};
  else if(handoff?.started===true)record={...handoff,at:now};
  else if(gestureSeen||handoff?.pending===true)record={id:desired,offset:null,at:now,started:false,pending:true};
  if(record)try{sessionStorage.setItem(HANDOFF_KEY,JSON.stringify(record))}catch{}
  return !!record;
}
// Call synchronously inside the actual navigation handler. Crucially, a
// trusted Play gesture may have happened before the first decode finished.
export function prepareNavigation(){
  if(navigator.userActivation?.isActive===true)gestureSeen=true;
  if(gestureSeen&&!context)void resumeImpl();
  return saveTransport();
}
function onPageHide(){saveTransport();pageHidden=true;try{void context?.suspend().catch(()=>{})}catch{}}
function onPageShow(e){pageHidden=false;if(!e.persisted)return;try{sessionStorage.removeItem(HANDOFF_KEY)}catch{};if(started||gestureSeen||handoff)void resumeImpl()}
function onStorage(e){if(e.key!==PREF_KEY)return;prefs=readPrefs();applyPrefs();notify()}
export function ensure(value='home',biome){if(!installed){installed=true;handoff=readHandoff();
    if(handoff){desired=handoff.id;void fetchBytes(handoff.id)}
    for(const t of ['pointerdown','pointerup','click','keydown','touchend'])document.addEventListener(t,onGesture,{capture:true,passive:true});
    window.addEventListener('pagehide',onPageHide);window.addEventListener('pageshow',onPageShow);window.addEventListener('storage',onStorage);
    void fetchBytes('music-veil');void fetchBytes('music-crossing');for(const id of CUES)void fetchBytes(id);
  }
  setScene(value,biome);
  // The previous document's actual playback records a prior user gesture.
  // On a new page this attempts transport resume. Autoplay restrictions can
  // leave it suspended until a fresh trusted gesture, especially on mobile.
  if(handoff&&!context)void resumeImpl();
  return facade;
}
export function playCue(id){
  const variation=VARIANTS[id];if(!Object.hasOwn(VARIANTS,id)||!variation||prefs.sfxMuted||prefs.sfxVolume===0||pageHidden)return false;
  if(!gestureSeen&&!handoff&&!started&&navigator.userActivation?.isActive!==true)return false;
  const now=performance.now(),last=cueTimes.get(id)??-Infinity;if(now-last<variation.min||cueVoices.size+pendingCues>=4)return false;
  cueTimes.set(id,now);pendingCues++;
  // Never deliver a late effect seconds after a delayed activation/decode.
  const maxAge=id==='victory'||id==='defeat'?850:450;
  const job=(async()=>{
    if(!await runningContext())return;
    const b=await decode(variation.asset);
    if(!b||performance.now()-now>maxAge||prefs.sfxMuted||prefs.sfxVolume===0||context?.state!=='running'||pageHidden||cueVoices.size>=4)return;
    const src=context.createBufferSource(),gain=context.createGain();src.buffer=b;src.playbackRate.value=variation.rate;gain.gain.value=variation.gain;src.connect(gain);gain.connect(cueGain);cueVoices.add(src);
    src.onended=()=>{cueVoices.delete(src);try{src.disconnect();gain.disconnect()}catch{}};
    src.start();cueHistory.push({id,asset:variation.asset,rate:variation.rate,at:context.currentTime,latencyMs:performance.now()-now});if(cueHistory.length>36)cueHistory.shift();
  })();
  // A browser may keep resume() pending until user activation. Free the
  // pending slot at the same freshness deadline rather than deadlock SFX.
  let timer;Promise.race([job,new Promise(r=>{timer=setTimeout(r,maxAge+15)})]).catch(()=>{failures++}).finally(()=>{clearTimeout(timer);pendingCues--});
  return true;
}
export const cue=playCue;
function meterRms(m){if(!m||context?.state!=='running')return 0;const a=new Float32Array(m.fftSize);m.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)}
export function getAudioStatus(){return {scene,desired,track:activeId,contextState:context?.state??'locked',contextTime:context?.currentTime??0,started,gestureSeen,handoffPending:handoff?.pending===true,ownerCount:context?1:0,preferences:{...prefs},musicTarget:prefs.muted?0:.45*prefs.volume,sfxTarget:prefs.sfxMuted?0:.52*prefs.sfxVolume,musicGain:musicGain?.gain.value??null,sfxGain:cueGain?.gain.value??null,musicRms:meterRms(musicMeter),sfxRms:meterRms(cueMeter),cueVoices:cueVoices.size,pendingCues,cueHistory:cueHistory.slice(),voices:[...voices.values()].map(v=>({id:v.id,serial:v.serial,offset:offset(v),gain:currentGain(v,context.currentTime),loopStart:v.begin,loopEnd:v.end})),transitions:transitions.slice(),failures}}
const facade=Object.freeze({ensure,start,resume,setScene,setVolume,setMuted,setSfxVolume,setSfxMuted,prepareNavigation,getAudioPrefs,subscribeAudio,playCue,cue,getAudioStatus});
export default facade;
