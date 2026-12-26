import {LEVELS,getLevel,BIOMES,CAMPAIGN_ORDER,displayLevel,nextLevel,previousLevel} from './levels.mjs';
export {CAMPAIGN_ORDER,displayLevel,nextLevel,previousLevel};
import {SKILLS,POWER_DEFS,validGradingReceipt,validSkills,validLoadout,defaultLoadout} from './powers.mjs';
import {Battle} from './model.mjs';
export const KEY='aetherveil.campaign.preview.v2',LEGACY_KEY='aetherveil.starlight.campaign.v1',DEMO_KEY='aetherveil.demo.preview.v1';
export const BIOME_ORDER=Object.freeze(BIOMES.map(b=>b.id));
export const SKIN_RULES=Object.freeze({original:{biome:null,minimum:0},aurora:{biome:'starlight',minimum:25},reef:{biome:'reef',minimum:10},verdant:{biome:'verdant',minimum:10},'verdant-mycelial':{biome:'verdant',minimum:25},insectoid:{biome:'insectoid',minimum:10},'insectoid-lens':{biome:'insectoid',minimum:25},microbial:{biome:'microbial',minimum:10},crystalline:{biome:'crystalline',minimum:10},plasma:{biome:'plasma',minimum:10},fauna:{biome:'fauna',minimum:10},fungus:{biome:'fungus',minimum:10},warped:{biome:'warped',minimum:10}});
const blank=()=>({schema:2,revision:0,records:{},skills:[],skin:'original',loadout:['blink'],active:null,migration:null,route:{version:2,warpGrandfathered:false}});
const json=JSON.stringify,clone=x=>JSON.parse(json(x)),int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max,object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const OLD_PAR=[35,45,50,55,60,65,70,75,82,90],OLD_RETAIN=[.45,.45,.43,.42,.42,.40,.39,.39,.38,.36];
export const biomeFor=n=>getLevel(Number(n))?.biome??null;
const inWarp=n=>int(Number(n),81,90),allRange=(p,a,z)=>Array.from({length:z-a+1},(_,i)=>a+i).every(n=>own(p.records,String(n)));
export function routeInfo(p){if(p.route!==undefined)return {...p.route};return{version:2,warpGrandfathered:!p.demo&&(allRange(p,1,80)||Object.keys(p.records).some(inWarp)||inWarp(p.active?.level))}}
const warpReady=p=>routeInfo(p).warpGrandfathered||allRange(p,1,80)&&allRange(p,91,100);
export function unlocked(p,n){n=Number(n);if(!int(n,1,100)||!getLevel(n))return false;if(p.demo||own(p.records,String(n)))return true;
 if(inWarp(n)&&routeInfo(p).warpGrandfathered){if(p.active?.level===n)return true;return n===81||own(p.records,String(n-1))}
 if(inWarp(n)&&!warpReady(p)||n>=91&&!allRange(p,1,80))return false;
 const prev=previousLevel(n);return prev===null||own(p.records,String(prev))}
