import {Battle,cost,production} from './model.mjs';
import {getLevel,BIOMES,displayLevel,nextLevel} from './levels.mjs';
import {openCampaign,firstUncleared,unlocked} from './progress.mjs';
import {POWER_DEFS} from './powers.mjs';
import {backgroundFor,skinFor,artForSkin,createArtRenderer,createLivingBackground} from './art.mjs';
import {ensure,setScene,playCue} from './audio.mjs';
import * as sound from './audio.mjs';
import {reducedMotion,subscribeMotion} from './ui-prefs.mjs';
import {paintStarGoals,starGoalDetails} from './star-goals-ui.mjs';
import {TrialBattle,getTrial,trialUnlocked,openTrialStore} from './trials.mjs';
const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d',{alpha:true});let reduce=reducedMotion();
const query=new URLSearchParams(location.search),practice=query.get('practice')==='1',demoRequested=query.get('demo')==='1';
const campaignStore=practice?null:openCampaign();
if(campaignStore?.ready)await campaignStore.ready;
const progress=practice?{records:{},skills:[],loadout:['blink'],skin:'original',active:null,demo:demoRequested}:campaignStore.get(),demo=!!progress.demo,requested=Number(query.get('level')),trialRequested=!practice&&query.has('trial'),trialDefinition=trialRequested?getTrial(query.get('trial')):null,store=trialRequested?openTrialStore(progress,demo):campaignStore,active=trialRequested?store.get().active:progress.active;
const trial=trialDefinition&&trialUnlocked(progress,trialDefinition.id)&&active?.trialId===trialDefinition.id&&requested===trialDefinition.level&&active.level===requested&&!store.issue()&&!campaignStore.issue()?trialDefinition:null;
let level=practice?getLevel(2):trial?getLevel(trial.level):getLevel(requested)||getLevel(active?.level)||getLevel(1),biome=level.biome||'starlight',mapURL=practice?(demo?'./?demo=1':'./'):'./?view=map'+(trial?'&biome='+encodeURIComponent(trial.biome):'')+(demo?'&demo=1':''),practiceURL='battle.html?practice=1'+(demo?'&demo=1':''),battleURL=n=>practice?practiceURL:'battle.html?level='+n+(trial?'&trial='+encodeURIComponent(trial.id):'')+(demo?'&demo=1':'');
const validRoute=practice||trialRequested?practice||!!trial:!!active&&active.level===level.id&&!store.issue();
let run=practice?'practice':validRoute?active.run:'',b=trial?TrialBattle.restore(active.battle):validRoute&&!practice?Battle.restore(active.battle):new Battle(level.id,progress.skills,progress.loadout);
level=b.authored;
// Practice uses the real game rules and touch handling, with the rival idle.
// It has no persisted campaign/briefing state, points, stars, or unlock effects.
if(practice){for(const owner of Object.keys(b.nextAI))b.nextAI[owner]=Number.MAX_SAFE_INTEGER;document.body.dataset.practice='true'}
if(!validRoute)location.replace(mapURL);
ensure('battle',biome);
const equipped=b.availablePowers().slice(0,3),art=createArtRenderer(ctx);
document.body.dataset.biome=biome;document.body.dataset.powers=String(equipped.length);
document.body.style.setProperty('--biome-art','url("'+backgroundFor(biome)+'")');
const living=createLivingBackground($('living-nebula'),biome,{reduce,onReady:ok=>$('nebula').classList.toggle('living',ok)});
document.querySelector('.objective small').textContent=trial?'MASTERY':practice?'PRACTICE · NO RANK':(demo?'DEMO · ':'')+(displayLevel(level.id)||level.id)+' · '+level.title.toUpperCase();
document.querySelector('.result-kicker').textContent=trial?'MASTERY · '+trial.title.toUpperCase():practice?'PRACTICE · NO RANK':(displayLevel(level.id)||level.id)+' · '+level.title.toUpperCase();
const biomeName=BIOMES.find(b=>b.id===biome)?.title||'Starlight';
const briefingKey=demo?'aetherveil.demo.briefings.v1':'aetherveil.briefings.v1';
const intro={starlight:{id:'starlight-controls',title:'Conquer the stars',text:'Drag a blue world to another world to send units. Circle friendly worlds and fleets to select more than one. Tap open space to stage them.'},reef:{id:'reef-current',title:'Ride the current',text:'Glowing currents push moving fleets in the direction of the flow. Ride with it, or route around it.'},verdant:{id:'verdant-thorn',title:'Thorn fields',text:'Thorns slow passing fleets and gradually damage their units. Stage your fleet in safe space, then select it and send it around the thorns.'},insectoid:{id:'insectoid-hive',title:'Hive resonance',text:'A moving fleet inside the hive travels 35% faster if another friendly fleet is moving nearby. Lone or parked fleets get no boost. A glowing wake shows the speed gain.'},microbial:{id:'microbial-growth',title:'Living growth',text:'Park a fleet inside a glowing culture pool to grow extra units. Moving fleets do not grow.'},crystalline:{id:'crystalline-prism',title:'Prism shields',text:'A world inside a crystal field takes less damage from incoming attackers. The field protects whoever holds it.'},plasma:{id:'plasma-storm',title:'Ion storms',text:'When a storm lights up, fleets inside slow and drift, and worlds stop producing units. Move during the calm.'},fauna:{id:'fauna-migration',title:'Migrating giants',text:'Nearby moving fleets travel faster while the glowing creature’s field passes over them. Time a crossing to catch its wake.'},fungus:{id:'fungus-bloom',title:'Spore bloom',text:'Capture a world inside a bright colony to send up to 8 units in total to two nearby friendly worlds in it. Each colony has 3 blooms and an 8-second cooldown.'},warped:{id:'warped-rift',title:'Paired rifts',text:'A moving fleet entering a rift jumps to its matching exit, once per order. Rivals can use the same shortcut.'}};
const variants={upgrade:{id:'world-upgrade',title:'Upgrade a world',text:'Tap a friendly world, then tap its nearby upgrade button, or double-tap the world. Spend local units to produce more. Captured worlds return to level 1.'},crosscurrent:{id:'reef-crosscurrents',title:'Crosscurrents',text:'These currents push in different directions. Follow the flow and split your routes.'},storms:{id:'plasma-storm-rhythms',title:'Two storm rhythms',text:'These storms cycle independently. Wait for an opening or send fleets through the calmer route.'},migrators:{id:'fauna-two-migrators',title:'Two migrating giants',text:'The creatures move on different paths. Follow each wake, or stage your fleet until the faster route arrives.'},colonies:{id:'fungus-two-colonies',title:'Twin colonies',text:'These colonies recharge separately. Use one while the other rests.'},overlap:{id:'fungus-overlap',title:'Overlapping colonies',text:'A capture only activates one ready colony, even where two overlap.'},riftpairs:{id:'warped-two-pairs',title:'Two rift pairs',text:'Each entrance has its own matching exit. Follow the matching color and I/II symbols before sending a fleet.'}};
function briefingEntries(l){const id=l.biome||'starlight',zones=l.zones||[],a=[intro[id]||intro.starlight];if(id==='starlight'&&l.sites.some(s=>s.cap>1))a.push(variants.upgrade);if(id==='reef'&&zones.filter(z=>z.kind==='current').length>1)a.push(variants.crosscurrent);if(id==='plasma'&&zones.filter(z=>z.kind==='storm').length>1)a.push(variants.storms);if(id==='fauna'&&zones.filter(z=>z.kind==='migration').length>1)a.push(variants.migrators);if(id==='fungus'){const beds=zones.filter(z=>z.kind==='mycelium');if(beds.length>1)a.push(variants.colonies);if(beds.some((z,i)=>beds.slice(i+1).some(q=>Math.hypot(z.x-q.x,z.y-q.y)<z.r+q.r)))a.push(variants.overlap)}if(id==='warped'&&zones.filter(z=>z.kind==='rift').length>2)a.push(variants.riftpairs);return a}
const currentBriefs=trial?[{id:'mastery-'+trial.id,title:trial.title,text:trial.objective}]:briefingEntries(level);let seenBriefs=new Set();
try{const saved=practice||trial?[]:JSON.parse((demo?sessionStorage:localStorage).getItem(briefingKey)||'[]');if(Array.isArray(saved))seenBriefs=new Set(saved.filter(x=>typeof x==='string'))}catch{}
if(!demo)for(const id of Object.keys(progress.records||{})){const old=getLevel(Number(id));if(old)for(const item of briefingEntries(old))seenBriefs.add(item.id)}
function rememberBriefs(items){if(practice||trial)return;for(const item of items)seenBriefs.add(item.id);try{(demo?sessionStorage:localStorage).setItem(briefingKey,JSON.stringify([...seenBriefs]))}catch{}}
const hasStarGoals=!practice&&!query.has('trial')&&!query.has('mastery')&&!level.mastery;
function syncStarGoals(){if(hasStarGoals)paintStarGoals(b,level,$('brief-info'),$('goal-copy'))}
syncStarGoals();

const icons={blink:'✦',recall:'↶',rift:'◇',gravity:'◎',orbital:'◉',singularity:'◌',stasis:'❄',chronosurge:'⏩',flare:'☀',corona:'⬡',heliostat:'✺',harvest:'✿',arc:'ϟ',veil:'◐',shadow:'◈','mass-eject':'⇱',surge:'≈',tidewall:'≋',undertow:'↺'};
for(const id of equipped){const d=POWER_DEFS[id],btn=document.createElement('button');btn.id=id;btn.type='button';btn.style.setProperty('--power-color',d.color);btn.title=d.description;btn.setAttribute('aria-label',d.title+' — '+d.description);const icon=document.createElement('span');icon.className='power';icon.textContent=icons[id]||'✦';const info=document.createElement('span'),name=document.createElement('b'),status=document.createElement('small');name.textContent=d.title.toUpperCase();status.id=id+'-status';status.textContent='Ready';info.append(name,status);btn.append(icon,info);$('powers').append(btn)}

let briefingOpen=false,briefingMode=null,briefingBefore=null,briefingShown=[],lastWorldTap=null,lastPaidUpgrade=null,siteLabelRects=[];const resetWorldTap=()=>{lastWorldTap=null};
let W=0,H=0,dpr=1,portrait=false,field={},zoom=1,pan={x:0,y:0},pct=75,selected=new Set(),selectedFleets=new Set(),touch=new Map(),gesture=null,last=performance.now(),real=0,paused=true,ready=b.tick===0&&b.orders===0,speed=1,noticeUntil=0,fx=[],resultShown=false,powerTarget=null,finishReceipt=null,lastSaveTick=b.tick,saveProblem='';
if(!ready)rememberBriefs(currentBriefs);
const markedTrialWorld=trial?({starlight:'n',reef:'s',insectoid:'g',crystalline:'g',plasma:'s',fauna:'g'})[trial.id]:null;
function paintMastery(){if(!trial)return;const m=b.trialStatus();$('goal-copy').textContent=m.complete?'Trial goal met · win':('Mastery · '+m.progress+'/'+m.goal);$('brief-info').setAttribute('aria-label',trial.objective+' Progress '+m.progress+' of '+m.goal);}
// Coaching observes successful UI actions only, in any order. No action is
// disabled by an unfinished lesson and the user may hide/reopen guidance.
const practiceSteps=[
 ['send','Drag a blue world to another world to send ships.'],
 ['upgrade','Double-tap a blue world with room and units to upgrade.'],
 ['stage','Send ships into empty space, then redirect them.'],
 ['lasso','Draw a circle around two friendly worlds or fleets.'],
 ['zoom','Pinch to zoom and pan (or use the mouse wheel).'],
 ['fit','Tap the fit icon to see the entire field again.'],
 ['power','Dispatch a fleet, then use Blink to move it farther.'],
 ['cancel','When no fleet is moving, tap Blink twice to cancel.']
],practiceDone=new Set();let practiceHints=true;
function paintCoach(){if(!practice)return;const box=$('practice-coach'),next=practiceSteps.find(([id])=>!practiceDone.has(id));box.hidden=false;$('coach-progress').textContent=practiceDone.size+'/'+practiceSteps.length+' · PRACTICE';$('coach-tip').textContent=!practiceHints?'Free practice · rival idle':next?next[1]:'All controls explored! Use the back arrow to return.';$('coach-skip').textContent=practiceHints?'Skip tips':'Show tips';$('coach-skip').setAttribute('aria-pressed',String(!practiceHints))}
function practiceMark(id){if(!practice||practiceDone.has(id))return;practiceDone.add(id);paintCoach()}
if(practice){paintCoach();document.querySelector('.objective strong').textContent='Practice controls';$('goal-copy').textContent='Guide · rival idle';$('brief-info').setAttribute('aria-label','Practice controls guide');$('coach-skip').onclick=()=>{practiceHints=!practiceHints;paintCoach();layout()};}

const clamp=(n,a,z)=>Math.max(a,Math.min(z,n)),dist=(a,z)=>Math.hypot(a.x-z.x,a.y-z.y);
const skins=owner=>skinFor(owner,progress.skin,biome,level.rivalSkins?.[owner]??level.rivals?.[owner]?.skin??level.rivals?.[owner]?.biome);let solarReady=false;art.ready([...new Set(b.sites.map(s=>skins(s.owner)))]).then(v=>{solarReady=v}).catch(()=>{});const ownerColors={blue:['#b9ffff','#36dbe9'],orange:['#ffe2a6','#fb9833'],violet:['#eed3ff','#bb77f4'],neutral:['#fff3db','#bdd3dd']};
function layout(){W=canvas.clientWidth;H=canvas.clientHeight;portrait=H>W;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);const top=Math.max(portrait?103:H<400?52:72,document.querySelector('header').getBoundingClientRect().bottom+7),bottom=portrait?(equipped.length>1?117:82):H<400?67:82;field={x:14,y:top,w:W-28,h:Math.max(90,H-top-bottom)};}
function position(p){const x=portrait?1-p.y:p.x,y=portrait? p.x:p.y;return {x:field.x+field.w*(.5+(x-.5)*zoom)+pan.x,y:field.y+field.h*(.5+(y-.5)*zoom)+pan.y}}
function world(p){const x=(p.x-field.x-pan.x-field.w*.5)/(field.w*zoom)+.5,y=(p.y-field.y-pan.y-field.h*.5)/(field.h*zoom)+.5;return {x:clamp(portrait?y:x,.015,.985),y:clamp(portrait?1-x:y,.015,.985)}}
new ResizeObserver(layout).observe(canvas);layout();
// Reserve the real HUD geometry, including wrapped goals, mastery and safe areas.
// Observe size changes independently so labels never resize the world or its hit targets.
const labelBand={top:0,bottom:H},labelHeader=document.querySelector('header'),labelFooter=document.querySelector('footer');
function measureLabelBand(){
 labelBand.top=labelHeader.getBoundingClientRect().bottom+3;
 labelBand.bottom=labelFooter.getBoundingClientRect().top-3;
}
const labelObserver=new ResizeObserver(measureLabelBand);
for(const el of [canvas,labelHeader,labelFooter])labelObserver.observe(el);
measureLabelBand();

