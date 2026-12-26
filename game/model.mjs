import {getLevel,getLegacyLevel} from './levels.mjs';
import {POWER_DEFS,SKILLS,allPowerIds,validSkills,normalizeLoadout,grade,combatRetention} from './powers.mjs';
export const STEP=.05;
export const FACTIONS=Object.freeze(['blue','orange','violet']);
const OWNERS=[...FACTIONS,'neutral'],POWERS=allPowerIds,OUTCOMES=[null,...FACTIONS,'defeat','draw'],LEGACY_ZONES=['current','thorn','hive','mucus','prism','storm','migration','rift'],ZONES=[...LEGACY_ZONES,'mycelium'];
const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(n,a,z)=>Math.max(a,Math.min(n,z)),integer=(n,min=0,max=1e7)=>Number.isInteger(n)&&n>=min&&n<=max,zeros=()=>Object.fromEntries(POWERS.map(p=>[p,0])),deep=x=>JSON.parse(JSON.stringify(x)),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),vec=(a,b)=>{let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);return {x:d?dx/d:0,y:d?dy/d:0,d}};
export const cost=tier=>[0,10,16,22,28][tier]??null;
export const production=s=>s.rate*(1+.4*(s.development-1));
const aiDefaults=[7,6,.55];
const validAI=ai=>Array.isArray(ai)&&ai.length===3&&finite(ai[0],0,120)&&finite(ai[1],.5,120)&&finite(ai[2],0,2);
function normalizeSite(s){const x={id:s.id,owner:s.owner,units:s.units,x:s.x,y:s.y,rate:s.rate??1,cap:s.cap??1,development:s.development??1};
 if(typeof x.id!=='string'||!x.id||!OWNERS.includes(x.owner)||!finite(x.units,0,10000)||!finite(x.x,0,1)||!finite(x.y,0,1)||!finite(x.rate,.05,10)||!integer(x.cap,1,5)||!integer(x.development,1,x.cap))throw Error('Invalid authored site');return x}
function normalizeZone(z,i){let q={id:String(z.id??'zone-'+i),kind:z.kind,x:z.x,y:z.y,r:z.r,dx:z.dx??0,dy:z.dy??0,phase:z.phase??0,period:z.period??14,pair:z.pair??null};
 if(!q.id||!ZONES.includes(q.kind)||!finite(q.x,0,1)||!finite(q.y,0,1)||!finite(q.r,.06,.36)||!finite(q.dx,-1,1)||!finite(q.dy,-1,1)||!finite(q.phase,-20,20)||!finite(q.period,3,120)||!(q.pair===null||typeof q.pair==='string'))throw Error('Invalid authored zone');if(q.kind==='mycelium'){q.pulses=z.pulses??3;if(!integer(q.pulses,1,5))throw Error('Invalid colony reserve')}return q}
function normalizeRival(l,id){const authored=l.rivals?.[id]??{},ai=authored.ai??l.ai??aiDefaults,skills=authored.skills??[],powers=authored.powers??[];
 if(!validAI(ai)||!validSkills(skills)||!Array.isArray(powers)||powers.length>3||new Set(powers).size!==powers.length||powers.some(p=>!own(POWER_DEFS,p)))throw Error('Invalid authored rival');
 return{ai:[...ai],skills:[...skills],powers:[...powers]}}