export const firstUncleared=p=>CAMPAIGN_ORDER.find(id=>!own(p.records,String(id))&&unlocked(p,id))??null;
export function stats(p){let clears=Object.keys(p.records).length,stars=Object.values(p.records).reduce((n,r)=>n+r.stars,0),spent=p.skills.reduce((n,id)=>n+(SKILLS.find(s=>s.id===id)?.cost??0),0),biomes={};for(const b of BIOMES){const id=b.id,rs=Object.entries(p.records).filter(([n])=>biomeFor(n)===id).map(([,r])=>r),available=!!p.demo||unlocked(p,b.from)||rs.length>0||biomeFor(p.active?.level)===id;biomes[id]={clears:rs.length,stars:rs.reduce((n,r)=>n+r.stars,0),available,mastered:rs.length===10&&rs.reduce((n,r)=>n+r.stars,0)>=25}}return{clears,stars,spent,points:p.demo?0:clears-spent,mastered:biomes.starlight.mastered,biomes,finale:!!p.demo||warpReady(p)}}
export function skinEarned(p,id){const r=SKIN_RULES[id];if(!r)return false;if(p.demo)return true;if(!r.biome)return true;const b=stats(p).biomes[r.biome];return b.clears===10&&b.stars>=r.minimum;}
const powerIds=Object.keys(POWER_DEFS),oldIds=['gravity','blink-group','stasis','gravity-sling','stasis-safe'];
function reportValid(r,n,{legacy=false}={}){if(!object(r)||r.winner!=='blue'||!finite(r.time,0,1e6)||!finite(r.retention,0,1)||!int(r.orders,0,1e6)||!int(r.captures,0,1e6)||!object(r.casts)||!int(r.stars,1,3))return false;const required=legacy?['blink','gravity','stasis']:[];if(required.some(x=>!int(r.casts[x],0,1e6))||Object.entries(r.casts).some(([k,v])=>!powerIds.includes(k)||!int(v,0,1e6)))return false;const g=r.grading??(n<=10?{version:1,par:OLD_PAR[n-1],retention:OLD_RETAIN[n-1]}:null);return validGradingReceipt(r,g);}
function validateRecords(records,max,legacy=false,p=null){if(!object(records))throw Error('Clear history');const rawKeys=Object.keys(records),keys=rawKeys.map(Number).sort((a,b)=>a-b);if(keys.length>max||rawKeys.some(k=>String(Number(k))!==k)||keys.some(n=>!int(n,1,max)||!getLevel(n)||!reportValid(records[n],n,{legacy})))throw Error('Clear history');if(legacy){if(keys.some((n,i)=>n!==i+1))throw Error('Clear history');return keys.length}
 const ordinary=keys.filter(n=>n<=80),fungus=keys.filter(n=>n>=91),warp=keys.filter(inWarp),grand=routeInfo(p).warpGrandfathered;
 // New routes are prefixes of each section. Legacy Warp access/records remain
 // recoverable even if an older saved record collection has a gap; no new awards.
 if(!grand&&ordinary.some((n,i)=>n!==i+1)||fungus.some((n,i)=>n!==91+i)||fungus.length&&!allRange(p,1,80)||!grand&&warp.length&&(!allRange(p,1,80)||!allRange(p,91,100)||warp.some((n,i)=>n!==81+i)))throw Error('Clear history');return keys.length;
}
function validateSkills(skills,clears){if(!validSkills(skills)||skills.some(id=>SKILLS.find(s=>s.id===id).minClear>clears)||skills.reduce((n,id)=>n+SKILLS.find(s=>s.id===id).cost,0)>clears)throw Error('Invalid skills');}
function activeValid(a,p){if(!object(a)||typeof a.run!=='string'||a.run.length<1||a.run.length>100||!unlocked(p,a.level)||typeof a.paused!=='boolean'||!object(a.battle)||a.battle.level!==a.level||!validSkills(a.battle.skills)||!p.demo&&!a.battle.skills.every(x=>p.skills.includes(x))||!validLoadout(a.battle.loadout,a.battle.skills))throw Error('Invalid active campaign');Battle.restore(a.battle);}
export function validate(p){if(!object(p)||p.schema!==2||own(p,'demo')||!int(p.revision,0,1e9)||!own(p,'active')||!own(p,'migration'))throw Error('Invalid campaign');if(p.route!==undefined&&(!object(p.route)||p.route.version!==2||typeof p.route.warpGrandfathered!=='boolean'))throw Error('Invalid campaign route');const n=validateRecords(p.records,100,false,p);validateSkills(p.skills,n);if(!validLoadout(p.loadout,p.skills)||!skinEarned(p,p.skin))throw Error('Invalid earned loadout or appearance');if(p.migration!==null&&(!object(p.migration)||p.migration.source!==LEGACY_KEY||!int(p.migration.revision,0,1e9)||typeof p.migration.activeRetained!=='boolean'))throw Error('Invalid migration');if(p.active!==null)activeValid(p.active,p);return p;}
export function migrateLegacy(old){if(!object(old)||old.schema!==1||!int(old.revision,0,1e9)||!Array.isArray(old.skills)||old.skills.some(x=>!oldIds.includes(x))||!['original','aurora'].includes(old.skin)||!own(old,'active'))throw Error('Invalid original Starlight progress');const n=validateRecords(old.records,10,true);validateSkills(old.skills,n);const out={...blank(),records:clone(old.records),skills:[...old.skills],skin:old.skin,loadout:defaultLoadout(old.skills),migration:{source:LEGACY_KEY,revision:old.revision,activeRetained:old.active!==null}};if(old.active!==null&&(!object(old.active)||!int(old.active.level,1,10)||!object(old.active.battle)||old.active.battle.level!==old.active.level))throw Error('Invalid original active battle');return validate(out);}
function snapshotStore(storage,deferImport=false){
 let raw=null,state=blank(),problem='',notice='',pendingImport=false;
 try{
  raw=storage.getItem(KEY);
  if(raw!==null)state=validate(JSON.parse(raw));
  else{
   const legacy=storage.getItem(LEGACY_KEY);
   if(legacy!==null){
    const imported=migrateLegacy(JSON.parse(legacy));
    if(deferImport)pendingImport=true;
    else{
     if(storage.getItem(KEY)!==null||storage.getItem(LEGACY_KEY)!==legacy)throw Error('Campaign changed in another tab');
     const bytes=json(imported);
     storage.setItem(KEY,bytes);
     if(storage.getItem(KEY)!==bytes||storage.getItem(LEGACY_KEY)!==legacy)throw Error('Migration could not be verified');
     raw=bytes;
     notice='Starlight progress imported. Your original save is unchanged.'+(imported.migration.activeRetained?' Its saved battle stays on the original Starlight route.':'');
    }
    state=imported;
   }
  }
 }catch{problem='Saved campaign could not be read or imported. Your original Starlight save was not modified.'}
 const get=()=>clone(state);function commit(change){if(problem)return {ok:false,reason:problem};try{if(storage.getItem(KEY)!==raw)return{ok:false,reason:'Campaign changed in another tab. Reload before saving.'};let next=clone(state);if(next.route===undefined)next.route=routeInfo(state);const value=change(next);next.revision=state.revision+1;validate(next);const bytes=json(next);storage.setItem(KEY,bytes);if(storage.getItem(KEY)!==bytes)return{ok:false,reason:'Save could not be verified. Reload before continuing.'};raw=bytes;state=next;return{ok:true,value,state:get()}}catch(e){return{ok:false,reason:'Campaign could not be saved or verified. Check browser storage and retry.'}}}
 function begin(level){level=Number(level);if(!unlocked(state,level))return{ok:false,reason:'Operation locked.'};return commit(p=>{const run=globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+Math.random().toString(36).slice(2),b=new Battle(level,p.skills,p.loadout);p.active={run,level,paused:true,battle:b.snapshot()};return run;});}
 function snapshotMatches(run,b){const a=state.active;return a?.run===run&&b.level===a.level&&json(b.skills)===json(a.battle.skills)&&json(b.loadout)===json(a.battle.loadout);}
 function save(run,battle,paused=true){const s=battle.snapshot();if(!snapshotMatches(run,s))return{ok:false,reason:'This battle is no longer the active operation.'};return commit(p=>{p.active={run,level:battle.level,paused:!!paused,battle:s}});}
 function finish(run,battle){const s=battle.snapshot();if(!snapshotMatches(run,s)||!['blue','orange','violet','defeat','draw'].includes(battle.result))return{ok:false,reason:'No matching terminal operation.'};return commit(p=>{const oldSkins=Object.keys(SKIN_RULES).filter(id=>skinEarned(p,id)),report=battle.report(),previous=p.records[battle.level],first=report.winner==='blue'&&!previous;if(report.winner==='blue'){if(!reportValid(report,battle.level))throw Error('Invalid battle receipt');if(!previous||report.stars>previous.stars||report.stars===previous.stars&&report.time<previous.time)p.records[battle.level]=report;}p.active=null;return {report,first,best:p.records[battle.level]?.stars??0,rewards:stats(p),newSkins:Object.keys(SKIN_RULES).filter(id=>!oldSkins.includes(id)&&skinEarned(p,id))};});}
 function buy(id){const s=SKILLS.find(x=>x.id===id),t=stats(state);if(!s||state.skills.includes(id)||s.minClear>t.clears||s.cost>t.points||s.requires&&!state.skills.includes(s.requires))return{ok:false,reason:'Skill not available.'};return commit(p=>{p.skills.push(id);if(s.kind==='active'&&p.loadout.length<3)p.loadout.push(id);});}
 function equip(id){if(!skinEarned(state,id))return{ok:false,reason:'Appearance not earned.'};return commit(p=>{p.skin=id;});}
 function setLoadout(ids){if(soloChrono(ids))return {ok:false,reason:chronoMessage};if(!validLoadout(ids,state.skills))return{ok:false,reason:'Equip one to three owned powers.'};return commit(p=>{p.loadout=[...ids]});}
 return {get,issue:()=>problem,notice:()=>notice,begin,save,finish,buy,equip,setLoadout,raw:()=>raw,pendingImport};}