// Keep success in the live region and show a short check inside the pause button.
// Failures keep their original, persistent text and are never dismissed by this timer.
const saveMessage=$('save-status'),saveButton=$('pause');
let saveCheckTimer;
new MutationObserver(()=>{
 clearTimeout(saveCheckTimer);
 const success=!saveMessage.hidden&&!saveProblem&&saveMessage.textContent==='Battle saved.';
 saveMessage.classList.toggle('save-ok',success);
 saveButton.classList.toggle('save-ok',success);
 if(success)saveCheckTimer=setTimeout(()=>{
  if(!saveProblem&&saveMessage.classList.contains('save-ok'))saveMessage.hidden=true;
 },1250);
}).observe(saveMessage,{childList:true,attributeFilter:['hidden']});
let rng=9287;function random(){rng=(rng*1664525+1013904223)>>>0;return rng/4294967296}
const stars=Array.from({length:230},()=>({x:random(),y:random(),r:random()**3*1.8+.35,a:random()*.65+.2,p:random()*6.28}));
const turbulence=Array.from({length:13},()=>({x:random(),y:random(),r:random()*.31+.12,p:random()*6.28,c:random()}));
function circle(x,y,r,color,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
function glow(x,y,r,c){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c+'bb');g.addColorStop(.3,c+'48');g.addColorStop(1,c+'00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function starfield(t){ctx.clearRect(0,0,W,H);for(const s of stars){let a=s.a*(reduce?1:.75+.25*Math.sin(s.p+t*.6));circle(s.x*W,s.y*H,s.r,'#d5e8ff',a);if(s.r>1.75){ctx.strokeStyle='#d8d2ff55';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(s.x*W-4,s.y*H);ctx.lineTo(s.x*W+4,s.y*H);ctx.moveTo(s.x*W,s.y*H-4);ctx.lineTo(s.x*W,s.y*H+4);ctx.stroke()}}
ctx.globalCompositeOperation='screen';for(const s of turbulence){let a=reduce?0:t*.045, x=(s.x+.08*Math.sin(s.p+a))*W,y=(s.y+.06*Math.cos(s.p+a*.8))*H,r=s.r*Math.max(W,H);const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,s.c>.5?'#311b781b':'#22469b15');g.addColorStop(.5,s.c>.5?'#301b7808':'#22469b08');g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}ctx.globalCompositeOperation='source-over'}
function radius(s){return clamp(Math.min(field.w,field.h)*(b.sites.length>=14?.042:b.sites.length>=10?.048:b.sites.length>=7?.059:.078)*zoom,12,48)}
function outline(x,y,r,color,dash=[]){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.restore()}
function visualRadius(s){const r=radius(s);return Math.max(r,art.siteEnvelope?.({r,tier:s.development,skin:skins(s.owner)})||r)}
// Visual-only upgrades use monotonic real time rather than battle ticks, so
// speed and pause never affect the duration or the already-paid model upgrade.
// Nothing here is saved. Capture cancels instantly; reload draws the actual tier.
const UPGRADE_MOTION_MS=1450,upgradeMotion=new Map();
// All combat presentation is transient; model counts and hit geometry are never delayed.
// One bounded wave per actual arrival; repeated arrivals coexist without resetting time.
let arrivalMotion=[],clashMotion=[];
const combatClock=()=>performance.now();
function motionProgress(m,now=combatClock()){return clamp((now-m.started)/m.duration,0,1)}
function pruneCombat(now=combatClock()){
 arrivalMotion=arrivalMotion.filter(m=>motionProgress(m,now)<1);
 clashMotion=clashMotion.filter(m=>motionProgress(m,now)<1);
}
function settleCounts(ids){const chosen=new Set(ids);for(const m of arrivalMotion)if(chosen.has(m.site))m.countSettled=true}
function trackCombat(e){
 if(!['arrival','capture','clash'].includes(e.type))return;
 const now=combatClock();pruneCombat(now);
 if(e.type==='capture'){arrivalMotion=arrivalMotion.filter(m=>m.site!==e.site);return}
 if(e.type==='arrival'){
  if(!e.site||!Number.isFinite(e.incoming))return;
  const count=Math.max(1,Math.ceil(e.damage||e.reinforcement||e.shielded||1));
  const beats=Math.min(18,count),duration=reduce?180:(170+Math.min(350,beats*19))/Math.max(1,speed);
  arrivalMotion.push({...e,started:now,duration,beats,countSettled:reduce||selected.has(e.site)});
  if(arrivalMotion.length>96)arrivalMotion.splice(0,arrivalMotion.length-96);
 }else if(e.type==='clash'&&e.opponent){
  // Repeated contacts near each other coalesce to one short distinct pulse,
  // rather than spawning dozens of identical FX each simulation tick.
  const existing=clashMotion.find(m=>m.owner===e.owner&&m.opponent===e.opponent&&dist(m.pos,e.pos)<.024&&(reduce||now-m.started<130));if(existing){if(reduce)existing.started=now;return}
  clashMotion.push({...e,started:now,duration:reduce?150:410/Math.max(1,speed)});
  if(clashMotion.length>48)clashMotion.splice(0,clashMotion.length-48);
 }
}
function hitProgress(m,now){const u=motionProgress(m,now);return Math.min(1,Math.floor(u*(m.beats+2))/m.beats)}
function combatNumber(s,now=combatClock()){
 const actual=Math.floor(s.units);
 if(reduce||selected.has(s.id))return {actual,display:actual};
 let offset=0;
 for(const m of arrivalMotion){if(m.site!==s.id||m.captured||m.countSettled||m.defender!==s.owner)continue;const pending=1-hitProgress(m,now);offset+=(m.damage-m.reinforcement)*pending}
 const display=Math.max(0,Math.floor(s.units+offset+1e-9));
 return {actual,display};
}
function paintCombat(){
 const now=combatClock();pruneCombat(now);settleCounts(selected);
 for(const m of arrivalMotion){
  const s=b.site(m.site);if(!s)continue;const p=position(s),q=m.from?position(m.from):p,r=radius(s),a=Math.atan2(q.y-p.y,q.x-p.x)||0,u=motionProgress(m,now),c=ownerColors[m.owner][0],def=ownerColors[m.defender]?.[0]||'#e2efff';
  // Sequential incoming motes reach the visible planet surface. Their impacts
  // and flashes are directional, not a generic full-circle power ring.
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);ctx.lineCap='round';
  if(reduce){ctx.globalAlpha=.45;ctx.fillStyle=c;ctx.beginPath();ctx.arc(r*.9,0,2.6,0,6.283);ctx.fill();ctx.restore();continue}
  const lead=Math.max(15,r*.78),surface=Math.max(r*.88,visualRadius(s)*.81);
  for(let i=0;i<m.beats;i++){
   const phase=u*(m.beats+2)-i,lane=((i*7%9)-4)*r*.085;
   if(phase>=-1.7&&phase<1){
    const travel=clamp((phase+1.7)/2.7,0,1),x=surface+lead*(1-travel),y=lane*(1-travel*.45),alpha=Math.min(1,(phase+1.7)*.9);ctx.globalAlpha=alpha*.85;
    // Finish the flight with the exact skin's native animated unit, not a generic overlay.
    art.drawFleet({x,y,heading:Math.PI,units:1,id:m.fleet*37+i,owner:m.owner,skin:skins(m.owner),moving:true,t:real,reduce:false,zoom,width:W,height:H});
   }
   if(phase>=1&&phase<3.5){const fade=1-(phase-1)/2.5,x=surface,y=lane*.55;ctx.globalAlpha=fade*.82;ctx.fillStyle=m.damage?def:c;ctx.beginPath();ctx.arc(x,y,1.4+fade*r*.085,0,Math.PI*2);ctx.fill();ctx.strokeStyle=m.damage?c:'#e0ffff';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,2+(1-fade)*r*.36,-1.2,1.2);ctx.stroke()}
  }
  // On capture the authoritative new owner and survivor count are already shown.
  // A small outward old-faction ring of fading motes conveys the defeated force.
  if(m.captured&&m.damage>0){ctx.globalAlpha=.58*(1-u);ctx.fillStyle=def;for(let i=0;i<Math.min(9,m.beats);i++){const ang=i*2.39996,z=r*(.8+.45*u);ctx.beginPath();ctx.arc(Math.cos(ang)*z,Math.sin(ang)*z,1.6,0,6.283);ctx.fill()}}
  ctx.restore();
 }
 for(const m of clashMotion){
  const p=position(m.pos),q=position(m.from),z=position(m.to),u=motionProgress(m,now),fade=1-u,angle=Math.atan2(z.y-q.y,z.x-q.x)||0;
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);ctx.globalAlpha=reduce?.46:fade*.95;ctx.lineCap='round';
  // White collision seam and two opposing colored sprays. Unlike landings,
  // there is no planet ring and the pulse is perpendicular to the contact axis.
  const rad=reduce?7:7+u*12;ctx.strokeStyle='#f3fbff';ctx.lineWidth=reduce?1.2:1.8;ctx.beginPath();ctx.moveTo(0,-rad*.65);ctx.lineTo(0,rad*.65);ctx.moveTo(-rad*.38,0);ctx.lineTo(rad*.38,0);ctx.stroke();
  for(const [side,owner] of [[-1,m.owner],[1,m.opponent]]){const tint=ownerColors[owner][0];ctx.strokeStyle=tint;ctx.fillStyle=tint;for(let j=0;j<3;j++){const x=side*(3+(reduce?0:u*13)+j*1.6),y=(j-1)*(4+(reduce?0:u*9));ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x*.38,y*.38);ctx.lineTo(x,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y,1.25,0,6.283);ctx.fill()}}
  ctx.restore();
 }
}

subscribeMotion(value=>{reduce=value;living.setReduced?.(value);if(value){upgradeMotion.clear();arrivalMotion=[];clashMotion=[]}});
function sampleUpgrade(m,now){
 const linear=clamp((now-m.started)/UPGRADE_MOTION_MS,0,1),u=linear*linear*(3-2*linear),weights=m.weights.map((w,i)=>w*(1-u)+(i===m.to-1?u:0));
 return {linear,u,weights};
}
function trackUpgrade(e){
 if(e.type==='capture'){upgradeMotion.delete(e.site);return}
 if(e.type!=='upgrade'||reduce||!Number.isInteger(e.level)||e.level<2||e.level>5)return;
 const now=performance.now(),old=upgradeMotion.get(e.site),from=e.level-1;
 // Retarget from the currently visible mix, not from an abruptly swapped tier.
 const weights=old&&old.owner===e.owner&&old.to===from?sampleUpgrade(old,now).weights:Array.from({length:5},(_,i)=>i===from-1?1:0);
 upgradeMotion.set(e.site,{owner:e.owner,to:e.level,started:now,weights});
}
function upgradeVisual(s,now=performance.now()){
 const m=upgradeMotion.get(s.id);
 if(!m||reduce||m.owner!==s.owner||m.to!==s.development)return null;
 const sample=sampleUpgrade(m,now);
 return sample.linear<1?{...sample,to:m.to}:null;
}
// Match the existing renderer's extent curve; only the painted canvas is
// transformed (hits, labels, world positions and art envelopes stay unchanged).
function tierExtent(r,tier){return Math.min((Math.max(23,r+9)-1)/1.12,r*[.99,1.06,1.13,1.20,1.27][tier-1])}
function paintUpgrade(s,p,r,t,m){
 const skin=skins(s.owner),desired=m.weights.reduce((sum,w,i)=>sum+w*tierExtent(r,i+1),0),targetLimit=art.siteEnvelope({r,tier:s.development,skin}),[light,color]=ownerColors[s.owner];
 // Weighted existing authored skins, interpolating their physical extent, with
 // a soft local growth aura. Draw lower tiers first to preserve mature detail.
 for(let i=0;i<m.weights.length;i++){
  const w=m.weights[i],tier=i+1;if(w<.001)continue;
  const scale=Math.min(desired/tierExtent(r,tier),targetLimit/art.siteEnvelope({r,tier,skin}));
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale,scale);ctx.translate(-p.x,-p.y);ctx.globalAlpha=Math.sqrt(w);
  art.drawSite({x:p.x,y:p.y,r,owner:s.owner,skin,t,reduce,tier,cap:s.cap});ctx.restore();
 }
 // Short lapping growth light reinforces the morph without hiding the world or
 // introducing a target-sized ring. Uses faction palette, stays within envelope.
 const pulse=Math.sin(Math.PI*m.linear),a=desired*.92,outer=Math.min(targetLimit,a*1.16);
 ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=pulse*.48;
 const g=ctx.createRadialGradient(0,0,a*.2,0,0,outer);g.addColorStop(0,color+'00');g.addColorStop(.68,color+'17');g.addColorStop(.87,light+'8a');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,outer,0,Math.PI*2);ctx.fill();
 ctx.globalAlpha=pulse*.55;ctx.fillStyle=light;
 for(let i=0;i<7;i++){const angle=i*2.399963+s.x*5+m.linear*1.2,dist=a*(.65+.30*m.linear),size=Math.max(.75,r*.035)*(1+i%2*.45);ctx.beginPath();ctx.arc(Math.cos(angle)*dist,Math.sin(angle)*dist,size,0,Math.PI*2);ctx.fill()}
 ctx.restore();
}
function renderSite(s,t){const p=position(s),r=radius(s),motion=upgradeVisual(s);if(motion)paintUpgrade(s,p,r,t,motion);else{upgradeMotion.delete(s.id);art.drawSite({x:p.x,y:p.y,r,owner:s.owner,skin:skins(s.owner),t,reduce,tier:s.development,cap:s.cap})}if(markedTrialWorld===s.id&&!b.trialStatus().complete)outline(p.x,p.y,Math.max(r+11,visualRadius(s)+8),'#ffe6a2',[2,5]);if(selected.has(s.id))outline(p.x,p.y,Math.max(r+6,visualRadius(s)+3),'#e3ffff');if(powerTarget&&POWER_DEFS[powerTarget].target==='site'&&eligible(s.owner,POWER_DEFS[powerTarget]))outline(p.x,p.y,Math.max(r+9,visualRadius(s)+5),POWER_DEFS[powerTarget].color,[4,5]);}
let labelSites=[];
function labels(){
 const used=[],objects=labelSites=b.sites.map(s=>({...position(s),r:visualRadius(s)}));
 for(const group of fleetStacks)objects.push({...group.center,r:18});
 // Leave a lone survivor's count visible beside a captured world as well.
 for(const f of b.fleets)if(f.owner==='blue'&&!f.moving){
  const p=position(f);objects.push({x:p.x,y:p.y+12,r:21});
 }
 for(const [i,s] of b.sites.entries()){
 const p=objects[i],r=p.r;
 if(p.x+r<0||p.x-r>W||p.y+r<labelBand.top||p.y-r>labelBand.bottom)continue;
 const num=combatNumber(s),counting=num.actual!==num.display,sz=clamp(radius(s)*.58,counting?10:12,counting?15:21),text=counting?num.display+'→'+num.actual:String(num.actual),tier=s.cap>1?s.development+'/'+s.cap:'';ctx.font='700 '+sz+'px system-ui';let tw=ctx.measureText(text).width+14,th=sz+6;if(tier){ctx.font='600 10px system-ui';tw+=ctx.measureText(tier).width+10;}const candidates=[[p.x,p.y+r+th*.6],[p.x,p.y-r-th*.65],[p.x+r+tw*.6,p.y],[p.x-r-tw*.6,p.y]],choices=candidates.map(([x,y])=>({x:clamp(x,tw/2+3,W-tw/2-3),y:clamp(y,labelBand.top+th/2,labelBand.bottom-th/2)}));let best=choices.find(q=>!used.some(v=>Math.abs(q.x-v.x)<(tw+v.w)/2+3&&Math.abs(q.y-v.y)<(th+v.h)/2+3)&&!objects.some(v=>Math.abs(q.x-v.x)<tw/2+v.r&&Math.abs(q.y-v.y)<th/2+v.r-3))??choices[0];used.push({...best,w:tw,h:th});ctx.fillStyle='#07162bea';ctx.strokeStyle=ownerColors[s.owner][1]+'88';ctx.lineWidth=.8;ctx.beginPath();ctx.roundRect(best.x-tw/2,best.y-th/2,tw,th,7);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font='700 '+sz+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,best.x-(tier?12:0),best.y);if(tier){ctx.font='600 10px system-ui';ctx.fillStyle=ownerColors[s.owner][0];ctx.fillText(tier,best.x+tw/2-13,best.y)}}siteLabelRects=used}
