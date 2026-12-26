// AetherVeil full preview: authored power catalogue. Every active has a model implementation.
const def=(id,group,title,target,ownership,cooldown,color,description,radius=0,duration=0)=>Object.freeze({id,group,title,target,ownership,cooldown,color,description,radius,duration,kind:'active'});
const defs=[
def('blink','Blink','Blink','fleet','friendly',22,'#9ad6ff','Jump one selected traveling fleet 88% toward its destination.'),
def('recall','Blink','Recall','fleet','friendly',26,'#b7caff','Return a selected fleet instantly to its nearest friendly world and merge its surviving units.'),
def('rift','Blink','Foldspace Rift','point','any',34,'#d4a6ff','A rift jumps friendly traveling fleets entering its radius toward their existing destinations.',.19,5),
def('gravity','Gravity','Gravity Well','point','any',26,'#b469ff','Pull rival fleets into the well. When it ends, affected survivors stop adrift and need a new destination.',.20,5),
def('orbital','Gravity','Orbital Lens','point','any',28,'#bd99ff','Catch rival fleets in a true orbit, then release them onto their original course. Placement determines the direction.',.20,5),
def('singularity','Gravity','Singularity','point','any',42,'#d994ff','A dense singularity pulls rivals toward its center and briefly stalls nearby movement.',.24,5),
def('stasis','Stasis','Time Fold','point','any',30,'#9de6ff','Freeze rival fleets and production within the fold. When free, fleets resume their original course.',.17,4),
def('chronosurge','Stasis','Chrono Surge','site','friendly',36,'#a8f7de','Requires another equipped power that will be ready within six seconds. Charge a held world; your next different power used in that window gets half its usual cooldown.',.20,6),
def('flare','Sunflare','Solar Flare','point','any',24,'#ffcf8c','A burst removes a limited number of rival fleet units in the chosen area.',.18),
def('corona','Sunflare','Corona','site','friendly',30,'#ffe2a2','Shield a friendly world with a finite shield that absorbs incoming rival units.',0,8),
def('heliostat','Sunflare','Heliostat','site','friendly',35,'#fff0a2','Concentrate sunlight to temporarily increase production at a selected friendly world.',0,8),
def('harvest','Sunflare','Harvest','site','neutral',32,'#d9ed9a','Convert up to eight units from a neutral world into a friendly fleet traveling to your nearest world.'),
def('arc','Sunflare','Plasma Arc','point','any',34,'#ffacbe','Strike a rival fleet, then chain to up to two nearby rival fleets. Damage falls from 10 to 8 to 6 units per link.',.24),
def('veil','Eclipse','Veil','point','any',29,'#a6b8e7','Conceal friendly fleet strength inside the field, not their positions. Rivals still react and clashes remain dangerous.',.20,4),
def('shadow','Eclipse','Shadowstep','fleet','friendly',27,'#b8a8f1','A selected fleet phases through hostile fleets for five seconds without losing momentum.'),
def('mass-eject','Eclipse','Mass Eject','site','rival',40,'#c6a2ff','Dislodge a portion of a rival world garrison into a parked fleet of its own owner. You must still capture the world.'),
def('surge','Tidal','Surge','point','any',26,'#75e8f0','Accelerate friendly traveling fleets in a current of energy.',.20,5),
def('tidewall','Tidal','Riptide','point','any',31,'#94e5ff','Sweeps each rival fleet onto a different world once. Placement sends them outward toward an ally, neutral world or opponent.',.20,5),
def('undertow','Tidal','Undertow','point','any',37,'#7fc5f3','Reverse nearby rival fleet momentum for a brief tactical opening.',.21,4)
];
export const POWER_DEFS=Object.freeze(Object.fromEntries(defs.map(p=>[p.id,p])));
const active=(id,cost,minClear,requires=null)=>Object.freeze({...POWER_DEFS[id],cost,minClear,requires,kind:'active',power:id});
const upgrade=(id,group,title,power,cost,minClear,requires,description)=>Object.freeze({id,group,title,power,cost,minClear,requires,description,kind:'upgrade',target:null,cooldown:null,color:POWER_DEFS[power].color});
export const SKILLS=Object.freeze([
active('gravity',1,1),
upgrade('blink-group','Blink','Formation Jump','blink',2,2,null,'Jump every selected traveling fleet together rather than one.'),
active('stasis',2,3),
upgrade('gravity-sling','Gravity','Slingshot','gravity',2,4,'gravity','Friendly fleets accelerate through your Gravity Well while affected rivals stop adrift when it ends.'),
upgrade('stasis-safe','Stasis','Safe Passage','stasis',2,5,'stasis','Friendly fleets inside Time Fold pass through rival fleets without mid-flight clashes.'),
active('recall',2,8),active('flare',3,10),active('surge',3,12),active('veil',3,15),active('orbital',3,18),active('corona',3,20),active('harvest',3,23),active('shadow',3,25),active('tidewall',3,28),active('heliostat',3,30),active('chronosurge',4,33),active('arc',4,36),active('mass-eject',4,42),active('undertow',4,47),active('singularity',5,54),active('rift',5,61),
upgrade('recall-group','Blink','Homeward Constellation','recall',3,26,'recall','Recall all selected traveling or parked fleets instead of only one.'),
upgrade('gravity-deep','Gravity','Event Horizon','singularity',3,65,'singularity','Rivals caught near the center remain stalled for longer; the field persists two seconds more.'),
upgrade('temporal-shelter','Stasis','Stillwater','chronosurge',3,46,'chronosurge','Friendly fleets inside the charged worldâ€™s time field phase through hostile fleets while the field lasts.'),
upgrade('flare-chain','Sunflare','Crownfire','flare',3,31,'flare','Solar Flare can also burn a nearby rival fleet outside its radius if damage remains: 18 total units, up to 7 per fleet.'),
upgrade('corona-reflect','Sunflare','Solar Mirror','corona',3,45,'corona','Corona absorbs more actual incoming units before fading.'),
upgrade('harvest-bloom','Sunflare','Star Harvest','harvest',3,40,'harvest','Harvest converts up to twelve neutral units instead of eight.'),
upgrade('veil-swarm','Eclipse','Night Crossing','veil',3,41,'veil','Friendly fleets stay concealed for two seconds after leaving Veil.'),
upgrade('surge-wave','Tidal','Cresting Tide','surge',3,43,'surge','Surge also carries friendly parked fleets toward the center of the current.'),
upgrade('rift-group','Blink','Constellation Gate','rift',4,72,'rift','Friendly fleets passing through Foldspace Rift travel farther toward their destinations.')
]);
const known=new Set(SKILLS.map(x=>x.id)),activeIds=new Set(Object.keys(POWER_DEFS));
export const allPowerIds=Object.freeze([...activeIds]);
export function validSkills(ids){return Array.isArray(ids)&&ids.length<=SKILLS.length&&new Set(ids).size===ids.length&&ids.every(x=>known.has(x))&&ids.every(x=>{const n=SKILLS.find(s=>s.id===x);return !n.requires||ids.includes(n.requires)})}
export function ownedPowerIds(ids=[]){const s=new Set(ids);return allPowerIds.filter(id=>id==='blink'||s.has(id))}
export function defaultLoadout(ids=[]){return ownedPowerIds(ids).slice(0,3)}
export function validLoadout(loadout,ids=[]){return Array.isArray(loadout)&&loadout.length>=1&&loadout.length<=3&&new Set(loadout).size===loadout.length&&loadout.every(id=>ownedPowerIds(ids).includes(id))}
export function normalizeLoadout(loadout,ids=[]){if(loadout==null)return defaultLoadout(ids);if(!validLoadout(loadout,ids))throw Error('Equip one to three owned powers');return [...loadout]}
export function grade(report,level){if(!report||report.winner!=='blue')return 0;return report.time<=level.par&&report.retention>=level.retention?3:report.time<=level.par*1.8?2:1}


// Units consumed by paid upgrades are removed from the available combat pool.
export function combatRetention({starting,generated,spent,remaining}){return Math.max(0,Math.min(1,remaining/Math.max(1,starting+generated-spent)))}
// Preserve historical v1 receipts; never retroactively regrade earned stars. V2
// records the auditable denominator inputs and successful paid upgrade counter.
export function validGradingReceipt(report,g){
 const finite=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max,integer=(n,min,max)=>Number.isInteger(n)&&finite(n,min,max);
 if(!g||!finite(g.par,1,1e6)||!finite(g.retention,0,1)||report.stars!==grade(report,g))return false;
 if(g.version===1)return true;
 if(g.version!==2||!finite(g.starting,0,1e7)||!finite(g.generated,0,1e7)||!finite(g.remaining,0,1e7)||!integer(g.spent,0,1e7)||!integer(report.upgrades?.blue,0,1e7)||report.upgradeSpent?.blue!==g.spent)return false;
 if(g.spent<10*report.upgrades.blue||g.spent>28*report.upgrades.blue||g.spent>g.starting+g.generated+1e-7||g.remaining>g.starting+g.generated-g.spent+1e-6)return false;
 return report.retention===combatRetention(g);
}