// Explicitly supplied in-memory adapters stay synchronous for the model.
// Native browser storage always enters through the cross-tab writer.
export function createStore(storage){
 return typeof Storage!=='undefined' && storage instanceof Storage
  ? browserCampaign(storage) : snapshotStore(storage);
}
const conflictMessage='This saved battle changed in another tab. Return to the map and reload to review it.';
const failed=(reason,conflict=false)=>({ok:false,reason,conflict});
// Local storage is cached per renderer. Even after a Web Lock handoff a
// second tab can briefly see the pre-write value. Store only a revision in
// IndexedDB, never a second copy of the campaign. A readwrite transaction
// also supplies mutual exclusion in browsers without Web Locks.
const unavailable='Campaign saving needs browser storage with IndexedDB enabled. Your saved data is unchanged. Practice and playtest are available.';
const delayed=Symbol('waiting for storage');
export function saveLockAvailable(){
 try{return typeof globalThis.indexedDB?.open==='function'}catch{return false}
}
function openFence(key){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('aetherveil.writer.v1.'+key,1);
  let expired=false;
  const timer=setTimeout(()=>{expired=true;reject()},5000);
  request.onupgradeneeded=()=>request.result.createObjectStore('writer');
  request.onerror=()=>{clearTimeout(timer);reject()};
  request.onsuccess=()=>{
   clearTimeout(timer);
   const db=request.result;
   if(expired){db.close();return}
   db.onversionchange=()=>db.close();
   resolve(db);
  };
 });
}
function fencedWrite(db,key,work,revisionOf){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('writer','readwrite'),table=tx.objectStore('writer');
  const read=table.get('revision');
  let answer;
  tx.onabort=()=>reject();
  tx.oncomplete=()=>resolve(answer);
  read.onsuccess=()=>{
   try{
    const raw=localStorage.getItem(key);
    const prior=raw===null?-1:revisionOf(JSON.parse(raw));
    if(!Number.isSafeInteger(prior)||(raw!==null&&prior<0))throw Error();
    if(read.result!==undefined && prior<read.result){answer=delayed;return}
    // No await here. Keep the transaction active until local verification
    // and the revision write have both been requested.
    answer=work();
    const saved=localStorage.getItem(key);
    if(saved!==raw){
     const revision=revisionOf(JSON.parse(saved));
     if(!Number.isSafeInteger(revision)||revision<=prior)throw Error();
     table.put(revision,'revision');
    }
   }catch{tx.abort()}
  };
 });
}
// Use the exact storage key and a synchronous callback that reads the latest
// state, validates its preconditions, commits one intent and verifies it.
// Every changed record must advance its nonnegative integer revision.
export async function withSaveLock(key,work,revisionOf=state=>state.revision){
 if(!saveLockAvailable())return failed(unavailable);
 if(typeof key!=='string'||!key||typeof work!=='function'||work.constructor?.name==='AsyncFunction')
  return failed('A storage key and synchronous save operation are required.');
 const write=async()=>{
  let db;
  try{
   db=await openFence(key);
   for(let i=0;i<5;i++){
    const result=await fencedWrite(db,key,work,revisionOf);
    if(result!==delayed)return result;
    await new Promise(resolve=>setTimeout(resolve,20*(i+1)));
   }
   return failed('The latest save is not visible in this tab. Reload before continuing.',true);
  }catch{return failed('Could not verify this save. Check browser storage and retry.')}
  finally{db?.close()}
 };
 let timer;
 try{
  if(typeof globalThis.navigator?.locks?.request!=='function')return await write();
  const cancel=new AbortController();
  timer=setTimeout(()=>cancel.abort(),5000);
  return await navigator.locks.request(key,{mode:'exclusive',signal:cancel.signal},write);
 }catch{return failed('Could not get exclusive access to this save. Please retry.')}
 finally{clearTimeout(timer)}
}