function orbitalInfo(f){for(const field of b.fields)if(field.kind==='orbital'&&field.until>b.tick){const orbit=field.orbiters?.find(x=>x.id===f.id);if(orbit)return{field,direction:orbit.direction}}return null}
function concealedHostile(f){return f.owner!=='blue'&&!!b.isConcealed?.(f)}
function fleetStatus(f){const frozen=b.fields.some(z=>z.kind==='stasis'&&z.owner!==f.owner&&z.until>b.tick&&dist(f,z)<z.r);return frozen?'FROZEN':orbitalInfo(f)?'ORBITING':!f.moving?(f.gravityParked||f.disoriented?'ADRIFT':'PARKED'):''}
function statusLabel(p,text,color){ctx.save();ctx.font='700 9px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';const w=ctx.measureText(text).width+10;ctx.fillStyle='#081226df';ctx.beginPath();ctx.roundRect(p.x-w/2,p.y-13,w,13,5);ctx.fill();ctx.fillStyle=color;ctx.fillText(text,p.x,p.y-2);ctx.restore();return{x:p.x,y:p.y-6.5,w,h:13}}
function ghostFleet(f,p,t){const color=ownerColors[f.owner][0],r=clamp(12*Math.sqrt(zoom),11,19),phase=reduce?0:t;ctx.save();const aura=ctx.createRadialGradient(p.x,p.y,1,p.x,p.y,r*1.8);aura.addColorStop(0,color+'31');aura.addColorStop(.57,'#9ca9e62b');aura.addColorStop(1,'#778bd500');ctx.fillStyle=aura;ctx.beginPath();ctx.arc(p.x,p.y,r*1.8,0,6.283);ctx.fill();ctx.strokeStyle=color+'a8';ctx.lineWidth=1.4;ctx.setLineDash([2,5]);ctx.beginPath();ctx.arc(p.x,p.y,r+3,0,6.283);ctx.stroke();ctx.setLineDash([]);for(let i=0;i<12;i++){const a=i*2.399963+(reduce?0:.2*Math.sin(phase*.6+i)),d=r*.82*Math.sqrt((i+.5)/12),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;ctx.fillStyle=i%3===0?color+'a0':color+'58';ctx.beginPath();ctx.ellipse(x,y,3.3,1.7,a,0,6.283);ctx.fill()}ctx.restore();return r+4}
function orbitTrail(f,info,p,t){const z=info.field,a=Math.atan2(f.y-z.y,f.x-z.x),d=Math.hypot(f.x-z.x,f.y-z.y),dir=info.direction||1,color=POWER_DEFS.orbital.color;ctx.save();ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=11;ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<=16;i++){const ang=a-dir*.8*(1-i/16),q=position({x:z.x+Math.cos(ang)*d,y:z.y+Math.sin(ang)*d});if(i)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y)}ctx.stroke();ctx.restore();const ahead=position({x:z.x+Math.cos(a+dir*.1)*d,y:z.y+Math.sin(a+dir*.1)*d});return Math.atan2(ahead.y-p.y,ahead.x-p.x)}
function hiveBoosted(f){return !!(f.moving&&f.units>0&&b.zoneViews().some(z=>z.kind==='hive'&&z.active&&dist(f,z)<z.r)&&b.fleets.some(q=>q!==f&&q.owner===f.owner&&q.moving&&q.units>0&&dist(q,f)<.12))}
function hiveWake(p,heading,owner,t){const color=ownerColors[owner][0],phase=reduce?0:t;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(heading);ctx.shadowColor='#ffe5a8';ctx.shadowBlur=10;for(let i=0;i<2;i++){const x=-14-i*9+(reduce?0:Math.sin(phase*4+i)*2),g=ctx.createLinearGradient(x-9,0,x+6,0);g.addColorStop(0,'#ffe5a800');g.addColorStop(.7,color+'a0');g.addColorStop(1,'#fff0b7');ctx.strokeStyle=g;ctx.lineCap='round';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x-5,-4);ctx.quadraticCurveTo(x+3,0,x-5,4);ctx.stroke()}ctx.restore()}
// A stack belongs to the view only. Staging snaps to an exact world point.
// Never fuse the underlying fleets (Hive, Blink and zone effects use their IDs).
let fleetStacks=[];
function renderFleets(t){
 const groups=new Map(),membership=new Map();
 for(const f of b.fleets){
  if(f.owner!=='blue'||f.units<=0)continue;
  const key=f.x+','+f.y;
  let group=groups.get(key);
  if(!group){group={members:[],ids:[],center:position(f)};groups.set(key,group)}
  group.members.push(f);group.ids.push(f.id);membership.set(f.id,group);
 }
 fleetStacks=[...groups.values()].filter(g=>g.ids.length>1);
 for(const f of b.fleets)renderFleet(f,t,membership.get(f.id));
}
function stackBadges(){
 if(!fleetStacks.length)return;
 ctx.save();ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const worlds=b.sites.map(s=>({...position(s),r:Math.max(23,radius(s)+9)}));
 const {top,bottom}=labelBand;
 for(const g of fleetStacks){
  const {x,y}=g.center;
  if(x<0||x>W||y<0||y>H)continue;
  const chosen=g.members.filter(f=>selectedFleets.has(f.id));
  const sum=fs=>Math.floor(fs.reduce((n,f)=>n+f.units,0));
  const total=sum(g.members),partial=chosen.length&&chosen.length<g.ids.length;
  g.label=(partial?sum(chosen)+'/':'')+total+' · '+g.ids.length+' fleets';
  const w=Math.ceil(ctx.measureText(g.label).width)+14,h=21;
  const options=[[0,26],[0,-26],[w/2+16,0],[-w/2-16,0],[0,48],[0,-48],[w/2+17,27],[-w/2-17,27],[w/2+17,-27],[-w/2-17,-27],[0,0]].map(([dx,dy])=>({
   x:clamp(x+dx,w/2+3,W-w/2-3),y:clamp(y+dy,top+h/2,bottom-h/2),w,h
  }));
  const clear=q=>worlds.every(s=>Math.hypot(Math.max(0,Math.abs(q.x-s.x)-w/2),Math.max(0,Math.abs(q.y-s.y)-h/2))>s.r);
  const rect=options.find(q=>clear(q)&&!siteLabelRects.some(r=>Math.abs(q.x-r.x)<(w+r.w)/2+2&&Math.abs(q.y-r.y)<(h+r.h)/2+2))
   ||options.find(clear)||options[0];
  g.badge=rect;siteLabelRects.push(rect);
  ctx.fillStyle=chosen.length?'#0a485c':'#07162bf5';ctx.strokeStyle=chosen.length?'#9dffff':'#579caf';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(rect.x-w/2,rect.y-h/2,w,h,7);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f3ffff';ctx.fillText(g.label,rect.x,rect.y);
 }
 ctx.restore();
}
function stackBadgeAt(p){
 return fleetStacks.findLast(g=>g.badge&&Math.abs(p.x-g.badge.x)<=g.badge.w/2&&Math.abs(p.y-g.badge.y)<=g.badge.h/2);
}
function fleetIdsAt(f){return f?(fleetStacks.find(g=>g.ids.includes(f.id))?.ids||[f.id]):null}
function renderFleet(f,t,group){const p=position(f),z=position(b.destination(f)),status=fleetStatus(f),concealed=concealedHostile(f),orbit=orbitalInfo(f);let heading=Math.atan2(z.y-p.y,z.x-p.x);if(orbit)heading=orbitTrail(f,orbit,p,t);if(hiveBoosted(f))hiveWake(p,heading,f.owner,t);
let ring;if(concealed){ring=ghostFleet(f,p,t)}else{const observed=b.observedUnits?.(f,'blue')??f.units;art.drawFleet({x:p.x,y:p.y,heading,units:observed,id:f.id,owner:f.owner,skin:skins(f.owner),moving:f.moving,t,reduce:reduce||status==='FROZEN',zoom,width:W,height:H});ring=Math.max(13,Math.min(27,Math.sqrt(observed)*3.8))}
// Pausing stops the protection clock, even after the short cast effect fades.
if(!concealed&&f.phaseUntil>b.tick){
 const a=ring+4;
 ctx.save();ctx.lineCap='round';ctx.beginPath();
 for(const angle of [0,Math.PI]){
  ctx.moveTo(p.x+a*Math.cos(angle-.78),p.y+a*Math.sin(angle-.78));
  ctx.arc(p.x,p.y,a,angle-.78,angle+.78);
 }
 ctx.lineWidth=4;ctx.strokeStyle='#160e36';ctx.stroke();
 ctx.lineWidth=2;ctx.strokeStyle=POWER_DEFS.shadow.color;ctx.stroke();ctx.restore();
}
if(concealed||selectedFleets.has(f.id)||!f.moving||status==='FROZEN'||status==='ORBITING'){outline(p.x,p.y,ring,ownerColors[f.owner][0]+'af',[4,4]);if(!group||group.ids.length===1){const count=concealed?'?':String(Math.floor(f.units));ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle='#fff';ctx.strokeStyle='#07162bef';ctx.lineWidth=3;ctx.strokeText(count,p.x,p.y+18);ctx.fillText(count,p.x,p.y+18)}}
if(concealed){outline(p.x,p.y,ring+4,'#b0bce9a0',[1,6]);statusLabel({x:p.x,y:p.y-ring-3},status&&status!=='PARKED'?'VEILED · '+status:'VEILED',ownerColors[f.owner][0])}
else if(status==='FROZEN'){outline(p.x,p.y,ring+4,'#a7eaff',[2,3]);statusLabel({x:p.x,y:p.y-ring-3},status,'#b8f5ff')}
else if(status==='ADRIFT'){outline(p.x,p.y,ring+4,'#d493ff',[7,6]);statusLabel({x:p.x,y:p.y-ring-3},status,'#e5c5ff')}
else if(status==='ORBITING'){outline(p.x,p.y,ring+4,POWER_DEFS.orbital.color,[9,4]);statusLabel({x:p.x,y:p.y-ring-3},status,POWER_DEFS.orbital.color)}
else if(status==='PARKED'&&f.owner==='blue'&&selectedFleets.has(f.id)&&(!group||group.ids.length===1))statusLabel({x:p.x,y:p.y-ring-3},status,'#a9ffff')
if(!concealed&&f.owner==='blue'&&b.isConcealed?.(f))outline(p.x,p.y,ring+5,'#b0bce980',[1,6])}
function chronoLabels(){for(const f of b.fields){if(f.kind!=='chronosurge'||typeof f.charge!=='boolean'||!f.site)continue;const site=b.site(f.site);if(!site)continue;const p=position(site),r=radius(site),text=f.charge?'CHRONO CHARGED':'CHRONO SPENT',color=f.charge?POWER_DEFS.chronosurge.color:'#9cafbb';ctx.font='700 9px system-ui';const w=ctx.measureText(text).width+10,h=13,header=document.querySelector('header').getBoundingClientRect(),footer=document.querySelector('footer').getBoundingClientRect(),blockers=[...siteLabelRects];for(const id of ['save-status','notice']){const el=$(id);if(!el.hidden&&el.textContent){const b=el.getBoundingClientRect();if(b.width&&b.height)blockers.push({x:b.left+b.width/2,y:b.top+b.height/2,w:b.width+4,h:b.height+4})}}const c=[{x:p.x,y:p.y-r-8},{x:p.x+r+w/2+7,y:p.y+6},{x:p.x-r-w/2-7,y:p.y+6},{x:p.x,y:p.y+r+36}].map(q=>({x:clamp(q.x,w/2+3,W-w/2-3),y:clamp(q.y,header.bottom+h+2,footer.top-3)}));const sites=b.sites.map(z=>({...position(z),r:radius(z)+2}));const free=q=>!blockers.some(z=>Math.abs(q.x-z.x)<(w+z.w)/2+2&&Math.abs(q.y-h/2-z.y)<(h+z.h)/2+2)&&!sites.some(z=>Math.hypot(Math.max(0,Math.abs(q.x-z.x)-w/2),Math.max(0,Math.abs(q.y-h/2-z.y)-h/2))<z.r);siteLabelRects.push(statusLabel(c.find(free)??c[0],text,color))}}


