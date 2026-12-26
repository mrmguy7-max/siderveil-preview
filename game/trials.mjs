import {Battle,STEP} from './model.mjs';
import {saveLockAvailable,withSaveLock} from './progress.mjs';
const definitions=[
 ['starlight',10,'Crown Builder','Capture the neutral level-5 crown, upgrade it to level 3, then win.',2],
 ['reef',20,'Ride the Tide','Capture the center world with a fleet riding the current nearest your starting worlds for at least 1s, then win.',1],
 ['verdant',30,'Patient Ambush','Stage a fleet in open space, then capture a rival world with that fleet without touching thorns. Win the battle.',1],
 ['insectoid',40,'Sovereign Swarm','Capture the level-5 hive crown with a fleet traveling alongside an ally in the hive for at least 1.5s, then win.',1],
 ['microbial',50,'Living Reserve','Park a fleet in a culture until it grows by 3 units, then capture a world with that fleet and win.',1],
 ['crystalline',60,'Shatter the Crown','Capture the level-5 prism crown with two separate attacking fleets arriving within 3s, then win.',1],
 ['plasma',70,'Eye of the Storm','Capture the central neutral world while its storm is calm, upgrade it to level 2, then win.',2],
 ['fauna',80,'Follow the Leviathan','Capture the level-5 leviathan world with a fleet carried by a migration for at least 1s, then win.',1],
 ['fungus',100,'Living Network','Trigger a friendly spore bloom from each of the two colonies, then win.',2],
 ['warped',90,'Beyond the Rift','Use both rift pairs with your fleets and capture a world with a fleet that traveled through a rift. Then win.',3]
];
export const TRIALS=Object.freeze(definitions.map(([id,level,title,objective,goal])=>Object.freeze({id,biome:id,level,title,objective,goal})));
export const getTrial=id=>TRIALS.find(t=>t.id===id);
export const trialUnlocked=(p,id)=>!!getTrial(id)&&!!(p?.demo||p?.records?.[getTrial(id).level]?.winner==='blue');
const clone=x=>JSON.parse(JSON.stringify(x)), obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k), integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const initial=id=>({version:1,id,progress:0,fleets:{},flags:{},arrivals:{}});
function validate(b,v){
 const t=getTrial(v?.id);if(!obj(v)||v.version!==1||!t||t.level!==b.level||!integer(v.progress,0,t.goal)||!obj(v.fleets)||!obj(v.flags)||!obj(v.arrivals))throw Error('Invalid trial snapshot');
 if(Object.entries(v.fleets).some(([k,f])=>!integer(+k,1,b.seq)||String(+k)!==k||!obj(f)||Object.entries(f).some(([k,v])=>!['stage','thorn','current','hive','mucus','migration','rift'].includes(k)||!Number.isFinite(v)||v<0||v>1e7)))throw Error('Invalid trial fleet');
 if(Object.entries(v.flags).some(([k,v])=>!['capture','near','crown','westa:westb','easta:eastb'].includes(k)||v!==true))throw Error('Invalid trial flags');
 if(Object.entries(v.arrivals).some(([k,v])=>!b.site(k)||!obj(v)||!integer(v.fleet,1,b.seq)||!integer(v.tick,0,b.tick)))throw Error('Invalid trial arrivals');
 return clone(v)
}
export class TrialBattle extends Battle{
 constructor(id,skills=[],loadout=['blink']){const trial=getTrial(id);if(!trial)throw Error('Unknown trial');super(trial.level,skills,loadout);this.trial=initial(id)}
 observeTrial(kind,owner,e){
  if(owner!=='blue'||!this.trial)return;
  const q=this.trial,id=q.id,t=getTrial(id);if(q.progress>=t.goal)return;
  const counter=(key,amount=1)=>{const f=q.fleets[e.fleet]??(q.fleets[e.fleet]={});f[key]=(f[key]??0)+amount};
  if(kind==='stage'&&id==='verdant')counter('stage');
  if(kind==='thorn'&&id==='verdant')counter('thorn');
  if(kind==='current'&&id==='reef'&&e.favorable&&e.zone==='west')counter('current');
  if(kind==='hive'&&id==='insectoid')counter('hive');
  if(kind==='mucus'&&id==='microbial')counter('mucus',e.amount);
  if(kind==='migration'&&id==='fauna')counter('migration');
  if(kind==='rift'&&id==='warped'){counter('rift');q.flags[e.pair]=true;q.progress=Object.keys(q.flags).length;}
  if(kind==='spore'&&id==='fungus'&&e.amount>0){q.flags[e.zone]=true;q.progress=Object.keys(q.flags).length}
  if(kind==='prism'&&id==='crystalline'&&e.site==='g'&&e.amount>0){
    const previous=q.arrivals[e.site];if(previous&&previous.fleet!==e.fleet&&this.tick-previous.tick<=3/STEP)counter('stage');q.arrivals[e.site]={fleet:e.fleet,tick:this.tick}
  }
  if(kind==='capture'){
    const f=q.fleets[e.fleet]??{};
    if(id==='starlight'&&e.site==='n'||id==='plasma'&&e.site==='s'&&e.calm){q.flags.capture=true;q.progress=Math.max(q.progress,1)}
    if(id==='reef'&&e.site==='s'&&(f.current??0)>=20||id==='verdant'&&f.stage&&!f.thorn&&e.oldOwner!=='neutral'||id==='insectoid'&&e.site==='g'&&(f.hive??0)>=30||id==='microbial'&&(f.mucus??0)>=3-1e-7||id==='crystalline'&&e.site==='g'&&f.stage||id==='fauna'&&e.site==='g'&&(f.migration??0)>=20&&e.oldOwner!=='neutral')q.progress=1;
    if(id==='warped'&&f.rift){q.flags.capture=true;q.progress=Object.keys(q.flags).length}
  }
  if(kind==='upgrade'&&q.flags.capture&&(id==='starlight'&&e.site==='n'&&e.level>=3||id==='plasma'&&e.site==='s'&&e.level>=2))q.progress=2;
 }
 advance(){super.advance();if(this.trial){const ids=new Set(this.fleets.map(f=>String(f.id)));for(const id of Object.keys(this.trial.fleets))if(!ids.has(id))delete this.trial.fleets[id]}}
 trialStatus(){const t=getTrial(this.trial.id);return {id:t.id,title:t.title,objective:t.objective,progress:this.trial.progress,goal:t.goal,complete:this.trial.progress===t.goal}}
 report(){const status=this.trialStatus();return {...super.report(),mastery:{...status,earned:this.result==='blue'&&status.complete}}}
 snapshot(){return {...super.snapshot(),trial:clone(this.trial)}}
 static restore(s){const b=Battle.restore(s);b.trial=validate(b,s.trial);Object.setPrototypeOf(b,TrialBattle.prototype);return b}
}
export const TRIAL_KEY='aetherveil.mastery.v1',DEMO_TRIAL_KEY='aetherveil.mastery.demo.v1';
export function createTrialStore(storage,campaign,demo=!!campaign?.demo){
 const key=demo?DEMO_TRIAL_KEY:TRIAL_KEY, blank=()=>({version:1,revision:0,records:{},active:null,demo});
 let state=blank(),raw=null,problem='';
 const verify=p=>{
  if(!obj(p)||p.version!==1||p.demo!==demo||!integer(p.revision,0,1e9)||!obj(p.records)||!own(p,'active'))throw Error('Invalid mastery store');
  for(const [id,r] of Object.entries(p.records))if(!getTrial(id)||!obj(r)||!Number.isFinite(r.time)||r.time<0||r.time>1e6)throw Error('Invalid mastery record');
  if(p.active!==null){const a=p.active;if(!obj(a)||typeof a.run!=='string'||!a.run||a.run.length>100||typeof a.paused!=='boolean'||!getTrial(a.trialId)||a.level!==getTrial(a.trialId).level||a.battle?.trial?.id!==a.trialId)throw Error('Invalid active trial');TrialBattle.restore(a.battle)}
  return p
 };
 try{raw=storage.getItem(key);if(raw!==null)state=verify(JSON.parse(raw))}catch{problem='Mastery save could not be read. Campaign progress is untouched.'}
 const get=()=>clone(state);
 function commit(change){if(problem)return {ok:false,reason:problem};try{if(storage.getItem(key)!==raw)return{ok:false,conflict:true,reason:'Mastery changed in another tab. Reload first.'};const next=get(),value=change(next);next.revision++;verify(next);const bytes=JSON.stringify(next);storage.setItem(key,bytes);if(storage.getItem(key)!==bytes)throw Error('Unverified write');raw=bytes;state=next;return{ok:true,value,state:get()}}catch{return{ok:false,reason:'Mastery save could not be verified. Campaign progress is untouched.'}}}
 function begin(id){if(!trialUnlocked({...campaign,demo},id))return{ok:false,reason:'Clear this biome to unlock mastery.'};return commit(p=>{const run=globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+Math.random().toString(36).slice(2),b=new TrialBattle(id,campaign.skills??[],campaign.loadout??['blink']);p.active={run,trialId:id,level:b.level,paused:true,battle:b.snapshot()};return run})}
 function match(run,b){const a=state.active;return a?.run===run&&b instanceof TrialBattle&&a.trialId===b.trial.id&&a.level===b.level&&JSON.stringify(a.battle.skills)===JSON.stringify(b.skills)&&JSON.stringify(a.battle.loadout)===JSON.stringify(b.loadout)}
 function save(run,b,paused=true){if(!match(run,b))return{ok:false,conflict:true,reason:'Trial no longer active.'};return commit(p=>{p.active={...p.active,paused:!!paused,battle:b.snapshot()}})}
 function finish(run,b){if(!match(run,b)||!b.result)return{ok:false,reason:'No matching completed trial.'};return commit(p=>{const report=b.report(),id=b.trial.id,first=report.mastery.earned&&!p.records[id];if(report.mastery.earned&&(!p.records[id]||report.time<p.records[id].time))p.records[id]={time:report.time};p.active=null;return{report,first,best:p.records[id]?.time??null,newSkins:[],demo,mastery:true}})}
 function clear(run){if(run!==undefined&&state.active?.run!==run)return{ok:false,conflict:true,reason:'Trial no longer active.'};return commit(p=>{p.active=null})}
 return {get,issue:()=>problem,begin,save,finish,clear}
}
export function openTrialStore(campaign,demo=!!campaign?.demo){
 let store;try{store=createTrialStore(demo?sessionStorage:localStorage,campaign,demo)}catch{store=createTrialStore({getItem(){throw Error('Storage unavailable')}},campaign,demo)}
 if(demo)return store;
 // Normal mastery is independent of campaign progression and must use its own lock.
 // The underlying per-handle raw comparison runs inside the lock, never before it.
 const issue=()=>store.issue()||(!saveLockAvailable()?'Mastery saving needs browser storage with IndexedDB access.':'');
 let tail=Promise.resolve();
 const lock=(name,snapshot=false)=>(...args)=>{
  if(issue())return Promise.resolve({ok:false,reason:issue()});
  if(snapshot){try{args[1]=TrialBattle.restore(args[1].snapshot())}catch{return Promise.resolve({ok:false,reason:'Mastery checkpoint could not be verified. Campaign progress is untouched.'})}}
  const result=tail.then(()=>withSaveLock(TRIAL_KEY,()=>store[name](...args)));
  tail=result.catch(()=>{});return result;
 };
 return {...store,issue,begin:lock('begin'),save:lock('save',true),finish:lock('finish',true),clear:lock('clear')};
}