function browserCampaign(storage){
 let view=snapshotStore(storage,true),issue=saveLockAvailable()?'':unavailable;
 const exclusive=work=>issue||view.issue()
  ? Promise.resolve(failed(view.issue()||issue)) : withSaveLock(KEY,work);

 // Legacy projection above was read-only. Import only under the same lock as
 // every normal mutation, after checking whether another tab already imported.
 let expected=json(view.get().active),imported;
 const ready=view.pendingImport ? exclusive(()=>{
  const current=snapshotStore(storage);
  if(current.issue())return failed(current.issue());
  if(current.raw()===null)return failed('The original save changed during import. Reload before continuing.');
  imported=current;
  return {ok:true};
 }).then(r=>{
  if(r.ok){view=imported;expected=json(view.get().active)}
  else issue=r.reason;
  return r;
 }) : null;

 // Capture mutable inputs immediately. Save and finish requests from one
 // battle are ordered by this handle. Only our own accepted checkpoints may
 // advance expected, never a fresh read of a different tab's battle.
 let tail=ready??Promise.resolve();
 function submit(action,...args){
  if(action==='save'||action==='finish'){
   try{args[1]=args[1].snapshot()}catch{return Promise.resolve(failed('Invalid battle checkpoint.'))}
  }
  if(action==='setLoadout'&&Array.isArray(args[0]))args[0]=[...args[0]];
  const starting=action==='begin'?json(view.get().active):null;
  const checkpoint=action==='save'||action==='finish';
  let accepted;
  const task=()=>exclusive(()=>{
   const latest=snapshotStore(storage,true);
   if(latest.issue())return failed(latest.issue());
   if(latest.pendingImport || (view.raw()!==null&&latest.raw()===null))
    return failed('Campaign storage changed. Reload before continuing.',true);
   const fresh=latest.get(),prior=view.get();
   if(view.raw()!==latest.raw() && fresh.revision<=prior.revision)
    return failed('Campaign revision changed. Reload before continuing.',true);
   if((checkpoint&&json(fresh.active)!==expected) ||
      (action==='begin'&&json(fresh.active)!==starting))
    return failed(conflictMessage,true);
   const field=action==='equip'?'skin':action==='setLoadout'?'loadout':null;
   if(field && json(fresh[field])!==json(prior[field]) && json(fresh[field])!==json(args[0]))
    return failed('Equipment changed in another tab. Review it and try again.',true);
   if(checkpoint){
    if(!fresh.active||fresh.active.run!==args[0]||args[1].tick<fresh.active.battle.tick)
     return failed(conflictMessage,true);
    if(action==='save'&&fresh.active.paused===!!args[2]&&json(fresh.active.battle)===json(args[1])){
     accepted=latest;
     return {ok:true,state:fresh};
    }
    try{args[1]=Battle.restore(args[1])}catch{return failed('Invalid battle checkpoint.')}
   }
   // Reapply only the requested operation to the latest validated state.
   // For purchases the original ownership, prerequisite and point checks run
   // here, inside the lock. Finish likewise uses the latest best record.
   accepted=latest;
   return latest[action](...args);
  }).then(result=>{
   if(result.ok){
    view=accepted;
    if(checkpoint||action==='begin')expected=json(result.state.active);
   }
   return result;
  });
  const pending=tail.then(task);
  tail=pending.then(()=>undefined,()=>undefined);
  return pending;
 }
 return {get:()=>view.get(),raw:()=>view.raw(),notice:()=>view.notice(),
  issue:()=>view.issue()||issue,ready,
  begin:level=>submit('begin',level),save:(run,b,paused=true)=>submit('save',run,b,paused),
  finish:(run,b)=>submit('finish',run,b),buy:id=>submit('buy',id),
  equip:id=>submit('equip',id),setLoadout:ids=>submit('setLoadout',ids)};
}