function event(e){trackCombat(e);const subtype=e.subtype||e.effect||e.kind||e.type;
if(e.type==='spore'){fx.push({pos:e.pos,t:real,type:'spore',id:'mycelium',owner:e.owner,receivers:e.receivers,amount:e.amount,remaining:e.remaining,zone:e.zone,cooldownUntil:e.cooldownUntil});notice((e.owner==='blue'?'Spore bloom':'Rival spore bloom')+' · +'+Number(e.amount.toFixed(1))+' units');return}
if(subtype==='arc-link'){fx.push({pos:e.pos??e.to,from:e.from,to:e.to,t:real,owner:e.owner,type:'arc-link',id:'arc',amount:e.amount,hop:e.hop,affectedOwner:e.affectedOwner});return}
if(subtype==='chrono-borrow'){fx.push({pos:e.pos,t:real,owner:e.owner,type:'chrono-borrow',id:'chronosurge',amount:e.amount,cooldown:e.cooldown,borrowedPower:e.borrowedPower});notice((e.owner==='blue'?'Chrono charged cast: ':'Rival Chrono: ')+(POWER_DEFS[e.borrowedPower]?.title||e.borrowedPower)+' cooldown halved.');return}
if(subtype==='orbit-lock'||subtype==='orbit-release'){fx.push({pos:e.pos??e.from,from:e.from,to:e.to,center:e.center,radius:e.radius,direction:e.direction,t:real,owner:e.owner,type:subtype,id:'orbital'});if(subtype==='orbit-lock')notice(e.affectedOwner==='blue'?'Your fleet is locked in orbit.':e.owner==='blue'?'Orbital Lens caught a rival fleet.':'Rival Orbital Lens activated.');else if(e.affectedOwner==='blue')notice('Orbit released. Your fleet resumed its route.');return}

if(subtype==='riptide-redirect'||subtype==='tidewall-redirect'){fx.push({pos:e.pos??e.from,to:e.to,t:real,owner:e.owner,type:'redirect',id:'tidewall'});notice(e.affectedOwner==='blue'?'Your fleet was swept onto a new route.':e.owner==='blue'?'Riptide diverted a rival to another world.':'Riptide diverted a fleet.');return}
if(subtype==='gravity-park'||subtype==='gravity-adrift'){fx.push({pos:e.pos??e.from,t:real,owner:e.owner,type:'gravity-park',id:'gravity'});notice(e.affectedOwner==='blue'?'Your fleet is adrift. Select it and send a new order.':e.owner==='blue'?'Gravity left a rival fleet adrift.':'Gravity left a fleet adrift.');return}
if(subtype==='time-resume'||subtype==='stasis-resume'){fx.push({pos:e.pos??e.from,t:real,owner:e.owner,type:'time-resume',id:'stasis'});if(e.affectedOwner==='blue')notice('Time Fold ended. Your fleet resumed its route.');return}
if(e.type==='upgrade'||e.type==='capture'){trackUpgrade(e);if(e.type==='capture')fx.push({pos:e.pos,t:real,owner:e.owner,type:e.type});if(e.owner==='blue'){notice(e.type==='upgrade'?'World upgraded!':'World captured!');playCue(e.type==='capture'?'capture':'upgrade')}else if(e.type==='capture'&&e.oldOwner==='blue')playCue('lost')}else if(e.type==='power'||e.type==='blink'||POWER_DEFS[e.type]){const id=e.power||e.kind||e.type,d=POWER_DEFS[id];fx.push({pos:e.pos??e.from??e.to,to:e.to,from:e.from,t:real,owner:e.owner,type:'power',id});const combo=fx.some(f=>f.type==='chrono-borrow'&&f.owner===e.owner&&f.borrowedPower===id&&real-f.t<.1);if(!combo){if(e.owner==='blue')notice(d?.title||id);else if(['arc','chronosurge','veil','orbital'].includes(id))notice('Rival '+(d?.title||id))}}else if(e.type==='clash'||e.type==='arrival'){if(e.type==='arrival'&&e.owner==='blue')playCue('arrival')}}