export class Battle {
 constructor(level=1,skills=[],loadout=null,layout='current'){
  const l=layout==='legacy'?getLegacyLevel(level):layout==='current'?getLevel(level):null;if(!l||!validSkills(skills)||!Array.isArray(l.sites)||l.sites.length<2||l.sites.length>64)throw Error('Unknown operation or invalid skills/sites');
  this.level=l.id;this.authored=l;this.skills=Object.freeze([...skills].sort());this.loadout=Object.freeze(normalizeLoadout(loadout,this.skills));
  this.sites=l.sites.map(normalizeSite);if(new Set(this.sites.map(s=>s.id)).size!==this.sites.length||!this.sites.some(s=>s.owner==='blue'))throw Error('Invalid authored factions');
  this.factions=FACTIONS.filter(id=>this.sites.some(s=>s.owner===id));if(this.factions.length<2)throw Error('No rival');
  this.zones=(l.zones??[]).map(normalizeZone);if(this.zones.length>24||new Set(this.zones.map(z=>z.id)).size!==this.zones.length)throw Error('Duplicate/too many zones');
  for(const z of this.zones)if(z.kind==='rift'&&!this.zones.some(q=>q.kind==='rift'&&q.id===z.pair&&q.pair===z.id&&q.id!==z.id))throw Error('Rift requires mutual pair');
  this.rivals=Object.fromEntries(this.factions.filter(x=>x!=='blue').map(id=>[id,normalizeRival(l,id)]));
  this.levelPin=JSON.stringify({id:this.level,biome:l.biome??'starlight',par:l.par,retention:l.retention,sites:this.sites,zones:this.zones,rivals:this.rivals});
  this.fleets=[];this.fields=[];this.tick=0;this.acc=0;this.seq=0;this.fieldSeq=0;this.orders=0;this.captures=0;
  this.ownerCooldowns=Object.fromEntries(this.factions.map(id=>[id,zeros()]));this.cooldowns=this.ownerCooldowns.blue;this.ownerCasts=Object.fromEntries(this.factions.map(id=>[id,zeros()]));this.casts=this.ownerCasts.blue;
  this.nextAI=Object.fromEntries(Object.entries(this.rivals).map(([id,r])=>[id,Math.round(r.ai[0]/STEP)]));
  this.generated=0;this.blueLost=0;this.displaced=0;this.frozen=0;this.upgrades=Object.fromEntries(this.factions.map(id=>[id,0]));this.upgradeSpent=Object.fromEntries(this.factions.map(id=>[id,0]));this.zoneEvents=Object.fromEntries(LEGACY_ZONES.map(id=>[id,0]));const colonies=this.zones.filter(z=>z.kind==='mycelium');if(colonies.length){this.zoneEvents.mycelium=0;this.zoneState=Object.fromEntries(colonies.map(z=>[z.id,{remaining:z.pulses,readyTick:0}]))}
  this.events=[];this.result=null;this.startBlue=this.total('blue');
 }
 get time(){return this.tick*STEP} get cooldown(){return this.cooldowns.blink*STEP} get blinks(){return this.casts.blink}
 site(id){return this.sites.find(s=>s.id===id)} destination(f){return f.target.site?this.site(f.target.site):f.target}
 valid(d){return !!(d&&(d.site?typeof d.site==='string'&&!!this.site(d.site):finite(d.x,0,1)&&finite(d.y,0,1)))}
 alive(owner){return this.sites.some(s=>s.owner===owner)||this.fleets.some(f=>f.owner===owner&&f.units>0)}
 total(owner){return this.sites.filter(s=>s.owner===owner).reduce((n,s)=>n+s.units,0)+this.fleets.filter(f=>f.owner===owner).reduce((n,f)=>n+Math.max(0,f.units),0)}
 availablePowers(owner='blue'){return [...(owner==='blue'?this.loadout:this.rivals[owner]?.powers??[])]}
 hasPower(p,owner='blue'){return this.availablePowers(owner).includes(p)}
 hasUpgrade(p,owner='blue'){return (owner==='blue'?this.skills:this.rivals[owner]?.skills??[]).includes(p)}
 upgrade(id,owner='blue'){const s=this.site(id),debit=s&&cost(s.development);if(this.result||!this.factions.includes(owner)||!s||s.owner!==owner||s.development>=s.cap||!debit||s.units<debit)return false;s.units-=debit;s.development++;this.upgrades[owner]++;this.upgradeSpent[owner]+=debit;this.events.push({type:'upgrade',owner,pos:{x:s.x,y:s.y},site:id,amount:debit,level:s.development});this.observeTrial?.('upgrade',owner,{site:id,level:s.development});return true}
 spawn(owner,units,x,y,target,moving=true){const f={id:++this.seq,owner,units,x,y,target:{...target},moving,initialUnits:units,phaseUntil:0,riftContact:null,riftUsed:false,riftCast:0};this.fleets.push(f);return f}
 send(ids,d,pct=75,owner='blue'){if(this.result||!this.valid(d)||!Array.isArray(ids)||![25,50,75,100].includes(pct)||!this.factions.includes(owner))return false;let n=0;for(const id of new Set(ids)){const s=this.site(id);if(!s||s.owner!==owner||d.site===id)continue;const units=Math.floor(s.units*pct/100);if(units<1)continue;s.units-=units;this.spawn(owner,units,s.x,s.y,d,true);n++}if(owner==='blue'&&n)this.orders++;return n>0}
 redirect(id,d,owner='blue'){if(this.result||!this.valid(d))return false;const f=this.fleets.find(f=>f.id===id&&f.owner===owner);if(!f)return false;f.target={...d};f.moving=true;f.riftUsed=false;f.riftContact=null;delete f.gravityParked;if(owner==='blue')this.orders++;return true}
 field(kind,owner,pos,r,duration,extra={}){const def=POWER_DEFS[kind],field={id:++this.fieldSeq,kind,power:kind,owner,x:pos.x,y:pos.y,r,until:this.tick+Math.round(duration/STEP),color:def.color,...(['gravity','stasis','tidewall'].includes(kind)?{affected:[]}:kind==='orbital'?{orbiters:[]}:kind==='veil'?{conceal:true}:{}),...extra};this.fields.push(field);return field}
 markAffected(field,id){if(!field.affected)field.affected=[];if(field.affected.includes(id))return false;field.affected.push(id);return true}
 riptideTarget(f,point){if(!f||!finite(point?.x,0,1)||!finite(point?.y,0,1))return null;const travel=this.destination(f);if(!travel)return null;let away=vec(point,f);if(away.d<.00001){const back=vec(travel,f);away=back.d>0?back:{x:1,y:0,d:1}}let best=null;for(const site of this.sites){if(site.id===f.target.site)continue;const ray=vec(f,site);const score=ray.x*away.x+ray.y*away.y-.35*ray.d;if(!best||score>best.score+1e-10||Math.abs(score-best.score)<1e-10&&site.id<best.site.id)best={site,score}}return best?{...best.site}:null}
 isConcealed(f){return !!(f&&((f.concealedUntil??0)>this.tick||this.byField('veil',f,f.owner)))}
 observedUnits(f,observer){return f.owner===observer||!this.isConcealed(f)?f.units:12}
 observedTotal(owner,observer='blue'){return this.sites.filter(s=>s.owner===owner).reduce((n,s)=>n+s.units,0)+this.fleets.filter(f=>f.owner===owner&&f.units>0).reduce((n,f)=>n+this.observedUnits(f,observer),0)}
 arcTargets(point,owner='blue'){if(!finite(point?.x,0,1)||!finite(point?.y,0,1)||!this.factions.includes(owner))return[];const rivals=this.fleets.filter(f=>f.owner!==owner&&f.units>0),hits=[];let previous=point;for(let hop=0;hop<3;hop++){const radius=hop===0?.24:.22,candidate=rivals.filter(f=>!hits.some(h=>h.id===f.id)&&dist(f,previous)<=radius).sort((a,b)=>dist(a,previous)-dist(b,previous)||a.id-b.id)[0];if(!candidate)break;hits.push({id:candidate.id,x:candidate.x,y:candidate.y,damage:[10,8,6][hop]});previous=candidate}return hits}
 byField(kind,p,owner,same=true){return this.fields.find(a=>a.kind===kind&&(same?a.owner===owner:a.owner!==owner)&&dist(a,p)<a.r)}
 zoneViews(){return this.zones.map(z=>{if(z.kind==='mycelium'){const q=this.zoneState[z.id];return {...z,remaining:q.remaining,readyTick:q.readyTick,active:q.remaining>0&&q.readyTick<=this.tick}}if(z.kind!=='migration')return {...z,active:z.kind!=='storm'||(this.time+z.phase)%z.period<z.period*.5};const a=this.time/z.period*Math.PI*2+z.phase;return {...z,x:clamp(z.x+.10*Math.cos(a),0,1),y:clamp(z.y+.07*Math.sin(a),0,1),active:true}})}
 nearestWorld(pos,owner){return this.sites.filter(s=>s.owner===owner).sort((a,b)=>dist(a,pos)-dist(b,pos)||a.id.localeCompare(b.id))[0]}
 fleetTarget(target,owner){let ids=Array.isArray(target)?target:integer(target,1)?[target]:Array.isArray(target?.fleetIds)?target.fleetIds:integer(target?.fleetId,1)?[target.fleetId]:[];return this.fleets.filter(f=>f.owner===owner&&ids.includes(f.id)&&f.units>0)}
 cast(power,target,owner='blue'){
  const def=POWER_DEFS[power];if(this.result||!def||!this.hasPower(power,owner)||!this.alive(owner)||this.ownerCooldowns[owner][power])return false;
  let selected=[],site=null,pos=null,from=null,to=null,affected=0;
  if(def.target==='fleet'){selected=this.fleetTarget(target,owner);if(power==='blink')selected=selected.filter(f=>f.moving);if(!selected.length)return false;pos={x:selected[0].x,y:selected[0].y}}
  else if(def.target==='point'){if(!finite(target?.x,0,1)||!finite(target?.y,0,1))return false;pos={x:target.x,y:target.y}}
  else {site=this.site(typeof target==='string'?target:target?.site);if(!site)return false;const ok=def.ownership==='friendly'?site.owner===owner:def.ownership==='rival'?site.owner!==owner&&site.owner!=='neutral':def.ownership==='neutral'?site.owner==='neutral':true;if(!ok)return false;pos={x:site.x,y:site.y}}
  const upgrade=id=>this.hasUpgrade(id,owner),opponent=f=>f.owner!==owner&&f.units>0;
  if(power==='chronosurge'&&!this.availablePowers(owner).some(p=>p!==power&&this.ownerCooldowns[owner][p]<Math.round(def.duration/STEP)))return false;
  if(power==='blink'){
   if(!upgrade('blink-group'))selected=selected.slice(0,1);
   for(const f of selected){let z=this.destination(f);from={x:f.x,y:f.y};f.x+=(z.x-f.x)*.88;f.y+=(z.y-f.y)*.88;to={x:f.x,y:f.y};this.events.push({type:'blink',power,kind:power,from,to,pos:from,owner,fleet:f.id});affected++}
  }else if(power==='recall'){
   if(!upgrade('recall-group'))selected=selected.slice(0,1);
   for(const f of selected){const s=this.nearestWorld(f,owner);if(!s)continue;from={x:f.x,y:f.y};to={x:s.x,y:s.y};s.units+=f.units;f.units=0;this.events.push({type:'power',power,kind:power,owner,pos:from,from,to,fleet:f.id});affected++}if(!affected)return false;this.fleets=this.fleets.filter(f=>f.units>0)
  }else if(power==='shadow'){const f=selected[0];f.phaseUntil=this.tick+100;affected=1}
  else if(power==='arc'){
   const chain=this.arcTargets(pos,owner);if(!chain.length)return false;let previous=pos;for(let hop=0;hop<chain.length;hop++){const link=chain[hop],f=this.fleets.find(f=>f.id===link.id);if(!f||!opponent(f))continue;const n=Math.min(f.units,link.damage);f.units-=n;this.lost(f.owner,n);affected+=n;const to={x:f.x,y:f.y};this.events.push({type:'power',power,kind:'arc-link',owner,affectedOwner:f.owner,fleet:f.id,pos:to,from:{...previous},to,amount:n,hop:hop+1});previous=to}this.fleets=this.fleets.filter(f=>f.units>0)
  }else if(power==='flare'){
   const hit=this.fleets.filter(f=>opponent(f)&&dist(f,pos)<=def.radius).sort((a,b)=>dist(a,pos)-dist(b,pos)||a.id-b.id);
   if(upgrade('flare-chain')){const next=this.fleets.filter(f=>opponent(f)&&!hit.includes(f)&&dist(f,pos)<=def.radius+.09).sort((a,b)=>dist(a,pos)-dist(b,pos)||a.id-b.id)[0];if(next)hit.push(next)}
   if(!hit.length)return false;let budget=18;for(const f of hit){let n=Math.min(f.units,7,budget);if(n<=0)continue;f.units-=n;this.lost(f.owner,n);budget-=n;affected+=n;this.events.push({type:'power',power,kind:power,owner,pos:{x:f.x,y:f.y},from:pos,to:{x:f.x,y:f.y},amount:n})}this.fleets=this.fleets.filter(f=>f.units>0)
  }else if(power==='corona'){this.fields=this.fields.filter(a=>a.kind!=='corona'||a.site!==site.id);this.field(power,owner,pos,.055,def.duration,{site:site.id,shield:upgrade('corona-reflect')?24:15});affected=1}
  else if(power==='heliostat'){this.fields=this.fields.filter(a=>a.kind!=='heliostat'||a.site!==site.id);this.field(power,owner,pos,.055,def.duration,{site:site.id});affected=1}
  else if(power==='chronosurge'){this.field(power,owner,pos,def.radius,def.duration,{site:site.id,charge:true});affected=1}
  else if(power==='harvest'){const dest=this.nearestWorld(site,owner),n=Math.min(Math.floor(site.units),upgrade('harvest-bloom')?12:8);if(!dest||!n)return false;site.units-=n;this.spawn(owner,n,site.x,site.y,{site:dest.id},true);if(owner==='blue')this.generated+=n;affected=n;to={x:dest.x,y:dest.y}}
  else if(power==='mass-eject'){const n=Math.min(18,Math.floor(site.units*.40));if(n<1)return false;const a=vec({x:.5,y:.5},site),x=clamp(site.x+(a.x||1)*.09,0,1),y=clamp(site.y+a.y*.09,0,1);site.units-=n;this.spawn(site.owner,n,x,y,{x,y},false);affected=n;to={x,y}}
  else {const duration=def.duration+(power==='singularity'&&upgrade('gravity-deep')?2:0);this.field(power,owner,pos,def.radius,duration);affected=1;if(power==='surge'&&upgrade('surge-wave'))for(const f of this.fleets.filter(f=>f.owner===owner&&!f.moving&&dist(f,pos)<def.radius)){f.target={...pos};f.moving=true;f.riftUsed=false;f.riftContact=null;delete f.gravityParked}}
  let cooldown=Math.round(def.cooldown/STEP);if(power!=='chronosurge'){const borrow=this.fields.find(a=>a.kind==='chronosurge'&&a.owner===owner&&a.charge===true&&a.until>this.tick&&this.site(a.site)?.owner===owner);if(borrow){borrow.charge=false;const ordinary=cooldown;cooldown=Math.ceil(cooldown/2);this.events.push({type:'power',power:'chronosurge',kind:'chrono-borrow',owner,borrowedPower:power,site:borrow.site,pos:{x:borrow.x,y:borrow.y},amount:(ordinary-cooldown)*STEP,cooldown:cooldown*STEP})}}this.ownerCooldowns[owner][power]=cooldown;this.ownerCasts[owner][power]++;
  if(power!=='blink'&&power!=='recall')this.events.push({type:'power',power,kind:power,owner,pos,from,to,amount:affected});this.resolveOutcome();return true;
 }
 blink(ids,owner='blue'){return this.cast('blink',{fleetIds:Array.isArray(ids)?ids:[ids]},owner)}
 fieldPower(power,p,owner='blue'){return this.cast(power,p,owner)}
 drain(){return this.events.splice(0)}
 lost(owner,n){if(owner==='blue')this.blueLost+=n}
 phaseProtected(f){return f.phaseUntil>this.tick||this.fields.some(z=>z.kind==='veil'&&z.conceal!==true&&z.owner===f.owner&&dist(z,f)<z.r)||!!(this.hasUpgrade('stasis-safe',f.owner)&&this.byField('stasis',f,f.owner))||!!(this.hasUpgrade('temporal-shelter',f.owner)&&this.byField('chronosurge',f,f.owner))}
 myceliumEcho(captured){
  if(!this.zoneState)return false;
  const eligible=this.zones.filter(z=>z.kind==='mycelium'&&dist(z,captured)<z.r&&this.zoneState[z.id].remaining>0&&this.zoneState[z.id].readyTick<=this.tick).map(z=>({z,receivers:this.sites.filter(s=>s.id!==captured.id&&s.owner===captured.owner&&s.units<100&&dist(z,s)<z.r).sort((a,b)=>dist(a,captured)-dist(b,captured)||a.id.localeCompare(b.id)).slice(0,2)})).filter(q=>q.receivers.length).sort((a,b)=>dist(a.z,captured)-dist(b.z,captured)||a.z.id.localeCompare(b.z.id));
  if(!eligible.length)return false;
  const {z,receivers}=eligible[0],q=this.zoneState[z.id],amounts=receivers.map(s=>Math.min(100-s.units,8/receivers.length));let left=8-amounts.reduce((n,v)=>n+v,0);
  for(let i=0;i<receivers.length&&left>0;i++){const extra=Math.min(left,100-receivers[i].units-amounts[i]);amounts[i]+=extra;left-=extra}
  const actual=amounts.reduce((n,v)=>n+v,0);if(actual<=0)return false;
  for(let i=0;i<receivers.length;i++)receivers[i].units+=amounts[i];
  if(captured.owner==='blue')this.generated+=actual;
  q.remaining--;q.readyTick=this.tick+Math.round(8/STEP);this.zoneEvents.mycelium++;this.observeTrial?.('spore',captured.owner,{zone:z.id,amount:actual});
  this.events.push({type:'spore',kind:'mycelium',owner:captured.owner,from:captured.id,targets:receivers.map(s=>s.id),receivers:receivers.map((s,i)=>({site:s.id,x:s.x,y:s.y,amount:amounts[i]})),pos:{x:captured.x,y:captured.y},zone:z.id,amount:actual,remaining:q.remaining,cooldownUntil:q.readyTick});return true;
 }
 arrive(f,from=null){
  const s=this.site(f.target.site);if(!s){f.moving=false;this.observeTrial?.('stage',f.owner,{fleet:f.id});return}
  // Transient renderer telemetry; neither the battle snapshot nor combat math changes.
  const defender=s.owner,before=s.units,incoming=f.units;let damage=0;
  if(s.owner===f.owner)s.units+=f.units;
  else{
   const shelter=this.fields.find(z=>z.kind==='corona'&&z.owner===s.owner&&z.site===s.id&&z.shield>0);
   if(shelter){const n=Math.min(f.units,shelter.shield);shelter.shield-=n;f.units-=n;this.lost(f.owner,n)}
   if(f.units>0&&this.zoneViews().some(z=>z.kind==='prism'&&dist(z,s)<z.r)){const n=Math.min(4,f.units*.15);f.units-=n;this.lost(f.owner,n);this.zoneEvents.prism++;this.observeTrial?.('prism',f.owner,{fleet:f.id,site:s.id,amount:n})}
   const loss=Math.min(s.units,f.units);damage=loss;this.lost(f.owner,loss);this.lost(s.owner,loss);
   if(f.units>s.units){const oldOwner=s.owner,oldDevelopment=s.development;s.owner=f.owner;s.units=f.units-s.units;s.development=1;this.fields=this.fields.filter(a=>a.site!==s.id||a.owner===f.owner);if(f.owner==='blue')this.captures++;this.events.push({type:'capture',owner:f.owner,oldOwner,site:s.id,oldDevelopment,development:1,pos:{x:s.x,y:s.y}});this.observeTrial?.('capture',f.owner,{fleet:f.id,site:s.id,oldOwner,calm:!this.zoneViews().some(z=>z.kind==='storm'&&z.active&&dist(z,s)<z.r)});this.myceliumEcho(s)}else s.units-=f.units;
  }
  this.events.push({type:'arrival',owner:f.owner,defender,site:s.id,fleet:f.id,from,pos:{x:s.x,y:s.y},before,after:s.units,damage,incoming,reinforcement:defender===f.owner?incoming:0,shielded:incoming-f.units,captured:defender!==s.owner});f.units=0
 }
 aiPower(owner){
  if(!this.alive(owner))return false;
  const rival=this.rivals[owner],allied=this.fleets.filter(f=>f.owner===owner&&f.units>0),enemy=this.fleets.filter(f=>f.owner!==owner&&f.units>0),worlds=this.sites.filter(s=>s.owner===owner),observed=f=>this.observedUnits(f,owner),
        threatened=worlds.map(s=>({s,threat:enemy.filter(f=>f.moving&&f.target.site===s.id).reduce((n,f)=>n+observed(f),0)})).sort((a,b)=>b.threat-a.threat)[0];
  const targetFor=p=>{const def=POWER_DEFS[p];let target=null;
   if(def.target==='fleet'){const moving=allied.filter(f=>f.moving).sort((a,b)=>b.units-a.units)[0];if(moving&&moving.units>=7&&(p==='blink'||p==='shadow'))target={fleetIds:[moving.id]};else if(p==='recall'&&threatened?.threat>threatened?.s.units&&moving)target={fleetIds:[moving.id]}}
   else if(def.target==='site'){if(def.ownership==='friendly'&&worlds.length){if(p==='corona'&&threatened?.threat>8)target={site:threatened.s.id};if(p==='heliostat'||p==='chronosurge')target={site:[...worlds].sort((a,b)=>production(b)-production(a))[0].id}}else if(def.ownership==='neutral'){const z=this.sites.filter(s=>s.owner==='neutral'&&s.units>=4).sort((a,b)=>b.units-a.units)[0];if(z)target={site:z.id}}else if(def.ownership==='rival'){const z=this.sites.filter(s=>s.owner!==owner&&s.owner!=='neutral'&&s.units>=15).sort((a,b)=>b.units-a.units)[0];if(z&&allied.some(f=>f.target.site===z.id))target={site:z.id}}}
   else {const offensive=['gravity','orbital','singularity','stasis','flare','arc','tidewall','undertow'].includes(p),source=offensive?enemy:allied.filter(f=>f.moving),best=[...source].sort((a,b)=>observed(b)-observed(a)||a.id-b.id)[0];if(best&&observed(best)>=7)target={x:best.x,y:best.y}}
   return target;
  };
  const candidates=rival.powers.filter(p=>p!=='chronosurge'&&!this.ownerCooldowns[owner][p]).map(p=>({p,target:targetFor(p)})).filter(x=>x.target);
  // The same six-second one-cast field is tactically useful only when another
  // equipped power has a real prospective target. Rival takes the same legal actions.
  let used=false;const chrono=rival.powers.includes('chronosurge')&&!this.ownerCooldowns[owner].chronosurge&&candidates.length?targetFor('chronosurge'):null;
  if(chrono)used=this.cast('chronosurge',chrono,owner);
  for(const x of candidates)if(this.cast(x.p,x.target,owner))return true;
  return used;
 }
 aiParked(owner){
  const parked=this.fleets.filter(f=>f.owner===owner&&!f.moving&&f.units>0).sort((a,b)=>b.units-a.units||a.id-b.id);
  if(!parked.length)return false;
  const f=parked[0],own=this.sites.filter(s=>s.owner===owner),hostile=this.sites.filter(s=>s.owner!==owner);
  // A faction with only surviving fleets must actually fight for a world; it is
  // never silently removed. A parked reserve may also reinforce a friendly world.
  const reinforcements=own.map(s=>({s,threat:this.fleets.filter(q=>q.owner!==owner&&q.target.site===s.id ).reduce((n,q)=>n+this.observedUnits(q,owner),0)-s.units})).sort((a,b)=>b.threat-a.threat);
  let target=reinforcements[0]?.threat>0?reinforcements[0].s:null;
  if(!target&&hostile.length){const best=hostile.map(s=>({s,score:s.units+dist(f,s)*16-this.fleets.filter(q=>q.owner===owner&&q.target.site===s.id).reduce((n,q)=>n+q.units,0)*.6})).sort((a,b)=>a.score-b.score)[0];if(!own.length||best.score<f.units+10)target=best.s}
  if(!target)target=this.nearestWorld(f,owner);
  return !!target&&this.redirect(f.id,{site:target.id},owner)
 }
 ai(owner='orange'){
  const r=this.rivals[owner];if(!r||!this.alive(owner))return;this.aiParked(owner);const own=this.sites.filter(s=>s.owner===owner&&s.units>=9),targets=this.sites.filter(s=>s.owner!==owner);if(!own.length||!targets.length){this.aiPower(owner);return}
  // Fair, current-state threat-aware purchases; the same debit/cap operation as player.
  const invest=own.filter(s=>s.development<s.cap&&s.units>=cost(s.development)+14&&this.fleets.filter(f=>f.owner!==owner&&f.target.site===s.id ).reduce((n,f)=>n+this.observedUnits(f,owner),0)<s.units-cost(s.development)-8).sort((a,b)=>production(b)-production(a))[0];
  if(invest&&this.upgrades[owner]*3+1<this.tick/80&&this.upgrade(invest.id,owner))return;
  this.aiPower(owner);let best=null;
  for(const s of own)for(const z of targets){let d=dist(s,z),allied=this.fleets.filter(f=>f.owner===owner&&f.target.site===z.id).reduce((n,f)=>n+f.units,0),rival=this.fleets.filter(f=>f.owner!==owner&&f.target.site===z.id ).reduce((n,f)=>n+this.observedUnits(f,owner),0),atRisk=this.fleets.filter(f=>f.owner!==owner&&f.target.site===s.id ).reduce((n,f)=>n+this.observedUnits(f,owner),0),score=s.units*r.ai[2]+allied*.65-z.units-rival*.20-d*9-(atRisk>s.units*.6?atRisk*.4:0)+(z.owner==='neutral'?4:0);if(!best||score>best.score)best={s,z,score}}
  if(best&&best.score>-(this.level>=5?8:3)){this.send([best.s.id],{site:best.z.id},this.level>=8&&best.s.units>=26?75:50,owner);return}
  // Later biomes: when no single source has an advantageous move, coordinate a
  // real current-state reserve attack. Same paid send path; no bonus units.
  if(this.level<=10)return;
  const reserves=own.filter(s=>s.units>=38&&this.fleets.filter(f=>f.owner!==owner&&f.target.site===s.id ).reduce((n,f)=>n+this.observedUnits(f,owner),0)<s.units*.35);
  let coordinated=null;
  for(const z of targets){
   const sources=[...reserves].sort((a,b)=>dist(a,z)-dist(b,z)||b.units-a.units).slice(0,3);
   if(sources.length<2)continue;
   const pct=sources.reduce((n,s)=>n+s.units,0)/sources.length>=60?75:50,
         paid=sources.reduce((n,s)=>n+Math.floor(s.units*pct/100),0),
         incoming=this.fleets.filter(f=>f.owner===owner&&f.target.site===z.id).reduce((n,f)=>n+f.units,0),
         reinforcement=this.fleets.filter(f=>f.owner===z.owner&&f.target.site===z.id).reduce((n,f)=>n+this.observedUnits(f,owner),0),
         required=(z.units+reinforcement)*1.16+7,
         score=paid+incoming-required-sources.reduce((n,s)=>n+dist(s,z)*7,0);
   if(paid+incoming>=required&&(!coordinated||score>coordinated.score))coordinated={z,sources,pct,score};
  }
  if(coordinated)this.send(coordinated.sources.map(s=>s.id),{site:coordinated.z.id},coordinated.pct,owner)
 }
 advance(){
  if(this.result)return;this.tick++;for(const id of this.factions)for(const p of POWERS)this.ownerCooldowns[id][p]=Math.max(0,this.ownerCooldowns[id][p]-1);
  const expired=this.fields.filter(f=>f.until<=this.tick);
  this.fields=this.fields.filter(f=>f.until>this.tick&&(f.kind!=='corona'||f.shield>0));
  // The well leaves a real, selectable fleet adrift, not a frozen hidden route.
  // Persist the affected list on the field so a save mid-cast has the same result.
  for(const field of expired.filter(f=>f.kind==='gravity'))for(const id of field.affected??[]){const f=this.fleets.find(f=>f.id===id&&f.owner!==field.owner&&f.moving&&f.units>0);if(!f)continue;const oldTarget={...f.target},pos={x:f.x,y:f.y};f.target={...pos};f.moving=false;f.gravityParked=true;f.riftUsed=false;f.riftContact=null;this.events.push({type:'power',power:'gravity',kind:'gravity-park',owner:field.owner,affectedOwner:f.owner,fleet:f.id,oldTarget,newTarget:{...f.target},from:pos,to:pos,pos})}
  for(const field of expired.filter(f=>f.kind==='stasis'))for(const id of field.affected??[]){const f=this.fleets.find(f=>f.id===id&&f.owner!==field.owner&&f.moving&&f.units>0);if(!f||this.byField('stasis',f,f.owner,false))continue;const pos={x:f.x,y:f.y},target=this.destination(f);this.events.push({type:'power',power:'stasis',kind:'stasis-resume',owner:field.owner,affectedOwner:f.owner,fleet:f.id,oldTarget:{...f.target},newTarget:{...f.target},from:pos,to:{x:target.x,y:target.y},pos})}
  for(const field of expired.filter(f=>f.kind==='orbital'))for(const rec of field.orbiters??[]){const f=this.fleets.find(f=>f.id===rec.id&&f.owner!==field.owner&&f.moving&&f.units>0);if(!f||dist(field,f)>=field.r||this.byField('orbital',f,f.owner,false))continue;const pos={x:f.x,y:f.y},target=this.destination(f);this.events.push({type:'power',power:'orbital',kind:'orbit-release',owner:field.owner,affectedOwner:f.owner,fleet:f.id,direction:rec.direction,center:{x:field.x,y:field.y},pos,from:pos,to:{x:target.x,y:target.y},oldTarget:{...f.target},newTarget:{...f.target}})}
  const zones=this.zoneViews(),inZone=(kind,p)=>zones.find(z=>z.kind===kind&&z.active&&dist(z,p)<z.r),adverse=(kind,p)=>this.byField(kind,p,p.owner,false),friendly=(kind,p)=>this.byField(kind,p,p.owner);
  for(const s of this.sites)if(s.owner!=='neutral'&&!adverse('stasis',s)){
   if(inZone('storm',s)){this.zoneEvents.storm++;continue}
   const old=s.units,boost=(this.fields.some(z=>z.kind==='chronosurge'&&z.owner===s.owner&&z.site===undefined&&dist(z,s)<z.r)?1.6:1)*(this.fields.some(z=>z.kind==='heliostat'&&z.owner===s.owner&&z.site===s.id)?1.8:1);
   if(s.units<100)s.units=Math.min(100,s.units+production(s)*STEP*boost);if(s.owner==='blue')this.generated+=s.units-old
  }
  for(const id of Object.keys(this.rivals))if(this.tick>=this.nextAI[id]){this.nextAI[id]+=Math.max(1,Math.round(this.rivals[id].ai[1]/STEP));this.ai(id);if(this.result)return}
  for(const f of this.fleets){
   if(f.units<=0)continue;
   const veil=friendly('veil',f);if(veil&&this.hasUpgrade('veil-swarm',f.owner)){if(veil.conceal===true)f.concealedUntil=Math.max(f.concealedUntil??0,this.tick+40);else f.phaseUntil=Math.max(f.phaseUntil,this.tick+40)}
   if(!f.moving){if(inZone('mucus',f)&&f.units<f.initialUnits*1.5){const n=Math.min(f.initialUnits*1.5-f.units,.18*STEP);f.units+=n;if(f.owner==='blue')this.generated+=n;this.zoneEvents.mucus++;this.observeTrial?.('mucus',f.owner,{fleet:f.id,amount:n})}continue}
   const freeze=adverse('stasis',f);if(freeze){this.markAffected(freeze,f.id);if(f.owner!=='blue')this.frozen++;continue}
   let target=this.destination(f);let z=vec(f,target),speed=.105*STEP;
   const well=adverse('gravity',f);if(well){this.markAffected(well,f.id);const g=vec(f,well);f.x+=g.x*Math.min(g.d,.065*STEP);f.y+=g.y*Math.min(g.d,.065*STEP);if(f.owner!=='blue')this.displaced++;speed*=.7}else if(friendly('gravity',f)&&this.hasUpgrade('gravity-sling',f.owner))speed*=1.7;
   const orbit=adverse('orbital',f);if(orbit&&!Array.isArray(orbit.orbiters)){const g=vec(orbit,f);f.x+=-g.y*.07*STEP;f.y+=g.x*.07*STEP;speed*=.65}else if(orbit){let radial=vec(orbit,f);if(radial.d<.00001){const backward=vec(target,f);radial={x:backward.d?backward.x:1,y:backward.d?backward.y:0,d:0}}let rec=orbit.orbiters.find(a=>a.id===f.id);if(!rec){const travel=vec(f,target),cross=radial.x*travel.y-radial.y*travel.x;rec={id:f.id,direction:cross>=0?1:-1};orbit.orbiters.push(rec);const pos={x:f.x,y:f.y};this.events.push({type:'power',power:'orbital',kind:'orbit-lock',owner:orbit.owner,affectedOwner:f.owner,fleet:f.id,direction:rec.direction,center:{x:orbit.x,y:orbit.y},radius:orbit.r*.62,pos})}const r=radial.d+clamp(orbit.r*.62-radial.d,-.08*STEP,.08*STEP),theta=Math.atan2(radial.y,radial.x)+rec.direction*1.55*STEP;f.x=orbit.x+r*Math.cos(theta);f.y=orbit.y+r*Math.sin(theta);speed=0}
   const singular=adverse('singularity',f);if(singular){const g=vec(f,singular);f.x+=g.x*Math.min(g.d,.10*STEP);f.y+=g.y*Math.min(g.d,.10*STEP);speed*=g.d<.045?.04:.32}
   if(this.fields.some(z=>z.kind==='chronosurge'&&z.owner===f.owner&&z.site===undefined&&dist(z,f)<z.r))speed*=1.55;
   if(friendly('surge',f))speed*=1.8;
   const wall=this.fields.find(a=>a.kind==='tidewall'&&a.owner!==f.owner&&dist(a,f)<a.r&&!(a.affected??[]).includes(f.id));if(wall){this.markAffected(wall,f.id);const next=this.riptideTarget(f,wall);if(next){const pos={x:f.x,y:f.y},oldTarget={...f.target};f.target={site:next.id};f.riftUsed=false;f.riftContact=null;target=next;this.events.push({type:'power',power:'tidewall',kind:'riptide-redirect',owner:wall.owner,affectedOwner:f.owner,fleet:f.id,oldTarget,newTarget:{...f.target},from:pos,to:{x:next.x,y:next.y},pos})}}
   const under=adverse('undertow',f);if(under)speed*=-.65;
   const fold=friendly('rift',f);if(fold&&f.riftCast!==fold.id){const ratio=this.hasUpgrade('rift-group',f.owner)?.64:.44;f.x+=(target.x-f.x)*ratio;f.y+=(target.y-f.y)*ratio;f.riftCast=fold.id}
   const current=inZone('current',f);if(current){f.x+=current.dx*.04*STEP;f.y+=current.dy*.04*STEP;this.zoneEvents.current++;this.observeTrial?.('current',f.owner,{fleet:f.id,zone:current.id,favorable:(target.x-f.x)*current.dx+(target.y-f.y)*current.dy>0})}
   if(inZone('thorn',f)){speed*=.65;const loss=Math.min(f.units,.12*STEP);f.units-=loss;this.lost(f.owner,loss);this.zoneEvents.thorn++;this.observeTrial?.('thorn',f.owner,{fleet:f.id})}
   if(inZone('hive',f)&&this.fleets.some(q=>q!==f&&q.owner===f.owner&&q.moving&&q.units>0&&dist(q,f)<.12)){speed*=1.35;this.zoneEvents.hive++;this.observeTrial?.('hive',f.owner,{fleet:f.id})}
   const storm=inZone('storm',f);if(storm){const g=vec(storm,f);f.x-=g.y*.042*STEP;f.y+=g.x*.042*STEP;speed*=.72;this.zoneEvents.storm++}
   const migrating=inZone('migration',f);if(migrating){speed*=1.35;this.zoneEvents.migration++;this.observeTrial?.('migration',f.owner,{fleet:f.id})}
   const portal=inZone('rift',f);if(portal&&!f.riftUsed&&!f.riftContact&&dist(portal,target)>=portal.r){const other=zones.find(q=>q.id===portal.pair);if(other){f.x=other.x;f.y=other.y;f.riftContact=other.id;f.riftUsed=true;this.zoneEvents.rift++;this.observeTrial?.('rift',f.owner,{fleet:f.id,pair:[portal.id,other.id].sort().join(':')})}}else if(!portal)f.riftContact=null;
   f.x=clamp(f.x,0,1);f.y=clamp(f.y,0,1);
   z=vec(f,target);if(f.units<=0)continue;
   if(speed>0&&z.d<=speed+.007){const from={x:f.x,y:f.y};f.x=target.x;f.y=target.y;this.arrive(f,from)}else{f.x=clamp(f.x+z.x*speed,0,1);f.y=clamp(f.y+z.y*speed,0,1)}
  }
  for(let i=0;i<this.fleets.length;i++)for(let j=i+1;j<this.fleets.length;j++){const a=this.fleets[i],b=this.fleets[j];if(a.owner===b.owner||a.units<=0||b.units<=0||dist(a,b)>.025||this.phaseProtected(a)||this.phaseProtected(b))continue;const n=Math.min(a.units,b.units,1.4);a.units-=n;b.units-=n;this.lost(a.owner,n);this.lost(b.owner,n);this.events.push({type:'clash',owner:a.owner,opponent:b.owner,amount:n,from:{x:a.x,y:a.y},to:{x:b.x,y:b.y},pos:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}})}
  this.fleets=this.fleets.filter(f=>f.units>0);this.resolveOutcome()
 }
 resolveOutcome(){const alive=this.factions.filter(owner=>this.alive(owner));if(alive.length===0)this.result='draw';else if(alive.length===1)this.result=alive[0];else if(!alive.includes('blue'))this.result='defeat'}
 step(dt){if(this.result||!Number.isFinite(dt)||dt<=0)return;this.acc+=Math.min(dt,.30);while(this.acc>=STEP&&!this.result){this.acc-=STEP;this.advance()}}
 retentionBasis(){return {starting:this.startBlue,generated:this.generated,spent:this.upgradeSpent.blue,remaining:this.total('blue')}}
 retention(){return combatRetention(this.retentionBasis())}
 report(){const r={winner:this.result,time:this.tick/(1/STEP),orders:this.orders,captures:this.captures,casts:{...this.casts},retention:this.retention(),lost:this.blueLost,displaced:this.displaced,frozen:this.frozen,upgrades:{...this.upgrades},upgradeSpent:{...this.upgradeSpent},rivalCasts:Object.fromEntries(this.factions.filter(x=>x!=='blue').map(x=>[x,{...this.ownerCasts[x]}])),zoneEvents:{...this.zoneEvents},factions:[...this.factions]};const l=this.authored;return {...r,stars:grade(r,l),grading:{version:2,par:l.par,retention:l.retention,...this.retentionBasis()}}}
 inspect(){return{level:this.level,time:this.time,tick:this.tick,retention:this.retention(),cooldown:this.cooldown,cooldowns:Object.fromEntries(POWERS.map(p=>[p,this.cooldowns[p]*STEP])),orders:this.orders,captures:this.captures,blinks:this.blinks,casts:{...this.casts},result:this.result,blue:this.total('blue'),orange:this.total('orange'),violet:this.total('violet'),owners:Object.fromEntries(this.factions.map(o=>[o,this.total(o)])),report:this.result?this.report():null,fields:this.fields.map(f=>({...f,...(f.affected?{affected:[...f.affected]}:{}),...(f.orbiters?{orbiters:f.orbiters.map(x=>({...x}))}:{})})),zones:this.zoneViews(),displaced:this.displaced,frozen:this.frozen,upgrades:{...this.upgrades},upgradeSpent:{...this.upgradeSpent},zoneEvents:{...this.zoneEvents},loadout:[...this.loadout],rivalCasts:Object.fromEntries(this.factions.filter(x=>x!=='blue').map(x=>[x,{...this.ownerCasts[x]}]))}}
 snapshot(){return{version:2,level:this.level,levelPin:this.levelPin,skills:[...this.skills],loadout:[...this.loadout],sites:this.sites.map(s=>({...s})),fleets:this.fleets.map(f=>({...f,target:{...f.target}})),tick:this.tick,acc:this.acc,cooldowns:{...this.cooldowns},ownerCooldowns:deep(this.ownerCooldowns),casts:{...this.casts},ownerCasts:deep(this.ownerCasts),fields:this.fields.map(f=>({...f,...(f.affected?{affected:[...f.affected]}:{}),...(f.orbiters?{orbiters:f.orbiters.map(x=>({...x}))}:{})})),nextAI:{...this.nextAI},seq:this.seq,fieldSeq:this.fieldSeq,orders:this.orders,captures:this.captures,generated:this.generated,blueLost:this.blueLost,displaced:this.displaced,frozen:this.frozen,upgrades:{...this.upgrades},upgradeSpent:{...this.upgradeSpent},zoneEvents:{...this.zoneEvents},...(this.zoneState?{zoneState:deep(this.zoneState)}:{}),result:this.result,startBlue:this.startBlue}}
 static restore(o){
  if(!o||o.version!==2||!getLevel(o.level)||!validSkills(o.skills))throw Error('Invalid battle snapshot');let b=new Battle(o.level,o.skills,o.loadout);if(o.levelPin!==b.levelPin){const prior=new Battle(o.level,o.skills,o.loadout,'legacy');if(o.levelPin===prior.levelPin)b=prior}const sameKeys=(o,keys)=>o&&Object.keys(o).sort().join('|')===[...keys].sort().join('|'),ints=(obj,keys,max=1e7)=>sameKeys(obj,keys)&&keys.every(k=>integer(obj[k],0,max));
  if(o.levelPin!==b.levelPin||!Array.isArray(o.sites)||o.sites.length!==b.sites.length||!Array.isArray(o.fleets)||o.fleets.length>4000||!['tick','seq','fieldSeq','orders','captures','displaced','frozen'].every(k=>integer(o[k]))||!finite(o.acc,0,.30)||!finite(o.generated,0,1e7)||!finite(o.blueLost,0,1e7)||o.startBlue!==b.startBlue||!OUTCOMES.includes(o.result))throw Error('Invalid battle state');
  for(let i=0;i<b.sites.length;i++){const s=o.sites[i],base=b.sites[i];if(s.id!==base.id||s.x!==base.x||s.y!==base.y||s.rate!==base.rate||s.cap!==base.cap||!integer(s.development,1,s.cap)||![...b.factions,'neutral'].includes(s.owner)||!finite(s.units,0,1e6)||s.owner==='neutral'&&s.development!==base.development)throw Error('Invalid world');Object.assign(base,{units:s.units,owner:s.owner,development:s.development})}
  const fs=new Set;for(const f of o.fleets){if(!integer(f.id,1,o.seq)||fs.has(f.id)||!b.factions.includes(f.owner)||!finite(f.units,Number.MIN_VALUE,1e6)||!finite(f.x,0,1)||!finite(f.y,0,1)||!finite(f.initialUnits,Number.MIN_VALUE,1e6)||typeof f.moving!=='boolean'||!b.valid(f.target)||!integer(f.phaseUntil)||!integer(f.riftCast,0,o.fieldSeq)||typeof f.riftUsed!=='boolean'||(f.concealedUntil!==undefined&&!integer(f.concealedUntil))||(f.gravityParked!==undefined&&(typeof f.gravityParked!=='boolean'||f.gravityParked&&f.moving))||!(f.riftContact===null||b.zones.some(z=>z.kind==='rift'&&z.id===f.riftContact)))throw Error('Invalid fleet');fs.add(f.id)}
  if(!sameKeys(o.ownerCooldowns,b.factions)||!sameKeys(o.ownerCasts,b.factions)||!b.factions.every(id=>ints(o.ownerCooldowns[id],POWERS,1000)&&POWERS.every(p=>o.ownerCooldowns[id][p]<=Math.round(POWER_DEFS[p].cooldown/STEP))&&ints(o.ownerCasts[id],POWERS))||JSON.stringify(o.cooldowns)!==JSON.stringify(o.ownerCooldowns.blue)||JSON.stringify(o.casts)!==JSON.stringify(o.ownerCasts.blue)||!ints(o.nextAI,Object.keys(b.rivals))||!ints(o.upgrades,b.factions)||!ints(o.upgradeSpent,b.factions)||!ints(o.zoneEvents,Object.keys(b.zoneEvents)))throw Error('Invalid battle counters');
  if(b.zoneState){const keys=Object.keys(b.zoneState);if(!sameKeys(o.zoneState,keys)||keys.some(id=>{const q=o.zoneState[id],z=b.zones.find(z=>z.id===id);return !q||!integer(q.remaining,0,z.pulses)||!integer(q.readyTick,0,o.tick+160)||q.remaining===z.pulses&&q.readyTick!==0||q.remaining<z.pulses&&q.readyTick===0})||Object.values(b.zoneState).reduce((n,q)=>n+q.remaining,0)-Object.values(o.zoneState).reduce((n,q)=>n+q.remaining,0)!==o.zoneEvents.mycelium)throw Error('Invalid colony state')}else if(o.zoneState!==undefined)throw Error('Unexpected colony state');
  if(!Array.isArray(o.fields)||o.fields.length>100)throw Error('Invalid fields');const ids=new Set;
  for(const f of o.fields){const d=POWER_DEFS[f.kind],siteField=['corona','heliostat'].includes(f.kind)||f.kind==='chronosurge'&&f.site!==undefined,fieldSite=siteField?b.site(f.site):null,extra=f.kind==='singularity'&&b.hasUpgrade('gravity-deep',f.owner)?2:0;if(!d||!d.duration||!integer(f.id,1,o.fieldSeq)||ids.has(f.id)||f.kind!==f.power||!b.hasPower(f.kind,f.owner)||!finite(f.x,0,1)||!finite(f.y,0,1)||f.r!==(['corona','heliostat'].includes(f.kind)?.055:d.radius)||!integer(f.until,o.tick+1,o.tick+Math.round((d.duration+extra)/STEP))||f.color!==d.color||siteField&&(!fieldSite||fieldSite.owner!==f.owner||fieldSite.x!==f.x||fieldSite.y!==f.y)||!siteField&&f.site!==undefined||f.kind==='corona'&&!finite(f.shield,0,b.hasUpgrade('corona-reflect',f.owner)?24:15)||f.kind==='chronosurge'&&siteField&&typeof f.charge!=='boolean'||f.charge!==undefined&&!(f.kind==='chronosurge'&&siteField&&typeof f.charge==='boolean')||f.conceal!==undefined&&!(f.kind==='veil'&&f.conceal===true)||f.orbiters!==undefined&&(f.kind!=='orbital'||!Array.isArray(f.orbiters)||f.orbiters.length>4000||new Set(f.orbiters.map(r=>r?.id)).size!==f.orbiters.length||f.orbiters.some(r=>!r||!integer(r.id,1,o.seq)||![1,-1].includes(r.direction)))||f.affected!==undefined&&(!['gravity','stasis','tidewall'].includes(f.kind)||!Array.isArray(f.affected)||f.affected.length>4000||new Set(f.affected).size!==f.affected.length||f.affected.some(id=>!integer(id,1,o.seq))))throw Error('Invalid field');ids.add(f.id)}
  const alive=b.factions.filter(owner=>b.sites.some(s=>s.owner===owner)||o.fleets.some(f=>f.owner===owner));const outcome=alive.length===0?'draw':alive.length===1?alive[0]:!alive.includes('blue')?'defeat':null;if(outcome!==o.result)throw Error('Invalid terminal outcome');
  for(const k of ['tick','acc','seq','fieldSeq','orders','captures','generated','blueLost','displaced','frozen','result'])b[k]=o[k];b.ownerCooldowns=deep(o.ownerCooldowns);b.cooldowns=b.ownerCooldowns.blue;b.ownerCasts=deep(o.ownerCasts);b.casts=b.ownerCasts.blue;b.nextAI={...o.nextAI};b.upgrades={...o.upgrades};b.upgradeSpent={...o.upgradeSpent};b.zoneEvents={...o.zoneEvents};if(b.zoneState)b.zoneState=deep(o.zoneState);b.fields=o.fields.map(f=>({...f,...(f.affected?{affected:[...f.affected]}:{}),...(f.orbiters?{orbiters:f.orbiters.map(x=>({...x}))}:{})}));b.fleets=o.fleets.map(f=>({...f,target:{...f.target}}));return b
 }
}