const allActives=SKILLS.filter(s=>s.kind==='active').map(s=>s.id),allUpgrades=SKILLS.filter(s=>s.kind==='upgrade').map(s=>s.id);
const demoBlank=()=>({...blank(),demo:true,skills:[...allActives,...allUpgrades],loadout:['blink','gravity','stasis']});
function validateDemo(p){if(!object(p)||p.schema!==2||p.demo!==true||!int(p.revision,0,1e9)||!object(p.records)||Object.keys(p.records).length||p.migration!==null||!validSkills(p.skills)||!allActives.every(id=>p.skills.includes(id))||!validLoadout(p.loadout,p.skills)||!skinEarned(p,p.skin)||!own(p,'active'))throw Error('Invalid playtest');if(p.route!==undefined&&(!object(p.route)||p.route.version!==2||p.route.warpGrandfathered!==false))throw Error('Invalid playtest route');if(p.active!==null)activeValid(p.active,p);return p;}
// Apply the companion rule to edits only. Existing solo saves and runs remain loadable.
function soloChrono(ids){return Array.isArray(ids)&&ids.length===1&&ids[0]==='chronosurge'}
const chronoMessage='Chrono Surge needs another equipped power. Equip a companion first.';
export function createDemoStore(storage){let raw=null,state=demoBlank(),problem='';try{raw=storage.getItem(DEMO_KEY);if(raw!==null)state=validateDemo(JSON.parse(raw));}catch(e){problem='Playtest session could not be opened. Normal campaign data is untouched.';}
 const get=()=>clone(state);function commit(change){if(problem)return{ok:false,reason:problem};try{if(storage.getItem(DEMO_KEY)!==raw)return{ok:false,reason:'Playtest changed. Reload this tab before continuing.'};let next=clone(state);if(next.route===undefined)next.route={version:2,warpGrandfathered:false};let value=change(next);next.revision++;validateDemo(next);let bytes=json(next);storage.setItem(DEMO_KEY,bytes);if(storage.getItem(DEMO_KEY)!==bytes)return{ok:false,reason:'Playtest session could not be verified.'};raw=bytes;state=next;return{ok:true,value,state:get()};}catch{return{ok:false,reason:'Playtest session could not be saved. Normal campaign data is untouched.'}}}
 function begin(level){level=Number(level);if(!unlocked(state,level))return{ok:false,reason:'Operation unavailable.'};return commit(p=>{let run=globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+Math.random().toString(36).slice(2),b=new Battle(level,p.skills,p.loadout);p.active={run,level,paused:true,battle:b.snapshot()};return run;});}
 function match(run,b){let a=state.active;return a?.run===run&&b.level===a.level&&json(b.skills)===json(a.battle.skills)&&json(b.loadout)===json(a.battle.loadout);}
 function save(run,battle,paused=true){let s=battle.snapshot();if(!match(run,s))return{ok:false,reason:'This operation is no longer active.'};return commit(p=>{p.active={run,level:battle.level,paused:!!paused,battle:s}})}
 function finish(run,battle){let s=battle.snapshot();if(!match(run,s)||!['blue','orange','violet','defeat','draw'].includes(battle.result))return{ok:false,reason:'No matching terminal operation.'};return commit(p=>{let report=battle.report();p.active=null;return{report,first:false,best:0,rewards:stats(p),demo:true,newSkins:[]}})}
 function setUpgrade(id,on){if(!allUpgrades.includes(id))return{ok:false,reason:'Only optional upgrades can be toggled.'};return commit(p=>{let s=new Set(p.skills);if(on)s.add(id);else s.delete(id);p.skills=SKILLS.map(x=>x.id).filter(id=>s.has(id));});}
 return{get,issue:()=>problem,notice:()=>'',begin,save,finish,buy:id=>setUpgrade(id,!state.skills.includes(id)),setUpgrade,equip:id=>skinEarned(state,id)?commit(p=>{p.skin=id}):{ok:false,reason:'Unknown appearance'},setLoadout:ids=>soloChrono(ids)?{ok:false,reason:chronoMessage}:validLoadout(ids,state.skills)?commit(p=>{p.loadout=[...ids]}):{ok:false,reason:'Equip one to three owned powers.'},raw:()=>raw};}
export function openCampaign(demo=new URLSearchParams(globalThis.location?.search??'').get('demo')==='1'){try{return demo?createDemoStore(sessionStorage):browserCampaign(localStorage)}catch{return (demo?createDemoStore:createStore)({getItem(){throw Error('Storage unavailable')}})}}