function radial(p,r,color,n,variant,t){ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=color;ctx.lineWidth=1.7;for(let i=0;i<n;i++){const a=i*6.283/n+t;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.27,Math.sin(a)*r*.27);if(variant===0){ctx.quadraticCurveTo(Math.cos(a+.5)*r*.75,Math.sin(a+.5)*r*.75,Math.cos(a+1)*r,Math.sin(a+1)*r)}else if(variant===1){ctx.lineTo(Math.cos(a+.2)*r*.65,Math.sin(a+.2)*r*.65);ctx.lineTo(Math.cos(a-.1)*r,Math.sin(a-.1)*r)}else{ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.stroke()}ctx.restore()}
function powerVisual(id,p,r,t){const d=POWER_DEFS[id],color=d?.color||'#d7eaff';ctx.save();ctx.shadowColor=color;ctx.shadowBlur=8;ctx.strokeStyle=color;ctx.lineWidth=1.7;const ring=(radius,dash=[])=>outline(p.x,p.y,Math.max(1,radius),color,dash);const arc=(radius,start,end)=>{ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1,radius),start,end);ctx.stroke()};switch(id){
case 'blink':ring(r*.75);ring(r*.9,[3,7]);radial(p,r,color,4,2,t);break;
case 'recall':for(let i=0;i<3;i++)arc(r*(.35+i*.25),t+i*.8,t+i*.8+4);radial(p,r,color,5,0,-t);break;
case 'rift':ctx.translate(p.x,p.y);ctx.rotate(t*.25);ctx.beginPath();ctx.ellipse(0,0,r*.3,r,0,0,6.283);ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,r*.18,r*.8,0,0,6.283);ctx.stroke();break;
case 'gravity':radial(p,r,color,9,0,-t);ring(r,[3,6]);ring(r*.28,[2,6]);break;
case 'orbital':ring(r,[5,7]);for(let i=0;i<2;i++){const a=t*.5+i*Math.PI;arc(r*.8,a,a+2.35);const e=a+2.35,x=p.x+Math.cos(e)*r*.8,y=p.y+Math.sin(e)*r*.8,heading=e+Math.PI/2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-8*Math.cos(heading-.6),y-8*Math.sin(heading-.6));ctx.moveTo(x,y);ctx.lineTo(x-8*Math.cos(heading+.6),y-8*Math.sin(heading+.6));ctx.stroke()}ring(r*.16);break;
case 'singularity':glow(p.x,p.y,r,color);circle(p.x,p.y,r*.2,'#170923',.9);radial(p,r,color,12,0,-t);break;
case 'stasis':ring(r,[2,6]);radial(p,r,color,12,2,0);arc(r*.46,0,Math.PI*1.5);ctx.beginPath();ctx.moveTo(p.x,p.y-r*.26);ctx.lineTo(p.x,p.y);ctx.lineTo(p.x+r*.22,p.y+r*.12);ctx.stroke();break;
case 'chronosurge':ring(r*.87);for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*r*.68,p.y+Math.sin(a)*r*.68);ctx.lineTo(p.x+Math.cos(a)*r*.85,p.y+Math.sin(a)*r*.85);ctx.stroke()}ctx.beginPath();ctx.moveTo(p.x+r*.1,p.y-r*.55);ctx.lineTo(p.x-r*.18,p.y+r*.03);ctx.lineTo(p.x+r*.1,p.y+r*.03);ctx.lineTo(p.x-r*.16,p.y+r*.53);ctx.stroke();break;
case 'flare':radial(p,r,color,13,2,t*.2);ring(r*.65);glow(p.x,p.y,r,color);break;
case 'corona':radial(p,r,color,6,1,0);ring(r*.75);ring(r*.91,[7,5]);break;
case 'heliostat':radial(p,r,color,16,2,t);ring(r*.43);ring(r*.65);break;
case 'harvest':radial(p,r,color,5,0,t);ring(r*.44);break;
case 'arc':radial(p,r,color,6,1,t);ring(r,[1,9]);ring(r*.45,[3,7]);break;
case 'veil':{const g=ctx.createRadialGradient(p.x,p.y,r*.15,p.x,p.y,r);g.addColorStop(0,'#6e6fbd14');g.addColorStop(.75,color+'24');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r,0,6.283);ctx.fill();for(let i=0;i<3;i++)arc(r*(.48+i*.18),-t*.4+i*1.8,-t*.4+i*1.8+3);ring(r,[1,7]);break}
case 'shadow':arc(r*.75,t,t+Math.PI);arc(r*.52,t+Math.PI,t+6.28);break;
case 'mass-eject':radial(p,r,color,8,1,t);arc(r*.55,0,5);break;
case 'surge':radial(p,r,color,8,0,-t);ring(r*.6,[12,9]);break;
case 'tidewall':for(let i=0;i<4;i++)arc(r*(.25+i*.23),t+i*.5,t+i*.5+Math.PI*1.3);radial(p,r,color,7,0,t);break;
case 'undertow':radial(p,r,color,9,0,-2*t);ring(r*.82,[5,9]);break;
default:ring(r);break}ctx.restore()}
function routeArrow(p,q,color){const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,bias=Math.min(34,len*.15),cx=(p.x+q.x)/2-dy/len*bias,cy=(p.y+q.y)/2+dx/len*bias;ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=8;ctx.lineWidth=2.5;ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(cx,cy,q.x,q.y);ctx.stroke();ctx.setLineDash([]);const angle=Math.atan2(q.y-cy,q.x-cx);ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x-12*Math.cos(angle-.48),q.y-12*Math.sin(angle-.48));ctx.lineTo(q.x-12*Math.cos(angle+.48),q.y-12*Math.sin(angle+.48));ctx.closePath();ctx.fill();ctx.restore()}
function lightning(p,q,color,hop=1,preview=false){const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,n=Math.max(5,Math.min(14,Math.round(len/13))),nx=-dy/len,ny=dx/len,points=[p];for(let i=1;i<n;i++){const t=i/n,wave=Math.sin(i*8.936+hop*4.1+(reduce?0:Math.floor(real*18)*.65))*Math.min(12,len*.12)*Math.sin(Math.PI*t);points.push({x:p.x+dx*t+nx*wave,y:p.y+dy*t+ny*wave})}points.push(q);ctx.save();const trace=()=>{ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(const a of points.slice(1))ctx.lineTo(a.x,a.y);ctx.stroke()};ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=preview?4:18;ctx.lineWidth=preview?1.5:7-hop;ctx.globalAlpha=preview?.65:ctx.globalAlpha;ctx.setLineDash(preview?[4,5]:[]);trace();ctx.setLineDash([]);ctx.shadowBlur=0;ctx.strokeStyle=preview?color:'#fff5fc';ctx.lineWidth=preview?.7:Math.max(1.2,3.2-hop*.45);trace();if(!preview){for(let i=1;i<points.length-1;i+=2){const a=points[i];ctx.fillStyle=color;ctx.beginPath();ctx.arc(a.x,a.y,1.8,0,6.283);ctx.fill()}}ctx.restore()}
function chronoBeacon(field){const site=field.site?b.site(field.site):null;if(!site)return false;const p=position(site),r=radius(site)+9,color=field.charge?POWER_DEFS.chronosurge.color:'#8fa9ba';ctx.save();ctx.globalAlpha=field.charge?.86:.35;ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=field.charge?14:2;ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,r,0,6.283);ctx.stroke();if(field.charge){for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*r*.87,p.y+Math.sin(a)*r*.87);ctx.lineTo(p.x+Math.cos(a)*r*1.04,p.y+Math.sin(a)*r*1.04);ctx.stroke()}const a=reduce?0:real*1.5;ctx.beginPath();ctx.arc(p.x,p.y,r+4,a,a+Math.PI*.75);ctx.stroke()}else outline(p.x,p.y,r+4,color,[3,6]);ctx.restore();return true}
function effectLife(f){return f.type==='spore'?2.2:f.type==='spark'?.45:f.type==='redirect'?2.5:f.type==='gravity-park'?2.05:f.type==='arc-link'?1.05:f.type==='chrono-borrow'?2.1:f.type==='orbit-release'?1.8:1.4}
function effects(){fx=fx.filter(f=>real-f.t<effectLife(f));for(const f of fx){if(!f.pos)continue;const p=position(f.pos),a=1-(real-f.t)/effectLife(f),r=(1-a)*65+8;ctx.save();ctx.globalAlpha=a;
if(f.type==='spore'){const color=f.owner==='blue'?'#aaffd3':ownerColors[f.owner]?.[0]||'#ffd6b5',age=1-a;glow(p.x,p.y,12+age*45,color);for(const receiver of f.receivers||[]){const q=position(receiver),dx=q.x-p.x,dy=q.y-p.y,steps=16;for(let i=0;i<steps;i++){const u=age-i*.021;if(u<0||u>1)continue;const bend=Math.sin(u*Math.PI)*Math.min(18,Math.hypot(dx,dy)*.12),l=Math.hypot(dx,dy)||1,x=p.x+dx*u-dy/l*bend,y=p.y+dy*u+dx/l*bend;glow(x,y,4+(1-i/steps)*6,color);circle(x,y,1.1+(1-i/steps)*2,color)}if(age>.36){glow(q.x,q.y,18+(age-.36)*18,color);statusLabel({x:q.x,y:q.y-24},'+'+Number(receiver.amount.toFixed(1)),color)}}}
else if(f.type==='arc-link'){const color=POWER_DEFS.arc.color,from=position(f.from??f.pos),to=position(f.to??f.pos);lightning(from,to,color,f.hop||1);outline(to.x,to.y,8+(1-a)*24,color,[2,4]);statusLabel({x:to.x,y:to.y-17},'−'+Number((f.amount||0).toFixed(1)),color)}
else if(f.type==='chrono-borrow'){const color=POWER_DEFS.chronosurge.color;powerVisual('chronosurge',p,Math.max(17,r*.7),real*3);statusLabel({x:p.x,y:p.y-23},'−'+Number((f.amount||0).toFixed(1))+'s COOLDOWN',color)}
else if(f.type==='orbit-lock'){const color=POWER_DEFS.orbital.color;outline(p.x,p.y,18+(1-a)*16,color,[9,4])}
else if(f.type==='orbit-release'){const color=POWER_DEFS.orbital.color;outline(p.x,p.y,13+(1-a)*23,color,[1,6]);if(f.to&&dist(f.pos,f.to)>.015)routeArrow(p,position(f.to),color);statusLabel({x:p.x,y:p.y-17},'ROUTE RESUMED',color)}
else if(f.type==='redirect'){const color=POWER_DEFS.tidewall.color;powerVisual('tidewall',p,Math.max(12,r*.58),real*3);if(f.to){const q=position(f.to);routeArrow(p,q,color);outline(q.x,q.y,17+(1-a)*14,color,[5,5]);statusLabel({x:q.x,y:q.y-20},'NEW ROUTE',color)}}
else if(f.type==='gravity-park'){const color=POWER_DEFS.gravity.color;powerVisual('gravity',p,Math.max(14,r*.55),real*2);outline(p.x,p.y,18+(1-a)*15,color,[5,8]);statusLabel({x:p.x,y:p.y-20},'ADRIFT',color)}
else if(f.type==='time-resume'){const color=POWER_DEFS.stasis.color;outline(p.x,p.y,10+(1-a)*32,color,[1,5]);statusLabel({x:p.x,y:p.y-16},'RESUMED',color)}
else if(f.type==='power'){powerVisual(f.id,p,r,real*3);if(f.to){const q=position(f.to);powerVisual(f.id,q,r,real*3);ctx.strokeStyle=POWER_DEFS[f.id]?.color||'#dff';ctx.setLineDash([7,5]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke()}}else {outline(p.x,p.y,r,ownerColors[f.owner]?.[0]||'#fff');if(f.type==='upgrade')radial(p,r,'#ffe2a3',7,2,0)}ctx.restore()}}
const specialAim=new Set(['tidewall','gravity','stasis','arc','orbital','veil']);
const powerGuidance={blink:'Tap a moving fleet · tap Blink again to cancel.',tidewall:'Riptide: aim beside a rival fleet; release to divert.',gravity:'Gravity: pull rivals in; affected fleets end adrift.',stasis:'Time Fold: freeze, then resume the same route.',arc:'Plasma Arc: aim at rivals; lightning chains up to three.',chronosurge:'Chrono: tap a friendly world. Next other power has half cooldown.',veil:'Veil: cover your fleets; rivals cannot see their strength.',orbital:'Orbital Lens: catch rivals in orbit; they resume their route afterward.'};
function targetPreview(){if(gesture?.kind!=='power'||!specialAim.has(powerTarget))return;const id=powerTarget,d=POWER_DEFS[id],p=world(gesture.now),screen=position(p),rx=d.radius*field.w*zoom,ry=d.radius*field.h*zoom;ctx.save();ctx.strokeStyle=d.color;ctx.fillStyle=d.color+'16';ctx.lineWidth=1.6;ctx.setLineDash([5,7]);ctx.beginPath();ctx.ellipse(screen.x,screen.y,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);
if(id==='arc'){let from=screen;for(const [i,target] of (b.arcTargets?.(p,'blue')||[]).entries()){const to=position(target);lightning(from,to,d.color,i+1,true);outline(to.x,to.y,18,d.color,[4,4]);from=to}}
else{const applicable=b.fleets.filter(f=>(id==='veil'?f.owner==='blue':f.owner!=='blue'&&f.moving)&&dist(f,p)<d.radius);for(const f of applicable){const q=position(f);outline(q.x,q.y,18,d.color,[4,4]);if(id==='tidewall'){const target=b.riptideTarget?.(f,p);if(target){const site=typeof target==='string'?b.site(target):target.site?b.site(target.site):target;if(site)routeArrow(q,position(site),d.color)}}}}ctx.restore()}


function notice(msg){$('notice').textContent=msg;noticeUntil=real+3.3}
const zoneNames={current:'Current',thorn:'Thorns',hive:'Hive',mucus:'Culture',prism:'Prism',storm:'Ion storm',migration:'Migration',rift:'Rift',mycelium:'Colony'};
const zoneColors={current:'#8df7f4',thorn:'#a7ee92',hive:'#eec67c',mucus:'#aeedbd',prism:'#b0cbff',storm:'#ff97d9',migration:'#ffbd8d',rift:'#d5b2ff',mycelium:'#e8b7ff'};
const riftPairKeys=[...new Set((level.zones||[]).filter(z=>z.kind==='rift').map(z=>[z.id,z.pair].sort().join('|')))].sort();
function riftMarker(z){const index=Math.max(0,riftPairKeys.indexOf([z.id,z.pair].sort().join('|')));return{symbol:['I','II','III'][index]||String(index+1),color:['#d5b2ff','#79e7f5','#ffe1a7'][index]||'#d5b2ff'}}
let riftLabelQueue=[],colonyLabelQueue=[];
// Test the original four anchors first, then the zone's shoulders and interior.
// Never fall back to an occupied anchor or pin offscreen terrain to the controls.
function terrainLabel(zone,text,color,rift){
 const {p,rx,ry}=zone, w=ctx.measureText(text).width+(rift?6:8),h=rift?14:15;
 const top=labelBand.top+h/2,bottom=labelBand.bottom-h/2,left=w/2+3,right=W-left;
 if(top>bottom||left>right||p.x+rx<0||p.x-rx>W||p.y+ry<labelBand.top||p.y-ry>labelBand.bottom)return;
 const place=(px,py)=>{
  const x=clamp(px,left,right),y=clamp(py,top,bottom);
  for(const v of siteLabelRects)if(Math.abs(x-v.x)<(w+v.w)/2+2&&Math.abs(y-v.y)<(h+v.h)/2+2)return false;
  for(const s of labelSites){
   const dx=Math.max(0,Math.abs(x-s.x)-w/2),dy=Math.max(0,Math.abs(y-s.y)-h/2);
   if(dx*dx+dy*dy<(s.r+2)**2)return false;
  }
  ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);
  siteLabelRects.push({x,y,w,h});return true;
 };
 const dy=ry+(rift?8:7),dx=rx+w/2+3;
 if(place(p.x,p.y-dy)||place(p.x,p.y+dy)||place(p.x-dx,p.y)||place(p.x+dx,p.y))return;
 for(const offset of [0,-h/2,h/2,-ry/2,ry/2,-ry*.8,ry*.8])for(const x of [0,-.25,.25,-.5,.5,-.75,.75,-1,1]){
  if(place(p.x+dx*x,p.y+offset))return;
 }
}
function paintTerrainLabels(queue,rift){
 if(!queue.length)return;
 ctx.save();ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#0a1021';ctx.lineWidth=3;
 for(const z of queue)terrainLabel(z,rift?'Rift '+z.marker.symbol:z.text,rift?z.marker.color:z.color,rift);
 ctx.restore();
}
function renderRiftLabels(){paintTerrainLabels(riftLabelQueue,true)}
function renderColonyLabels(){paintTerrainLabels(colonyLabelQueue,false)}
// Environmental rendering only. All effects are clipped to the authored zone disk;
// actual gameplay membership, cooldown and movement are owned by the model.
function environmentZone(kind,z,r,color,phase,marker){
 const tau=Math.PI*2,active=z.active!==false,base=kind==='storm'&&!active?.48:1;
 ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.clip();ctx.globalAlpha*=base;
 const halo=(x,y,rad,c,alpha='48')=>{if(rad<.5)return;const g=ctx.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,c+alpha);g.addColorStop(.45,c+'22');g.addColorStop(1,c+'00');ctx.fillStyle=g;ctx.fillRect(x-rad,y-rad,rad*2,rad*2)};
 const rim=ctx.createRadialGradient(0,0,0,0,0,r);
 rim.addColorStop(0,color+'0d');rim.addColorStop(.55,color+'15');rim.addColorStop(.83,color+'22');rim.addColorStop(.96,color+'30');rim.addColorStop(1,color+'00');ctx.fillStyle=rim;ctx.fillRect(-r,-r,2*r,2*r);
 const seed=(i,j=0)=>((Math.sin(i*127.1+j*311.7+kind.length*71.2)*43758.5453)%1+1)%1;
 const mote=(x,y,size,c=color)=>{halo(x,y,size*2.4,c,'92');ctx.fillStyle=c+'a8';ctx.beginPath();ctx.ellipse(x,y,size*.55,size*.36,phase*.4,0,tau);ctx.fill()};
 switch(kind){
 case 'thorn':{
  // Bioluminescent bramble growth: irregular bases with branching hooked tendrils.
  for(let i=0;i<10;i++){const a=i*tau/10+(seed(i)-.5)*.31,rr=r*(.74+.16*seed(i,1)),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.22+.15*seed(i,2));halo(x,y,q*.95,'#77ba5f','7d');ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI);const grad=ctx.createLinearGradient(-q*.2,0,q,0);grad.addColorStop(0,'#4f995849');grad.addColorStop(.55,'#98d876aa');grad.addColorStop(1,'#d9ff9b55');ctx.strokeStyle=grad;ctx.lineWidth=Math.max(1.2,r*.021);const bend=(seed(i,4)-.5)*q*.9;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(q*.22,-q*.42,q*.4,bend,q*.96,bend*.65);ctx.stroke();ctx.lineWidth=Math.max(.8,r*.011);ctx.beginPath();ctx.moveTo(q*.37,-q*.13);ctx.quadraticCurveTo(q*.35,-q*.46,q*.58,-q*.52);ctx.moveTo(q*.63,bend*.7);ctx.quadraticCurveTo(q*.81,bend+q*.24,q*.87,bend+q*.35);ctx.stroke();mote(q*.96,bend*.65,Math.max(.8,r*.016),'#d0f8a1');ctx.restore()}
  for(let i=0;i<9;i++){const a=i*2.39996+phase*.08,rr=r*.68*Math.sqrt((i+.4)/9);mote(Math.cos(a)*rr,Math.sin(a)*rr,Math.max(.8,r*.012),'#c5e99a')}break}
 case 'hive':{
  // Warm living amber honeycomb, membranes emerge from soft adjacent light pockets.
  for(let i=0;i<13;i++){const a=i*2.39996,rr=r*.77*Math.sqrt((i+.25)/13),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.12+.05*seed(i)),pulse=.82+.16*Math.sin(phase*2.3+i);halo(x,y,q*1.8,'#ffc873','6a');ctx.save();ctx.translate(x,y);ctx.rotate(.2+seed(i,1));ctx.globalAlpha*=pulse;const cell=ctx.createRadialGradient(-q*.17,-q*.2,0,0,0,q*1.15);cell.addColorStop(0,'#fff1b58a');cell.addColorStop(.32,'#e6b15855');cell.addColorStop(.75,'#c58a4928');cell.addColorStop(1,'#582f1612');ctx.fillStyle=cell;ctx.beginPath();for(let k=0;k<6;k++){const b=k*tau/6,rad=q*(.85+.22*seed(i,k+2)),X=Math.cos(b)*rad,Y=Math.sin(b)*rad;k?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.closePath();ctx.fill();ctx.restore()}break}
 case 'mucus':{
  // Soft colonies with bright nuclei and surrounding wispy culture, no drawn circles.
  for(let i=0;i<12;i++){const a=i*2.39996+.11*Math.sin(phase+i),rr=r*.77*Math.sqrt((i+.2)/12),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.06+.075*seed(i));halo(x,y,q*2.3,'#aee7aa','80');ctx.save();ctx.translate(x,y);ctx.rotate(i*.7+phase*.08);const cell=ctx.createRadialGradient(-q*.18,-q*.19,0,0,0,q);cell.addColorStop(0,'#ddffbfaa');cell.addColorStop(.22,'#8ff2be68');cell.addColorStop(.62,'#a4f1b52e');cell.addColorStop(.88,'#c1ffe652');cell.addColorStop(1,'#a4f1b500');ctx.scale(1,.65+.25*seed(i,1));ctx.fillStyle=cell;ctx.fillRect(-q,-q,q*2,q*2);ctx.restore()}break}
 case 'prism':{
  // Floating refractive facets inside a cool, translucent crystal field.
  for(let i=0;i<11;i++){const a=i*2.39996,rr=r*.78*Math.sqrt((i+.3)/11),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.065+.055*seed(i)),tint=i%3===0?'#e0c9ff':i%3===1?'#9be7ff':'#c1d9ff';ctx.save();ctx.translate(x,y);ctx.rotate(a+phase*.045);halo(0,0,q*2.1,tint,'75');const facet=ctx.createLinearGradient(-q,0,q,0);facet.addColorStop(0,tint+'08');facet.addColorStop(.45,tint+'88');facet.addColorStop(1,tint+'12');ctx.fillStyle=facet;ctx.beginPath();ctx.moveTo(-q*.65,q*.5);ctx.lineTo(-q*.22,-q);ctx.lineTo(q*.82,-q*.2);ctx.lineTo(q*.4,q*.7);ctx.closePath();ctx.fill();ctx.strokeStyle=tint+'75';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-q*.22,-q);ctx.lineTo(q*.15,.03*q);ctx.lineTo(q*.4,q*.7);ctx.stroke();ctx.restore()}break}
 case 'storm':{
  // Turbulent plasma bands and soft filaments sweep the disk; calm visibly subsides.
  for(let i=0;i<7;i++){const a=i*tau/7+phase*.25,rr=r*(.13+.49*seed(i)),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.29+.23*seed(i,1));halo(x,y,q,'#f89adf',active?'82':'25');ctx.save();ctx.translate(x,y);ctx.rotate(a+phase*.2);const c=active?'#ffd0ef':'#edb2e3';ctx.shadowColor='#ff98d8';ctx.shadowBlur=active?8:2;ctx.strokeStyle=c+(active?'96':'30');ctx.lineWidth=Math.max(.8,r*.015);ctx.beginPath();ctx.moveTo(-q*.9,-q*.22);ctx.bezierCurveTo(-q*.28,-q*.66,-q*.25,q*.45,q*.16,q*.1);ctx.bezierCurveTo(q*.47,-q*.38,q*.54,-q*.05,q*.94,q*.13);ctx.stroke();ctx.restore()}break}
 case 'migration':{
  // Curving filaments emerge from a broad bioluminescent wake centered on the moving field.
  for(let i=0;i<11;i++){const a=i*2.39996+phase*.12,rr=r*.71*Math.sqrt((i+.4)/11),x=Math.cos(a)*rr,y=Math.sin(a)*rr,q=r*(.12+.08*seed(i));halo(x,y,q*1.8,'#ffd0a5','72');ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/2);ctx.strokeStyle='#ffd8b26b';ctx.shadowColor='#ffca90';ctx.shadowBlur=4;ctx.lineWidth=Math.max(.8,r*.014);ctx.beginPath();ctx.moveTo(-q*.9,-q*.18);ctx.bezierCurveTo(-q*.32,q*.6,q*.35,-q*.6,q*.9,q*.24);ctx.stroke();ctx.restore();mote(x,y,Math.max(.8,q*.13),'#fff0c7')}break}
 case 'rift':{
  // Swirling portal, pair color and matching label still identify exact exit.
  const c=marker?.color||color;halo(0,0,r*.92,c,'8a');ctx.save();ctx.rotate(phase*.42);ctx.shadowColor=c;ctx.shadowBlur=7;for(let i=0;i<4;i++){ctx.strokeStyle=c+(i%2?'90':'c8');ctx.lineWidth=Math.max(1,r*(.025+.007*i));ctx.beginPath();for(let n=0;n<=30;n++){const u=n/30,a=i*tau/4+u*3.1,rr=r*(.14+.72*u),x=Math.cos(a)*rr,y=Math.sin(a)*rr;n?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}ctx.restore();for(let i=0;i<7;i++){const a=i*tau/7+phase*.5,rr=r*(.66+.13*seed(i));mote(Math.cos(a)*rr,Math.sin(a)*rr,Math.max(.8,r*.022),c)}break}

 }
 ctx.restore()
}
function drawFields(){riftLabelQueue=[];colonyLabelQueue=[];const axis=Math.min(field.w,field.h),sx=field.w/axis,sy=field.h/axis;
const allZones=b.zoneViews?.()||[],colonies=allZones.filter(z=>z.kind==='mycelium');for(const z of allZones){const bedIndex=colonies.indexOf(z),p=position(z),r=Math.max(8,z.r*axis*zoom),kind=z.kind||'zone',marker=kind==='rift'?riftMarker(z):null,color=marker?.color||zoneColors[kind]||'#afcfff',phase=reduce?0:real*.48;ctx.save();ctx.translate(p.x,p.y);ctx.scale(sx,sy);ctx.globalAlpha=z.active===false?.24:.68;const g=ctx.createRadialGradient(0,0,r*.05,0,0,r);g.addColorStop(0,color+'09');g.addColorStop(.75,color+'0e');g.addColorStop(.95,color+'25');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,6.283);if(!['current','mycelium','thorn','hive','mucus','prism','storm','migration','rift'].includes(kind)){ctx.fill();outline(0,0,r,color,[4,7]);}ctx.strokeStyle=color;ctx.lineWidth=1.1;
switch(kind){
case 'current':{
 // Reef tide: actual directional zone, rendered as a soft advecting
 // bioluminescent plume rather than a schematic circle/arrow stencil.
 const angle=Math.atan2(portrait?z.dx:z.dy,portrait?-z.dy:z.dx),drift=reduce?0:phase*.72;
 ctx.rotate(angle);ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
 const sea=ctx.createRadialGradient(-r*.14,0,0,0,0,r);sea.addColorStop(0,'#43c8d737');sea.addColorStop(.55,'#39bdda1d');sea.addColorStop(1,'#34a9da00');ctx.fillStyle=sea;ctx.fillRect(-r,-r,r*2,r*2);
 // Soft overlapping volumetric wisps follow an irregular curved stream.
 for(let k=0;k<30;k++){
  const lane=k%3,seed=((k*83+11)%127)/127,u=((seed+drift*(.10+.018*lane))%1+1)%1,x=(u*2-1)*r*.96;
  const y=r*(.26*Math.sin(u*Math.PI*2.15+lane*1.72)+(lane-1)*.16+.055*Math.sin(k*3.1));
  const fade=Math.pow(Math.sin(u*Math.PI),.8)*Math.max(0,1-Math.hypot(x,y)/r);
  const rx=r*(.24+.13*seed),ry=r*(.18+.095*(k%4)/3);
  ctx.save();ctx.translate(x,y);ctx.rotate(.14*Math.cos(u*6.2+lane));ctx.scale(rx,ry);ctx.globalAlpha=.82*fade;
  const fog=ctx.createRadialGradient(0,0,0,0,0,1),tint=lane===0?'#79ecf5':lane===1?'#7bb9f4':'#80f1d4';
  fog.addColorStop(0,tint+'b3');fog.addColorStop(.34,tint+'61');fog.addColorStop(1,tint+'00');ctx.fillStyle=fog;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 // Small tail-lit plankton motes convey downstream direction, even when
 // decorative motion is disabled. No arrows, hard outlines or forced lanes.
 for(let k=0;k<25;k++){
  const seed=((k*89+13)%137)/137,u=((seed+drift*.36)%1+1)%1,x=(u-.5)*r*1.86;
  const y=((k*47%101)/101-.5)*r*1.12+r*.10*Math.sin(u*7+k);
  if(Math.hypot(x,y)>r*.92)continue;const fade=Math.sin(u*Math.PI)*Math.max(0,1-Math.abs(y)/(r*.83)),m=Math.max(.85,r*(.021+.018*(k%3)/2));
  const tail=ctx.createLinearGradient(x-m*4,y,x+m,y);tail.addColorStop(0,'#8eeafa00');tail.addColorStop(1,'#bdfff7dc');ctx.globalAlpha=.8*fade;ctx.fillStyle=tail;ctx.beginPath();ctx.ellipse(x,y,m*2.4,m*.66,0,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();break}
case 'mycelium':{
 const ready=z.active!==false,left=z.remaining??0,energy=left===0?.16:ready?.97:.42,tint=bedIndex%2===1?'#c4a4ff':'#9cebc9';ctx.globalAlpha=energy;const bed=ctx.createRadialGradient(0,0,0,0,0,r);bed.addColorStop(0,tint+'55');bed.addColorStop(.45,tint+'39');bed.addColorStop(.78,tint+'22');bed.addColorStop(1,tint+'00');ctx.fillStyle=bed;ctx.fillRect(-r,-r,2*r,2*r);
 for(let n=0;n<27;n++){const angle=n*2.39996,rad=r*(.15+.72*Math.sqrt((n+.5)/27)),x=Math.cos(angle)*rad,y=Math.sin(angle)*rad,sz=r*(.045+.035*(n%3)),pulse=reduce?.7:.62+.24*Math.sin(phase*3+n*.8),spore=ctx.createRadialGradient(x,y,0,x,y,sz*2.2);spore.addColorStop(0,n%3===0?'#ffdaaeaa':tint+'b8');spore.addColorStop(.42,tint+'44');spore.addColorStop(1,tint+'00');ctx.globalAlpha=energy*pulse;ctx.fillStyle=spore;ctx.fillRect(x-sz*2.2,y-sz*2.2,sz*4.4,sz*4.4)}
 break}
case 'thorn':case 'hive':case 'mucus':case 'prism':case 'storm':case 'migration':case 'rift':environmentZone(kind,z,r,color,phase,marker);break;
default:break}ctx.restore();if(kind==='mycelium'){const left=z.remaining??0,seconds=Math.max(0,Math.ceil((z.readyTick-b.tick)*.05)),text=(colonies.length>1?'Colony '+String.fromCharCode(65+bedIndex)+' · ':'')+(left===0?'Spent':left+' bloom'+(left===1?'':'s')+(seconds?' · '+seconds+'s':''));colonyLabelQueue.push({p,rx:r*sx,ry:r*sy,text,color:left?(z.active===false?'#b3a8c8':bedIndex%2===1?'#dec8ff':'#e4ffcf'):'#b6a4bd'});continue}if(marker){riftLabelQueue.push({p,rx:r*sx,ry:r*sy,marker});continue}let label=zoneNames[kind]||kind;if(kind==='storm'&&z.active===false)label='Storm lull';colonyLabelQueue.push({p,rx:r*sx,ry:r*sy,text:label,color,kind})}
for(const f of b.fields){if(f.kind==='chronosurge'&&typeof f.charge==='boolean'&&chronoBeacon(f))continue;const p=position(f),r=f.r?f.r*axis*zoom:radius(b.site(f.site)??{})*1.25;ctx.save();ctx.globalAlpha=.55;if(f.r){ctx.translate(p.x,p.y);ctx.scale(sx,sy);powerVisual(f.power||f.kind,{x:0,y:0},r,reduce?0:real*.9)}else powerVisual(f.power||f.kind,p,r,reduce?0:real*.9);ctx.restore()}}

const missionKicker=document.querySelector('.objective small'),missionName=missionKicker.textContent;
const objectiveText=document.querySelector('.objective strong'),mapLabel=$('map-exit').getAttribute('aria-label');
function paintObjective(red){
 const survivors=!b.result&&!b.sites.some(s=>s.owner==='blue')?b.fleets.filter(f=>f.owner==='blue'&&f.units>0).length:0;
 const kicker=survivors?(survivors===1?'LAST FLEET':'LAST FLEETS'):missionName;
 if(missionKicker.textContent!==kicker){
  missionKicker.textContent=kicker;
  $('map-exit').setAttribute('aria-label',survivors?'No worlds left. Capture a world. '+mapLabel:mapLabel);
 }
 const objective=survivors?'Capture a world':trial?trial.title:!b.sites.some(s=>s.owner==='orange'||s.owner==='violet')&&red>0?'Last rival fleets':'Conquer the stars';
 if(objectiveText.textContent!==objective)objectiveText.textContent=objective;
}

function render(){paintMastery();starfield(real);drawFields();renderFleets(real);for(const s of b.sites)renderSite(s,real);paintCombat();labels();stackBadges();renderRiftLabels();renderColonyLabels();chronoLabels();effects();targetPreview();if(gesture?.kind==='order'&&gesture.move){const p=gesture.start,z=gesture.now;ctx.strokeStyle='#7bffffbb';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(z.x,z.y);ctx.stroke();ctx.setLineDash([]);circle(z.x,z.y,4,'#e8ffff')}
if(gesture?.kind==='sweep'&&gesture.move){ctx.strokeStyle='#99ffffaa';ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(gesture.trail[0].x,gesture.trail[0].y);for(const p of gesture.trail)ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([])}
let blue=b.total('blue'),orange=b.observedTotal?.('orange','blue')??b.total('orange'),violet=b.observedTotal?.('violet','blue')??b.total('violet'),red=orange+violet,sum=Math.max(1,blue+red),v=100*blue/sum,split=100*(blue+orange)/sum;paintObjective(red);$('balance').style.background=violet>0?'linear-gradient(to right,#44ddf0 0 '+v+'%,#ffa858 '+v+'% '+split+'%,#e98cf5 '+split+'% 100%)':'';$('balance').setAttribute('aria-valuenow',Math.round(v));$('balance').querySelector('span').style.width=v+'%';$('balance').querySelector('i').style.left=v+'%';const chronoReady=b.fields.some(f=>f.kind==='chronosurge'&&f.owner==='blue'&&f.charge===true&&f.until>b.tick);for(const id of equipped){const d=POWER_DEFS[id],btn=$(id),cd=b.cooldowns[id]||0;btn.disabled=cd>0||!!b.result;btn.setAttribute('aria-pressed',String(powerTarget===id));$(id+'-status').textContent=cd>0?Math.ceil(cd*.05)+'s':powerTarget===id?d.target==='site'?'Tap world':d.target==='fleet'?'Tap fleet':specialAim.has(id)?'Aim target':'Tap space':chronoReady&&id!=='chronosurge'?'½ CD':'Ready'}if(real>noticeUntil)$('notice').textContent=powerTarget?(powerGuidance[powerTarget]||'Tap a valid target for '+POWER_DEFS[powerTarget].title):''}
function placeUpgrade(panel,site){const rect=panel.getBoundingClientRect(),ww=rect.width,hh=rect.height;if(!ww||!hh)return false;const header=document.querySelector('header').getBoundingClientRect(),footer=document.querySelector('footer').getBoundingClientRect(),left=5,right=W-ww-5,top=header.bottom+5,bottom=footer.top-hh-5;if(right<left||bottom<top)return false;
const p=position(site),r=radius(site)+10,sites=b.sites.map(s=>({...position(s),r:Math.max(23,radius(s)+9)})),labels=siteLabelRects.map(q=>({...q,w:q.w+6,h:q.h+6}));const dirs=[[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1]],candidates=[];
for(const extra of [0,12,26,44,72,110])for(const [dx,dy] of dirs){const norm=Math.hypot(dx,dy),x=clamp(p.x+dx/norm*(r+ww/2+8+extra)-ww/2,left,right),y=clamp(p.y+dy/norm*(r+hh/2+8+extra)-hh/2,top,bottom);candidates.push({x,y})}
for(let y=top;y<=bottom+1;y+=Math.max(22,hh/2))for(let x=left;x<=right+1;x+=Math.max(24,ww/2))candidates.push({x:Math.min(x,right),y:Math.min(y,bottom)});
const collision=(x,y)=>sites.some(q=>Math.hypot(Math.max(0,Math.abs(x+ww/2-q.x)-ww/2),Math.max(0,Math.abs(y+hh/2-q.y)-hh/2))<q.r+2)||labels.some(q=>Math.abs(x+ww/2-q.x)<(ww+q.w)/2&&Math.abs(y+hh/2-q.y)<(hh+q.h)/2);
let best=null;for(const q of candidates){if(collision(q.x,q.y))continue;const distance=Math.hypot(q.x+ww/2-p.x,q.y+hh/2-p.y);if(!best||distance<best.distance)best={...q,distance}}if(!best)return false;
panel.style.left=best.x+'px';panel.style.top=best.y+'px';panel.style.right='auto';panel.style.bottom='auto';panel.style.transform='none';return true}
let upgradeKey='';
function selectedWorld(){if(selected.size!==1||selectedFleets.size)return null;const s=b.site([...selected][0]);return s?.owner==='blue'?s:null}
function performUpgrade(site){resetWorldTap();if(!site||site.owner!=='blue'||b.result||powerTarget)return false;if(!b.upgrade(site.id,'blue'))return false;settleCounts([site.id]);lastPaidUpgrade={id:site.id,at:performance.now()};practiceMark('upgrade');begin();for(const e of b.drain())event(e);notice('World upgraded!');syncUpgrade();saveNow(false);return true}
function syncUpgrade(){const s=selectedWorld(),visible=!!s&&!b.result&&!powerTarget,panel=$('upgrade-controls');if(!visible){if(!panel.hidden)panel.hidden=true;document.body.dataset.upgrade='false';upgradeKey='';return}const btn=$('upgrade'),price=cost(s.development),max=s.development>=s.cap,disabled=max||s.units<price,missing=Math.max(0,Math.ceil(price-s.units)),labelKey=siteLabelRects.map(q=>[q.x,q.y,q.w,q.h].map(Math.round).join(',')).join(';'),key=[s.id,s.development,s.cap,disabled,missing,W,H,zoom,pan.x,pan.y,labelKey].join('|');if(upgradeKey===key)return;upgradeKey=key;panel.hidden=false;btn.disabled=disabled;
$('upgrade-main').textContent=max?'MAX LEVEL':'↑ '+price+' units';$('upgrade-detail').textContent=max?'Lv '+s.development+'/'+s.cap:disabled?'Need '+missing+' more':'Lv '+s.development+'→'+(s.development+1)+' · +'+(s.rate*.4).toFixed(1)+'/s';
const accessible=max?'World at maximum level '+s.development+' of '+s.cap:disabled?'Upgrade needs '+missing+' more units':'Upgrade world to level '+(s.development+1)+' of '+s.cap+' for '+price+' units; production '+production(s).toFixed(1)+' to '+(production(s)+s.rate*.4).toFixed(1)+' units per second. Double-tap world or press U.';btn.setAttribute('aria-label',accessible);btn.title=accessible;
const placed=placeUpgrade(panel,s);panel.hidden=!placed;document.body.dataset.upgrade=String(placed);
if(!placed)notice(max?'World is at maximum level.':disabled?'Need '+missing+' more units to upgrade.':'Double-tap this world to upgrade · '+price+' units.')}

function frame(now){let delta=Math.min(.12,(now-last)/1000);last=now;real+=delta;ctx.setTransform(dpr,0,0,dpr,0,0);if(!paused&&!b.result&&!briefingOpen){b.step(delta*speed);for(const e of b.drain())event(e)}for(const id of selected)if(b.site(id)?.owner!=='blue')selected.delete(id);for(const id of selectedFleets)if(!b.fleets.some(f=>f.id===id&&f.owner==='blue'))selectedFleets.delete(id);render();syncUpgrade();syncStarGoals();if(b.result&&!resultShown)finish();else if(!b.result&&b.tick-lastSaveTick>=100)saveNow(false);requestAnimationFrame(frame)}
requestAnimationFrame(frame);
function hitSite(p){return b.sites.filter(s=>dist(p,position(s))<Math.max(23,radius(s)+9)).sort((a,z)=>dist(p,position(a))-dist(p,position(z)))[0]}
function hitFleet(p){
 return b.fleets.filter(f=>{
  if(f.owner!=='blue')return false;
  const q=position(f);
  if(dist(p,q)<24)return true;
  return (!f.moving||selectedFleets.has(f.id))&&Math.abs(p.x-q.x)<=12&&p.y-q.y>=18&&p.y-q.y<=32;
 }).sort((a,z)=>dist(p,position(a))-dist(p,position(z)))[0]
}
function commandHit(p){const badge=stackBadgeAt(p);if(badge)return{s:null,f:badge.members[0]};const s=hitSite(p),f=hitFleet(p);if(!f)return{s,f:null};if(!s)return{s:null,f};const precise=dist(p,position(f))<14,parked=f.gravityParked&&!f.moving;return precise&&(parked||s.owner!=='blue')?{s:null,f}:{s,f:null}}

// Restart replaces only this route's current run. Practice has its own reset.
const restartButton=document.createElement('button');
restartButton.id='restart';restartButton.type='button';restartButton.textContent='Restart';
restartButton.title='Restart this battle';$('pause').before(restartButton);
let latestCheckpoint=null;
function syncRestart(){
 restartButton.hidden=practice||!run||!paused||ready||briefingOpen||!!b.result;
}
async function restartMission(){
 if(leaving||starting||finishing||restartButton.hidden||!paused||b.result||briefingOpen||!run)return;
 if(!confirm('Restart “'+(trial?trial.title:level.title)+'”?\nOnly this battle resets. Earned progress stays.'))return;
 leaving=starting=true;briefingControls(true);gesture=null;touch.clear();
 try{
  // A queued store must finish earlier writes before swapping the active run.
  const pending=await latestCheckpoint;
  if(pending?.conflict)throw Error(pending.reason);
  const previous=store.get().active;
  if(previous?.run!==run||previous.level!==level.id||(trial&&previous.trialId!==trial.id))throw Error('Battle changed. Reload before restarting.');
  const receipt=await store.begin(trial?trial.id:level.id);
  if(!receipt?.ok)throw Error(receipt?.reason||'Could not restart. Please try again.');
  // Never let pagehide save the old battle after the new run is committed.
  run='';sound.prepareNavigation?.();location.replace(battleURL(level.id));
 }catch(error){
  leaving=starting=false;briefingControls(false);
  saveProblem=error?.message||'Could not restart. Please try again.';
  $('save-status').textContent=saveProblem;$('save-status').hidden=false;
  restartButton.focus({preventScroll:true});
 }
}
bindPower(restartButton,restartMission);syncRestart();
function setPause(v){paused=v;$('pause').textContent=v?'▶':'Ⅱ';$('pause').setAttribute('aria-label',v?'Play':'Pause');syncRestart()}
function begin(){if(briefingOpen)return;if(ready){ready=false;setPause(false)}}
let leaving=false,finishing=false,starting=false;
async function saveNow(explicit=false){
 if(practice){lastSaveTick=b.tick;return true}
 if(!run||b.result||starting)return true;
 lastSaveTick=b.tick;
 latestCheckpoint=store.save(run,b,paused);
 const r=await latestCheckpoint;
 if(!r.ok){
  if(r.conflict&&!b.result)setPause(true);
  saveProblem=r.reason;
  $('save-status').textContent=r.reason;
  $('save-status').hidden=false;
  return false;
 }
 saveProblem='';
 $('save-status').textContent=explicit?'Battle saved.':'';
 $('save-status').hidden=!explicit;
 return true;
}
async function returnMap(){
 if(leaving||b.result)return;
 leaving=true;
 setPause(true);
 briefingControls(true);
 if(!await saveNow(true)&&!confirm('Battle save failed. Return to the map without these latest actions?')){
  leaving=false;briefingControls(false);return;
 }
 sound.prepareNavigation?.();location.href=mapURL;
}
function dest(p){let s=hitSite(p);return s?{site:s.id}:world(p)}
function issue(p){let d=dest(p);settleCounts([...selected,...(d.site?[d.site]:[])]);let ok=b.send([...selected],d,pct);for(const fid of selectedFleets)ok=b.redirect(fid,d)||ok;if(ok){practiceMark(d.site?'send':'stage');begin();playCue('dispatch');selected.clear();selectedFleets.clear();notice(d.site?'Fleet dispatched':'Fleet staging in open space');saveNow(false);}return ok}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],z=poly[j];if((a.y>p.y)!==(z.y>p.y)&&p.x<(z.x-a.x)*(p.y-a.y)/(z.y-a.y)+a.x)inside=!inside;}return inside}
function segDist(p,a,z){const dx=z.x-a.x,dy=z.y-a.y,k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return dist(p,{x:a.x+k*dx,y:a.y+k*dy})}
function applyLasso(trail){const first=trail[0],last=trail.at(-1),xs=trail.map(p=>p.x),ys=trail.map(p=>p.y),span=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)),closed=trail.length>=5&&span>=25&&dist(first,last)<=Math.max(28,span*.22);const near=(p,r)=>trail.slice(1).some((z,i)=>segDist(p,trail[i],z)<r),includes=(p,r)=>closed?pointInPolygon(p,trail)||near(p,r*.45):near(p,r);for(const s of b.sites)if(s.owner==='blue'&&includes(position(s),Math.max(22,radius(s)+7)))selected.add(s.id);for(const f of b.fleets)if(f.owner==='blue'&&includes(position(f),20))selectedFleets.add(f.id);for(const g of fleetStacks)if(g.badge&&includes(g.badge,12))for(const id of g.ids)selectedFleets.add(id);const count=selected.size+selectedFleets.size;if(count>=2)practiceMark('lasso');notice(count?count+' friendly groups selected • tap or drag a destination':'No friendly groups enclosed.');}
function cancelSelection(){
 const hadPower=!!powerTarget;
 gesture=null;touch.clear();selected.clear();selectedFleets.clear();
 clearPowerTarget();
 if(hadPower)practiceMark('cancel');
 notice(hadPower?'Power canceled':'Selection cleared');
}
function tapFleet(ids){
 // Use the IDs under the finger at pointerdown. A moving fleet may arrive
 // before release. A vanished target must never become a ground order.
 const idsAtPress=new Set(ids);
 const members=b.fleets.filter(f=>idsAtPress.has(f.id)&&f.owner==='blue'&&f.units>0);
 const live=members.map(f=>f.id);
 if(!live.length)return;
 if(live.every(id=>selectedFleets.has(id))){cancelSelection();return}
 selectedFleets=new Set(live);selected.clear();
 const f=members[0],summary=live.length+(members.every(f=>!f.moving)?' parked fleets':' fleets');
 notice((live.length>1?summary+' selected':f.gravityParked||f.disoriented?'Adrift fleet selected':'Fleet selected')+' · tap a new destination');
}
function powerFleetIds(id,p){
 const badge=stackBadgeAt(p);
 if(badge)return badge.ids;
 const d=POWER_DEFS[id];
 const nearest=b.fleets.filter(f=>eligible(f.owner,d)&&dist(p,position(f))<30).sort((a,z)=>dist(p,position(a))-dist(p,position(z)))[0];
 return fleetIdsAt(nearest);
}
function pt(e){return{x:e.clientX,y:e.clientY}}
canvas.addEventListener('pointerdown',e=>{if(b.result||briefingOpen)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);let p=pt(e);touch.set(e.pointerId,p);if(touch.size===2){resetWorldTap();let a=[...touch.values()];gesture={kind:'pinch',initial:dist(a[0],a[1]),mid:{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2},zoom,pan:{...pan}};return}if(e.button===2||e.button===1||e.shiftKey){resetWorldTap();gesture={kind:'pan',id:e.pointerId,start:p,now:p,move:false,pan:{...pan}};return}if(powerTarget){resetWorldTap();gesture={kind:'power',id:e.pointerId,fleetIds:POWER_DEFS[powerTarget].target==='fleet'?powerFleetIds(powerTarget,p):null,start:p,now:p,move:false};return}const {s,f}=commandHit(p);gesture={kind:s?.owner==='blue'||f?'order':'sweep',id:e.pointerId,start:p,now:p,move:false,site:s?.id,fleetIds:fleetIdsAt(f),trail:[p],pan:{...pan}}});
canvas.addEventListener('pointermove',e=>{if(!touch.has(e.pointerId)||!gesture)return;let p=pt(e);touch.set(e.pointerId,p);if(gesture.kind==='pinch'){if(touch.size<2)return;let a=[...touch.values()],m={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};zoom=clamp(gesture.zoom*dist(a[0],a[1])/Math.max(10,gesture.initial),.75,2.3);pan={x:gesture.pan.x+m.x-gesture.mid.x,y:gesture.pan.y+m.y-gesture.mid.y};if(Math.abs(zoom-gesture.zoom)>.05||Math.hypot(pan.x-gesture.pan.x,pan.y-gesture.pan.y)>10)practiceMark('zoom');return}
if(e.pointerId!==gesture.id)return;gesture.now=p;if(dist(p,gesture.start)>9){gesture.move=true;resetWorldTap()}if(!gesture.move)return;if(gesture.kind==='pan'){pan={x:gesture.pan.x+p.x-gesture.start.x,y:gesture.pan.y+p.y-gesture.start.y};return}
if(gesture.kind==='order'&&!gesture.armed){gesture.armed=true;if(gesture.fleetIds&&!gesture.site){if(!gesture.fleetIds.every(id=>selectedFleets.has(id))){selectedFleets=new Set(gesture.fleetIds);selected.clear()}}else if(!selected.has(gesture.site)){selected.clear();selected.add(gesture.site);selectedFleets.clear()}}
if(gesture.kind==='sweep'){gesture.trail.push(p);if(gesture.trail.length>2500)gesture.trail=gesture.trail.filter((_,i)=>i%2===0)}});
canvas.addEventListener('pointerup',e=>{if(!touch.has(e.pointerId))return;touch.delete(e.pointerId);const g=gesture;if(!g)return;if(g.kind==='pinch'){resetWorldTap();if(!touch.size)gesture=null;return}gesture=null;const p=pt(e);if(g.kind==='pan'){resetWorldTap();return}if(g.kind==='power'){resetWorldTap();if(powerTarget&&(!g.move||specialAim.has(powerTarget)))castAt(powerTarget,p,g.fleetIds);return}if(g.move){resetWorldTap();if(g.kind==='order')issue(p);if(g.kind==='sweep'){g.trail.push(p);applyLasso(g.trail)}return}
if(g.fleetIds){resetWorldTap();tapFleet(g.fleetIds);return}
const {s}=commandHit(p);if(s?.owner==='blue'){const now=performance.now(),doubleTap=lastWorldTap?.id===s.id&&now-lastWorldTap.at<=350;if(doubleTap){selected=new Set([s.id]);selectedFleets.clear();resetWorldTap();performUpgrade(s);return}
lastWorldTap={id:s.id,at:now};if(selected.has(s.id)){const recentPaid=lastPaidUpgrade?.id===s.id&&now-lastPaidUpgrade.at<=350;cancelSelection();if(recentPaid)lastWorldTap={id:s.id,at:now};return}selected=new Set([s.id]);selectedFleets.clear();notice('World selected · double-tap to upgrade');return}
resetWorldTap();if(selected.size||selectedFleets.size)issue(p)});

canvas.addEventListener('pointercancel',e=>{resetWorldTap();touch.delete(e.pointerId);gesture=null});canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{resetWorldTap();e.preventDefault();zoom=clamp(zoom*(e.deltaY<0?1.1:.9),.75,2.3);practiceMark('zoom')},{passive:false});
bindPower('pause',()=>{if(ready){ready=false;setPause(false)}else setPause(!paused);saveNow(true)});bindPower('map-exit',returnMap);bindPower('speed',()=>{speed=speed===1?2:1;$('speed').textContent=speed+'x';$('speed').setAttribute('aria-label','Speed '+speed+'x')});bindPower('fit',()=>{if(Math.abs(zoom-1)>.01||Math.hypot(pan.x,pan.y)>1)practiceMark('fit');zoom=1;pan={x:0,y:0}});
for(const btn of document.querySelectorAll('[data-pct]'))bindPower(btn,()=>{pct=Number(btn.dataset.pct);for(const a of document.querySelectorAll('[data-pct]'))a.setAttribute('aria-pressed',String(a===btn))});

function eligible(owner,d){return d.ownership==='any'||(d.ownership==='friendly'&&owner==='blue')||(d.ownership==='rival'&&['orange','violet'].includes(owner))||(d.ownership==='neutral'&&owner==='neutral')}
function paid(id,target){if(!b.cast(id,target))return false;practiceMark('power');playCue('power');begin();for(const e of b.drain())event(e);saveNow(false);powerTarget=null;return true}
function castAt(id,p,fleetIds){const d=POWER_DEFS[id];let target;if(d.target==='site'){const site=hitSite(p);if(site&&eligible(site.owner,d))target={site:site.id}}else if(d.target==='fleet'){if(fleetIds?.length)target={fleetIds}}else target=world(p);if(!target||!paid(id,target))notice('Choose a valid '+d.target+' for '+d.title)}
function clearPowerTarget(){powerTarget=null;if(gesture?.kind==='power'){gesture=null;touch.clear()}resetWorldTap();notice('')}
function choosePower(id){
 if(briefingOpen)return;
 const d=POWER_DEFS[id];
 if(powerTarget===id){practiceMark('cancel');clearPowerTarget();return}
 const switching=!!powerTarget;
 if(switching)clearPowerTarget();
 if(!switching&&d.target==='fleet'){
  let fs=b.fleets.filter(f=>selectedFleets.has(f.id)&&eligible(f.owner,d));
  if(!fs.length&&id==='blink'){
   const friendly=b.fleets.filter(f=>f.owner==='blue'&&f.units>0);
   if(friendly.length===1&&friendly[0].moving)fs=friendly;
  }
  if(fs.length&&paid(id,{fleetIds:fs.map(f=>f.id)}))return;
 }
 powerTarget=id;notice(powerGuidance[id]||d.title+' · tap '+(d.target==='point'?'space':d.target==='site'?'a '+d.ownership+' world':'a fleet'));
}

function bindPower(id,action){const btn=typeof id==='string'?$(id):id;let pointer=null,origin=null,at=-Infinity;btn.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!btn.disabled&&!btn.inert){pointer=e.pointerId;origin={x:e.clientX,y:e.clientY}}});btn.addEventListener('pointercancel',()=>{pointer=null;origin=null});btn.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'||e.pointerId!==pointer)return;const start=origin;pointer=null;origin=null;const r=btn.getBoundingClientRect();if(!start||btn.disabled||btn.inert||Math.hypot(e.clientX-start.x,e.clientY-start.y)>18||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;at=performance.now();e.preventDefault();resetWorldTap();action()});btn.addEventListener('click',e=>{if(e.detail>0&&e.pointerType!=='mouse'&&performance.now()-at<800)return;if(!btn.disabled&&!btn.inert){resetWorldTap();action()}})}
function briefingControls(value){for(const el of [canvas,restartButton,$('map-exit'),$('pause'),$('speed'),$('fit'),$('pct'),$('powers'),$('upgrade-controls'),$('brief-info'),$('practice-coach')])el.inert=value}
function openBriefing(mode,items=currentBriefs){if(briefingOpen||b.result)return;clearPowerTarget();briefingOpen=true;briefingMode=mode;briefingBefore={paused,ready};briefingShown=[...items];setPause(true);const card=$('briefing'),body=$('brief-content');body.replaceChildren();$('brief-kicker').textContent=trial?'MASTERY · '+biomeName.toUpperCase():(mode==='auto'?'NEW MECHANIC · ':'BATTLE GUIDE · ')+biomeName.toUpperCase();$('brief-title').textContent=trial?trial.title:mode==='auto'?items[0].title:level.title;for(const [index,item] of items.entries()){const row=document.createElement('div');if(!trial&&(mode!=='auto'||index>0)){const title=document.createElement('b');title.textContent=item.title;row.append(title)}const text=document.createElement('p');text.textContent=item.text;row.append(text);body.append(row)}if(mode==='manual'&&!trial){const line=document.createElement('p');line.className='brief-advice';line.textContent=level.brief||'Conquer the rival worlds.';body.append(line)}$('brief-goals').textContent=trial?'Progress '+b.trialStatus().progress+'/'+b.trialStatus().goal+' · '+(markedTrialWorld?'Gold ring marks your target. ':'')+'Complete the goal and win to earn a badge.':practice?'Practice has no time or star target.':starGoalDetails(b,level,{live:mode==='manual'});$('dismiss').textContent=mode==='auto'?'Begin battle':briefingBefore.paused?'Close guide':'Resume battle';$('practice-open').hidden=!!trial||!practice&&(mode!=='auto'||level.id!==1);$('practice-open').textContent=practice?'Restart practice':'Practice controls instead';card.hidden=false;briefingControls(true);$('dismiss').focus()}
function closeBriefing(){if(!briefingOpen)return;const old=briefingBefore,mode=briefingMode;rememberBriefs(briefingShown);briefingOpen=false;briefingMode=null;briefingBefore=null;briefingShown=[];$('briefing').hidden=true;briefingControls(false);if(mode==='auto'){ready=false;setPause(false);saveNow(false)}else{ready=old.ready;setPause(old.paused)}canvas.focus({preventScroll:true})}
bindPower('brief-info',()=>openBriefing('manual'));bindPower('dismiss',closeBriefing);bindPower('practice-open',()=>{sound.prepareNavigation?.();if(practice)location.reload();else location.href=practiceURL});
for(const id of equipped)bindPower(id,()=>choosePower(id));bindPower('upgrade',()=>performUpgrade(selectedWorld()));
let resultNextId=null;
function syncResultNext(){if(practice||trial){resultNextId=null;$('next').hidden=true;$('map').hidden=false;return}const n=nextLevel(level.id),p=store.get(),done=!demo&&firstUncleared(p)===null;resultNextId=b.result==='blue'&&!done&&n!==null&&(demo||unlocked(p,n))?n:null;$('next').hidden=b.result!=='blue';$('map').hidden=b.result==='blue'&&resultNextId===null;$('next').textContent=resultNextId===null?'Map ›':'Next ›'}
async function terminalSave(){if(finishing||finishReceipt?.ok)return false;if(practice){finishReceipt={ok:true};$('save-retry').hidden=true;$('result-sub').textContent='Practice only · no campaign rewards';syncResultNext();return true}
 finishing=true;
 for(const id of ['save-retry','retry','next','map'])$(id).disabled=true;
 $('result-sub').textContent='Saving result…';
 const r=await store.finish(run,b);
 finishReceipt=r;
 finishing=false;
 $('map').disabled=$('save-retry').disabled=false;
 if(!r.ok){$('result-sub').textContent='Result not saved. '+r.reason;$('save-retry').hidden=false;$('next').disabled=true;$('retry').disabled=true;return false}const {report,first,newSkins=[]}=r.value;$('save-retry').hidden=true;$('next').disabled=false;$('retry').disabled=false;$('result-sub').textContent=trial?(report.mastery.earned?(first?'Mastery badge earned':'Mastery complete · best time '+Number(r.value.best.toFixed(1))+'s'):(report.mastery.complete?'Goal met; victory required.':'Trial goal not met.')):demo?'Demo result · no campaign rewards':b.result==='blue'?(first?'First clear · +1 skill point':'Replay · best stars kept')+(newSkins.length?' · '+newSkins.map(id=>artForSkin(id)?.title??id).join(', ')+' unlocked':''):'Previous progress kept.';syncResultNext();return true}
function showStarGoals(r){const par=level.par,retention=level.retention,win=r.winner==='blue',seconds=Number(r.time.toFixed(2)),preserved=(r.retention*100).toFixed(2),target=Math.round(retention*100),two=Number((par*1.8).toFixed(1));const row=(id,pass,label)=>{const el=$(id);el.dataset.pass=String(pass);el.textContent=(pass?'\u2713 ':'\u2717 ')+label+' '+(pass?'met':'missed')};row('time-goal',r.time<=par,'3-star time '+seconds+'s / '+par+'s');row('retention-goal',r.retention>=retention,'Units remaining '+preserved+'% / '+target+'%');$('two-star-goal').textContent=win?'2 \u2605: win within '+two+'s'+(r.time<=par*1.8?' \u2713':' \u2717'):'Stars require victory \u00b7 2 \u2605 within '+two+'s'; }
function finish(){resultShown=true;playCue(b.result==='blue'?'victory':'defeat');setPause(true);setScene('result',biome);powerTarget=null;const r=b.report();$('star-result').hidden=practice;if(trial){$('time-goal').textContent='Objective '+r.mastery.progress+'/'+r.mastery.goal;$('time-goal').dataset.pass=String(r.mastery.complete);$('retention-goal').textContent=r.winner==='blue'?'Victory ✓':'Victory required';$('retention-goal').dataset.pass=String(r.winner==='blue');$('two-star-goal').textContent=trial.objective}else showStarGoals(r);$('result-title').textContent=trial?(r.mastery.earned?'MASTERY':b.result==='blue'?'Goal missed':'DEFEAT'):practice?'Practice complete':b.result==='blue'?'VICTORY':b.result==='draw'?'DRAW':'DEFEAT';$('result-stars').textContent=trial?(r.mastery.earned?'◆':'◇'):practice?'✧':'★'.repeat(r.stars)+'☆'.repeat(3-r.stars);$('next').hidden=b.result!=='blue';$('map').hidden=false;$('next').textContent='Map ›';$('report-detail').textContent=Number(r.time.toFixed(2))+'s · '+r.orders+' orders · '+r.captures+' captures · '+(r.retention*100).toFixed(2)+'% of available units kept (upgrade spend removed from available total) · '+(r.upgradeSpent?.blue?Math.round(r.upgradeSpent.blue)+' invested in upgrades · ':'')+Object.entries(r.casts||{}).filter(([,v])=>v).map(([k,v])=>(POWER_DEFS[k]?.title||k)+' '+v).join(' · ');$('result').hidden=false;for(const el of [canvas,$('pause'),$('speed'),$('fit'),$('pct'),$('powers'),$('map-exit'),$('upgrade-controls'),$('brief-info')])el.inert=true;terminalSave().then(ok=>$(ok?'retry':'save-retry').focus())}
async function start(id){if(starting||!finishReceipt?.ok)return;if(practice){sound.prepareNavigation?.();location.href=practiceURL;return}
 starting=true;
 $('map').disabled=$('retry').disabled=$('next').disabled=true;
 const r=await store.begin(trial?trial.id:id);
 if(r.ok){sound.prepareNavigation?.();location.href=battleURL(id)}
 else{starting=false;$('map').disabled=$('retry').disabled=$('next').disabled=false;$('result-sub').textContent=r.reason}
}
bindPower('save-retry',terminalSave);bindPower('retry',()=>start(level.id));bindPower('report',()=>$('report-detail').hidden=!$('report-detail').hidden);function leaveResult(){if(finishing||starting)return;if(finishReceipt?.ok||confirm('Return to the map without saving this result?')){sound.prepareNavigation?.();location.href=mapURL}}bindPower('map',leaveResult);bindPower('next',()=>resultNextId===null?leaveResult():start(resultNextId));

window.addEventListener('keydown',e=>{
 if(leaving)return;
 if(e.key==='Escape'&&!briefingOpen&&!b.result&&(powerTarget||selected.size||selectedFleets.size||gesture)){
  e.preventDefault();cancelSelection();return;
 }
 if(e.key.toLowerCase()==='u'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&selectedWorld()&&!powerTarget&&!b.result&&!briefingOpen){e.preventDefault();performUpgrade(selectedWorld())}});
// Async locks cannot be awaited during page teardown. Save on the earlier
// visibility transition and await the explicit return-to-map operation.
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&!leaving&&!practice&&!b.result&&run)saveNow(false);
});
window.addEventListener('pagehide',e=>{if(!leaving&&!b.result&&run)saveNow(false);if(!e.persisted)living.destroy()});
window.addEventListener('pageshow',e=>{if(!e.persisted)return;arrivalMotion=[];clashMotion=[];if(starting){location.replace(mapURL);return}if(leaving){leaving=false;briefingControls(false)}});

const unseenBriefs=currentBriefs.filter(item=>!seenBriefs.has(item.id));if(!practice&&ready&&(trial||unseenBriefs.length))openBriefing('auto',unseenBriefs);
window.previewInspection=()=>({mastery:trial?b.trialStatus():null,practice,practiceDone:[...practiceDone],practiceHints,reducedMotion:reduce,combatNumbers:b.sites.map(s=>({site:s.id,owner:s.owner,...combatNumber(s)})),arrivalMotions:arrivalMotion.map(m=>({site:m.site,owner:m.owner,defender:m.defender,captured:m.captured,damage:m.damage,reinforcement:m.reinforcement,shielded:m.shielded,progress:motionProgress(m),duration:m.duration,beats:m.beats})),clashMotions:clashMotion.map(m=>({owner:m.owner,opponent:m.opponent,amount:m.amount,progress:motionProgress(m),duration:m.duration,pos:m.pos})),upgradeMotions:b.sites.flatMap(s=>{const m=upgradeVisual(s);return m?[{site:s.id,owner:s.owner,to:m.to,elapsedMs:m.linear*UPGRADE_MOTION_MS,weights:m.weights}]:[]}),colonyLabels:colonyLabelQueue.filter(z=>!z.kind||z.kind==='mycelium').map(({text,color})=>({text,color})),environmentLabels:colonyLabelQueue.map(({text,color,kind})=>({text,color,kind:kind||'mycelium'})),sporeEffects:fx.filter(f=>f.type==='spore').map(f=>({...f})),resultNextId,state:b.inspect(),paused,ready,pct,selected:[...selected],selectedFleet:[...selectedFleets][0]??null,selectedFleets:[...selectedFleets],level:level.id,zoom,pan:{...pan},sites:b.sites.map(s=>({...s,screen:position(s),radius:radius(s),visualRadius:visualRadius(s)})),fleets:b.fleets.map(f=>({...f,screen:position(f)})),width:W,height:H,solarReady,livingReady:living.ready,livingFrames:living.frameCount,powerTarget,saveProblem,upgrades:{...b.upgrades},terminalSaved:finishReceipt?.ok??null,powerFeedback:fx.map(f=>({type:f.type,id:f.id,owner:f.owner,affectedOwner:f.affectedOwner,pos:f.pos,from:f.from,to:f.to,amount:f.amount,hop:f.hop,borrowedPower:f.borrowedPower,direction:f.direction})),fleetStacks:fleetStacks.map(({ids,label,badge,center})=>({ids:[...ids],label,badge,center})),renderedFleetInfo:b.fleets.map(f=>({id:f.id,owner:f.owner,concealed:concealedHostile(f),visibleUnits:concealedHostile(f)?'?':Math.floor(f.units),ghostUnits:concealedHostile(f)?12:null,orbital:!!orbitalInfo(f),status:fleetStatus(f)})),briefingOpen,briefingMode,seenBriefs:[...seenBriefs],briefingIds:currentBriefs.map(x=>x.id),hiveBoostedIds:b.fleets.filter(hiveBoosted).map(f=>f.id),riftMarkers:b.zoneViews().filter(z=>z.kind==='rift').map(z=>({id:z.id,pair:z.pair,...riftMarker(z)})),observedTotals:{blue:b.total('blue'),orange:b.observedTotal?.('orange','blue')??b.total('orange'),violet:b.observedTotal?.('violet','blue')??b.total('violet')},demo});
