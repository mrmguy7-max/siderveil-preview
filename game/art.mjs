// Visual-only biome materials. No combat, progression or storage imports.
const B=(id,title,description)=>Object.freeze({id,title,background:'art/'+id+'.webp',description});
export const BIOME_ART=Object.freeze({
 starlight:B('starlight','Starlight','Luminous stellar plasma'),reef:B('reef','Celestial Reef','Translucent cosmic coral'),verdant:B('verdant','Verdant','Living galactic filaments'),insectoid:B('insectoid','Insectoid','Iridescent alien shells'),microbial:B('microbial','Microbial','Cellular nebula colonies'),crystalline:B('crystalline','Crystalline','Refractive star minerals'),plasma:B('plasma','Plasma','Charged ion currents'),fauna:B('fauna','Fauna','Bioelectric cosmic life'),fungus:B('fungus','Celestial Fungus','Bioluminescent fungal filaments'),warped:B('warped','Warped Starlight','Distorted spacetime')
});
const skin=(id,title,style,hue,colors)=>Object.freeze({id,title,style,hue,texture:'art/site-'+id+'.webp',young:!['original','aurora'].includes(id)?'art/site-'+id+'-young.webp':null,palette:Object.freeze(colors)});
const original=skin('original','Starlight','organic',0,['#71ffff','#0bdbde','#06384c']);
export const SKIN_ART=Object.freeze({
 original,starlight:original,aurora:skin('aurora','Aurora Crown','organic',0,['#e7e4ff','#a39cff','#35316b']),
 reef:skin('reef','Celestial Reef','ripple',8,['#c7ffff','#39c9fb','#064e6b']),
 verdant:skin('verdant','Living Canopy','branch',-24,['#d3ffd2','#51e995','#064b3a']),
 'verdant-mycelial':skin('verdant-mycelial','Mycelial Core','branch',42,['#f0deff','#a69cff','#423168']),
 insectoid:skin('insectoid','Chitin Shell','flutter',21,['#d4efff','#5eb9ff','#193d65']),
 'insectoid-lens':skin('insectoid-lens','Compound Lens','flutter',37,['#e7e4ff','#9b8bff','#29345f']),
 microbial:skin('microbial','Living Colony','colony',-37,['#d7ffcb','#65ef9c','#164f35']),
 crystalline:skin('crystalline','Prismatic Crystal','geometric',22,['#d9edff','#83b7ff','#192d70']),
 plasma:skin('plasma','Charged Plasma','stream',60,['#e9dcff','#b28dff','#45225c']),
 fauna:skin('fauna','Astral Fauna','school',-8,['#ffe4eb','#65e0d3','#4e4156']),
 fungus:skin('fungus','Celestial Fungus','spore',16,['#eadfff','#b5a1ff','#3f305b']),
 warped:skin('warped','Warped Starlight','distorted',29,['#f1daff','#ae87ff','#40215e'])
});
export const OWNER_RIMS=Object.freeze({blue:'#83ffff',orange:'#ffb34b',violet:'#ff91ee',neutral:'#d4d0de'});
const OWNER_COLORS=Object.freeze({orange:Object.freeze(['#fff0ae','#ff983d','#7c2105']),violet:Object.freeze(['#ffddff','#ed74e3','#7a236f']),neutral:Object.freeze(['#fff6e5','#bba9c7','#4b455d'])});
export const artForBiome=id=>BIOME_ART[id]??BIOME_ART.starlight;
export const backgroundFor=id=>artForBiome(id).background;
export const artForSkin=id=>SKIN_ART[id]??original;
export function skinFor(owner,playerSkin='original',biome='starlight',rivalStyle){return owner==='blue'?artForSkin(playerSkin).id:artForSkin(typeof rivalStyle==='string'?rivalStyle:biome).id}
export const paletteFor=(owner,playerSkin='original',biome='starlight',rivalStyle)=>owner==='blue'?artForSkin(playerSkin).palette:OWNER_COLORS[owner]??OWNER_COLORS.neutral;
export const swarmStyleFor=(owner,playerSkin='original',biome='starlight',rivalStyle)=>artForSkin(skinFor(owner,playerSkin,biome,rivalStyle)).style;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=2*Math.PI;
function seed(id,i,lane){let n=Math.imul((Number(id)||1)+1,1103515245)^Math.imul(i+1,1597334677)^Math.imul(lane+1,2246822519);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296}
function disc(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
const STYLES=Object.freeze({
 organic:{shape:'organic',stretch:1.12,wobble:1,tail:1.85},ripple:{shape:'reef',stretch:1.24,wobble:1.4,tail:1.5},
 branch:{shape:'leaf',stretch:1.22,wobble:1.2,tail:1.6},flutter:{shape:'insect',stretch:1.04,wobble:1.7,tail:1.25},
 colony:{shape:'cell',stretch:.88,wobble:1.15,tail:1.05},geometric:{shape:'crystal',stretch:1,wobble:0,tail:1.3},
 stream:{shape:'plasma',stretch:1.36,wobble:1.15,tail:2.5},school:{shape:'fauna',stretch:1.25,wobble:1.3,tail:1.8},
 distorted:{shape:'warp',stretch:1.16,wobble:1.7,tail:1.95},spore:{shape:'spore',stretch:.95,wobble:1.2,tail:1.45}
});
/* Material and maturity are presentation only. Asset cache, deterministic reveal
   and authored troop frames use no battle RNG, state mutation or save writes. */
const UNIT_FRAMES=Object.freeze({original:['starlight-0'],aurora:['starlight-0'],reef:['reef-0','reef-1'],verdant:['verdant-0'],'verdant-mycelial':['verdant-mycelial-0'],insectoid:['insectoid-0','insectoid-1','insectoid-2','insectoid-1'],'insectoid-lens':['insectoid-0','insectoid-1','insectoid-2','insectoid-1'],microbial:['microbial-0'],crystalline:['crystalline-0'],plasma:['plasma-0'],fauna:['fauna-0','fauna-1'],fungus:['fungus-0','fungus-1'],warped:['warped-0']});
const UNIT_RATE=Object.freeze({reef:3.1,insectoid:8.5,'insectoid-lens':8.5,fauna:3.8,fungus:2.6});
const maturity=tier=>clamp(Math.floor(Number(tier)||1),1,5);
// Authored Reef tiers preserve actual open-water geometry; interpolation would fill the mature crescent.
const REEF_STAGES=Object.freeze({2:'art/site-reef-tier-2.webp',3:'art/site-reef-tier-3.webp',4:'art/site-reef-tier-4.webp'});
const extent=(r,tier)=>Math.min((Math.max(23,r+9)-1)/1.12,r*[.99,1.06,1.13,1.20,1.27][maturity(tier)-1]);
export function createArtRenderer(ctx){
 const images=new Map(),materials=new Map(),sprites=new Map(),pending=new Map(),units=new Map(),trails=new Map(),mips=new WeakMap();
 function loadImage(key,path){if(!pending.has(key)){const img=new Image();images.set(key,img);pending.set(key,new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=path}))}return pending.get(key)}
 function load(id){const d=artForSkin(id),frames=UNIT_FRAMES[d.id]??UNIT_FRAMES.original;return Promise.all([loadImage(d.id,d.texture),...(d.young?[loadImage(d.id+'/young',d.young)]:[]),...(d.id==='reef'?Object.entries(REEF_STAGES).map(([tier,path])=>loadImage('reef/tier/'+tier,path)):[]),...new Set(frames)].map(x=>typeof x==='string'?loadImage('unit/'+x,'art/unit-'+x+'.webp'):x)).then(a=>a.every(Boolean))}
 function loaded(key){const img=images.get(key);return img?.complete&&img.naturalWidth?img:null}
 // Repeated half-size high-quality resampling is cached by source. This avoids
 // tiny tactical material becoming noisy alias patterns during 384→24px draws.
 function mip(source,cssWidth){let map=mips.get(source);if(!map){map=new Map([[source.width,source]]);mips.set(source,map)}let current=source;
  const tr=ctx.getTransform(),pixels=cssWidth*Math.max(1,Math.hypot(tr.a,tr.b));
  while(current.width>Math.max(16,pixels*2.15)){const n=Math.max(16,Math.round(current.width/2));if(!map.has(n)){const tile=document.createElement('canvas');tile.width=tile.height=n;const g=tile.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(current,0,0,n,n);map.set(n,tile)}current=map.get(n)}
  return current
 }
 function ownerFilter(g,d,owner){if(owner==='orange')g.filter='hue-rotate(194deg) saturate(1.35)';else if(owner==='violet')g.filter='hue-rotate(106deg) saturate(1.15)';else if(owner==='neutral')g.filter='grayscale(.88) sepia(.10) saturate(.72)';else if(d.hue)g.filter='hue-rotate('+d.hue+'deg) saturate(1.04)'}
 function coherentTint(g,d,owner,w,site=false){
  if(d.id==='original'||owner==='blue'&&!d.young)return;
  if(owner==='blue'&&d.id!=='reef')return;
  const im=g.getImageData(0,0,w,w),px=im.data,lo=owner==='orange'?[17,18,36]:owner==='violet'?[18,16,40]:owner==='neutral'?[18,25,39]:[4,28,43],mid=owner==='orange'?[192,80,40]:owner==='violet'?[133,74,170]:owner==='neutral'?[112,134,145]:[22,147,176],hi=owner==='orange'?[255,207,146]:owner==='violet'?[250,196,249]:owner==='neutral'?[210,225,227]:[204,247,255];
  const tint=owner==='neutral'?.70:owner==='blue'?(site&&d.id==='reef'?.22:.42):.78;
  for(let i=0;i<px.length;i+=4){if(!px[i+3])continue;let v=(Math.max(px[i],px[i+1],px[i+2])*.55+(px[i]+px[i+1]+px[i+2])/3*.45)/255;v=Math.pow(clamp((v-.06)/.89,0,1),.96);const k=v<.56?v/.56:(v-.56)/.44,a=v<.56?lo:mid,z=v<.56?mid:hi;for(let j=0;j<3;j++)px[i+j]=Math.round((a[j]+(z[j]-a[j])*k)*tint+px[i+j]*(1-tint))}
  g.putImageData(im,0,0);
 }
 function material(id,owner,tier=1){
  const d=artForSkin(id),level=maturity(tier),key=d.id+'/'+owner+'/'+level;if(materials.has(key))return materials.get(key);
  const mature=loaded(d.id),young=d.young?loaded(d.id+'/young'):null;if(!mature||d.young&&!young){load(d.id);return null}
  const tile=document.createElement('canvas');tile.width=tile.height=384;const g=tile.getContext('2d'),D=384;
  if(d.id==='reef'){
   const authored=level===1?young:level===5?mature:loaded('reef/tier/'+level);if(!authored){load(d.id);return null}
   ownerFilter(g,d,owner);g.drawImage(authored,0,0,D,D);g.filter='none';
  }else if(!young){ownerFilter(g,d,owner);g.drawImage(mature,0,0,D,D);g.filter='none'}
  else if(level===1){ownerFilter(g,d,owner);g.drawImage(young,0,0,D,D);g.filter='none'}
  else if(level===5){ownerFilter(g,d,owner);g.drawImage(mature,0,0,D,D);g.filter='none'}
  else{
   // Young core remains during growth; reveal progressively larger lobes and
   // mature structures by radius + directional growth mask, never a mere tint.
   const under=.96-(level-2)*.02,u=D*under;ownerFilter(g,d,owner);g.drawImage(young,(D-u)/2,(D-u)/2,u,u);g.filter='none';
   const overlay=document.createElement('canvas');overlay.width=overlay.height=D;const o=overlay.getContext('2d');ownerFilter(o,d,owner);o.drawImage(mature,0,0,D,D);o.filter='none';
   const im=o.getImageData(0,0,D,D),px=im.data,base=[0,0,.67,.82,.96][level],wave=[0,0,.13,.12,.08][level],seed=d.id.length*.73;
   for(let y=0;y<D;y++)for(let x=0;x<D;x++){let k=(y*D+x)*4;if(!px[k+3])continue;const X=(x-D/2)/(D/2),Y=(y-D/2)/(D/2),r=Math.hypot(X,Y),a=Math.atan2(Y,X),edge=base+wave*(.65*Math.sin(a*3+seed)+.35*Math.cos(a*5-seed));const alpha=clamp((edge-r)/.13+.55,0,1);px[k+3]=Math.round(px[k+3]*alpha)}
   o.putImageData(im,0,0);g.drawImage(overlay,0,0);
  }
  coherentTint(g,d,owner,D,true);materials.set(key,tile);return tile;
 }
 function siteEnvelope({r,tier=1,skin='original'}){return Math.min(Math.max(23,r+9)-1,Math.max(extent(r,tier)*1.12,maturity(tier)>=2?r*1.28:0))}
 function drawSite({x,y,r,owner='neutral',skin='original',t=0,reduce=false,tier=1,cap=5}){
  const d=artForSkin(skin),c=owner==='blue'?d.palette:OWNER_COLORS[owner]??OWNER_COLORS.neutral,rim=OWNER_RIMS[owner]??OWNER_RIMS.neutral,level=maturity(tier),phase=reduce?0:t,texture=material(d.id,owner,level),size=extent(r,level),solar=d.id==='original'||d.id==='aurora';
  ctx.save();ctx.translate(x,y);
  const glow=ctx.createRadialGradient(0,0,r*.35,0,0,size*1.65);glow.addColorStop(0,c[1]+'35');glow.addColorStop(.55,c[1]+'12');glow.addColorStop(1,c[1]+'00');ctx.fillStyle=glow;ctx.fillRect(-size*1.65,-size*1.65,size*3.3,size*3.3);
  if(texture){ctx.save();const rot=d.id==='reef'?.10*Math.sin((x+y)*.01+phase*.20):x*.005+y*.004+phase*(d.style==='geometric'?.006:.018);ctx.rotate(rot);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';ctx.drawImage(mip(texture,size*2),-size,-size,size*2,size*2);ctx.restore()}
  else {const g=ctx.createRadialGradient(-r*.25,-r*.28,0,0,0,size*.85);g.addColorStop(0,c[0]);g.addColorStop(.23,c[1]);g.addColorStop(.88,c[2]);g.addColorStop(1,c[0]);disc(ctx,0,0,size*.85,g)}
  // Compact and theme-specific orbital marks. These are never part of hits.
  const dec=Math.min(2.5,Math.max(1.2,r*.065)),orbit=Math.max(size*.72,Math.min(Math.max(23,r+9)-1-dec,r*1.28-dec)),a0=x*.01+phase*.28;
  if(solar){const count=6+level*2;for(let i=0;i<count;i++){let a=i*TAU/count+phase*.09+x*.01,h=.88+(.08+level*.025)*(.5+.5*Math.sin(i*7.21+phase*.8));ctx.strokeStyle=c[1]+(owner==='neutral'?'28':'62');ctx.lineWidth=i%4===0?1.25:.6;ctx.beginPath();ctx.moveTo(Math.cos(a)*size*.77,Math.sin(a)*size*.77);ctx.bezierCurveTo(Math.cos(a+.13)*size*h,Math.sin(a+.13)*size*h,Math.cos(a+.29)*size*.92,Math.sin(a+.29)*size*.92,Math.cos(a+.52)*size*.80,Math.sin(a+.52)*size*.80);ctx.stroke()}
   if(level>=3){for(let j=0;j<level-2;j++){let a=a0+j*TAU/(level-2);disc(ctx,Math.cos(a)*orbit,Math.sin(a)*orbit*.55,dec,rim+'bf')}}
  }else if(d.style==='ripple'&&level>=2){for(let j=0;j<Math.min(3,level-1);j++){let a=a0+j*2.3;disc(ctx,Math.cos(a)*orbit,Math.sin(a)*orbit*.52,dec,rim+'a8')}}
  else if(d.style==='colony'&&level>=3){for(let j=0;j<level+1;j++){let a=a0+j*.48;disc(ctx,Math.cos(a)*orbit,Math.sin(a)*orbit*.65,dec*.7,rim+'97')}}
  else if(d.style==='geometric'&&level>=3){ctx.strokeStyle=rim+'88';ctx.lineWidth=.85;for(let j=0;j<level-2;j++){let a=a0+j*2.15;ctx.beginPath();ctx.moveTo(Math.cos(a-.19)*orbit,Math.sin(a-.19)*orbit*.67);ctx.lineTo(Math.cos(a+.13)*orbit,Math.sin(a+.13)*orbit*.67);ctx.stroke()}}
  else if(d.style==='flutter'&&level>=4){for(let j=0;j<level-3;j++){let a=a0+j*2.8;ctx.save();ctx.translate(Math.cos(a)*orbit,Math.sin(a)*orbit*.65);ctx.rotate(a);ctx.fillStyle=rim+'94';ctx.beginPath();ctx.ellipse(0,0,dec*1.4,dec*.64,0,0,TAU);ctx.fill();ctx.restore()}}
  else if((d.style==='branch'||d.style==='spore')&&level>=3){for(let j=0;j<level-1;j++){let a=a0+j*.65;disc(ctx,Math.cos(a)*orbit,Math.sin(a)*orbit*.76,dec*.52,rim+'9a')}}
  else if(d.style==='school'&&level>=4){for(let j=0;j<level-3;j++){let a=a0+j*2.6;disc(ctx,Math.cos(a)*orbit,Math.sin(a)*orbit*.66,dec,rim+'a8')}}
  // A short luminous accent on the body edge reinforces faction without
  // drawing an identical circular ring through mature non-round silhouettes.
  if(level<=2||solar){ctx.strokeStyle=rim+'75';ctx.lineWidth=.75;ctx.beginPath();ctx.arc(0,0,size*.78,-.95,.62);ctx.stroke()}
  ctx.restore();
 }
 function unitMaterial(d,owner,frame){const key=frame+'/'+owner+'/'+d.id;if(units.has(key))return units.get(key);const img=loaded('unit/'+frame);if(!img){load(d.id);return null}const tile=document.createElement('canvas');tile.width=tile.height=128;const g=tile.getContext('2d');ownerFilter(g,d,owner);g.drawImage(img,0,0,128,128);g.filter='none';coherentTint(g,d,owner,128);units.set(key,tile);return tile}
 function tailSprite(c){const key=c[1];if(trails.has(key))return trails.get(key);const tile=document.createElement('canvas');tile.width=48;tile.height=16;const g=tile.getContext('2d'),grad=g.createLinearGradient(0,0,48,0);grad.addColorStop(0,c[1]+'00');grad.addColorStop(1,c[1]+'99');g.fillStyle=grad;g.beginPath();g.moveTo(0,8);g.quadraticCurveTo(25,2,48,7);g.lineTo(48,9);g.quadraticCurveTo(24,11,0,8);g.fill();trails.set(key,tile);return tile}
 function sprite(style,c,rim,bend){let key=style.shape+c[0]+c[1]+rim+bend;if(sprites.has(key))return sprites.get(key);const tile=document.createElement('canvas');tile.width=72;tile.height=36;const g=tile.getContext('2d'),aura=g.createRadialGradient(54,18,1,54,18,15);aura.addColorStop(0,rim+'d0');aura.addColorStop(.43,rim+'60');aura.addColorStop(1,rim+'00');g.fillStyle=aura;g.fillRect(38,3,31,30);
  let trail=g.createLinearGradient(0,18,56,18);trail.addColorStop(0,c[1]+'00');trail.addColorStop(.58,c[1]+'65');trail.addColorStop(1,c[1]+'df');g.fillStyle=trail;g.beginPath();g.moveTo(3,18+bend*10);g.quadraticCurveTo(27,18-bend*7,51,15);g.lineTo(55,21);g.quadraticCurveTo(26,19+bend*3,3,18+bend*10);g.closePath();g.fill();
  const p=style.shape;g.fillStyle=c[0];g.strokeStyle=rim;g.lineWidth=1.2;g.beginPath();
  if(p==='crystal'){g.moveTo(63,18);g.lineTo(50,12);g.lineTo(45,18);g.lineTo(50,24);g.closePath()}
  else if(p==='leaf'||p==='fauna'||p==='insect'){g.moveTo(62,18);g.quadraticCurveTo(55,8,45,18);g.quadraticCurveTo(55,28,62,18);g.closePath()}
  else if(p==='reef'){g.moveTo(61,18);g.bezierCurveTo(59,10,47,10,47,18);g.bezierCurveTo(47,26,59,26,61,18)}
  else if(p==='cell'){g.ellipse(54,18,5.5,5,0,0,TAU)}
  else if(p==='plasma'||p==='warp'){g.moveTo(63,18);g.quadraticCurveTo(51,8,48,18);g.quadraticCurveTo(52,27,63,18)}
  else g.ellipse(54,18,5.6,3.6,0,0,TAU);
  g.fill();g.stroke();
  if(['reef','leaf','fauna','insect','warp'].includes(p)){g.strokeStyle=c[0]+'ab';g.lineWidth=1.4;for(let j=-1;j<=1;j++){g.beginPath();g.moveTo(48,18+j*3);g.quadraticCurveTo(37,18+j*3+bend*6,29,18+j*6);g.stroke()}}
  g.fillStyle='#ffffffd0';g.beginPath();g.ellipse(55,17,2.5,1.45,0,0,TAU);g.fill();sprites.set(key,tile);return tile;
 }
 function drawFleet({x,y,heading=0,units=1,id=1,owner='blue',skin='original',moving=true,t=0,reduce=false,zoom=1,width=390,height=844}){
  const d=artForSkin(skin),style=STYLES[d.style]??STYLES.organic,c=owner==='blue'?d.palette:OWNER_COLORS[owner]??OWNER_COLORS.neutral,rim=OWNER_RIMS[owner]??OWNER_RIMS.neutral;
  const n=Math.min(34,Math.ceil(units));if(n<1)return;const size=clamp(Math.min(width,height)/125*zoom,1.8,4.2),phase=reduce?0:t,span=Math.min(24,Math.max(2.5,Math.sqrt(n)*4.35))*Math.min(1,Math.sqrt(zoom));
  const flow=moving?heading:0,co=Math.cos(flow),si=Math.sin(flow),opening=reduce?1:1+.08*Math.sin(phase*1.35+(Number(id)||1)),rows=Math.ceil(n/5);
  for(let i=0;i<n;i++){
   const r0=seed(id,i,0),r1=seed(id,i,1),r2=seed(id,i,2),r3=seed(id,i,3),a=i*2.399963+r0*.65+(moving?.14:.32)*Math.sin(phase*(.65+r1*.45)+r2*TAU);
   let r=Math.sqrt((i+.35)/n)*span*(.85+.15*r1)*opening,drift=reduce?0:Math.sin(phase*(1.2+r2*.7)+r3*TAU)*Math.min(3.5,span*.19)*style.wobble;
   let dx=Math.cos(a)*r*(moving?style.stretch:1)+(moving?drift*.55:drift),dy=Math.sin(a)*r*(moving?.76:1)+drift;
   let aim=moving?heading+(r3-.5)*.85+(reduce?0:.28*Math.sin(phase*(1.6+r2)+r1*TAU))*style.wobble:a+Math.PI*.5;
   if(style.shape==='crystal'){let row=Math.floor(i/5),col=i%5;dx=(row-(rows-1)/2)*span*2/Math.max(1,rows);dy=(col-(Math.min(5,n)-1)/2)*span*.37;aim=moving?heading:Math.PI/4}
   else if(style.shape==='reef'){dy+=Math.sin(phase*2.1+dx*.25)*span*.14;aim+=Math.sin(phase*2+dx*.23)*.24}
   else if(style.shape==='leaf'){dy+=Math.sin(dx*.22+phase*.8)*span*.17}
   else if(style.shape==='insect'){aim+=reduce?0:.42*Math.sin(phase*4.2+r2*TAU)}
   else if(style.shape==='cell'){dx*=.85;dy*=.92;aim=a+phase*.1}
   else if(style.shape==='plasma'){dx*=1.12;dy*=.78}
   else if(style.shape==='fauna'){dy+=Math.sin(phase*1.6+dx*.17+r0)*span*.17}
   else if(style.shape==='spore'){dx*=.92;dy+=Math.sin(a*2+phase*.7)*span*.13;}else if(style.shape==='warp'){dx+=Math.sin(a*3+phase*2)*span*.12;dy+=Math.cos(a*2-phase*1.5)*span*.12}
   const qx=x+co*dx-si*dy,qy=y+si*dx+co*dy,s=size*(.72+.43*r2),length=s*(moving?style.tail:1.22);
   ctx.save();ctx.translate(qx,qy);ctx.rotate(aim);ctx.globalAlpha=.83+.17*r0;
   const frames=UNIT_FRAMES[d.id]??UNIT_FRAMES.original,rate=UNIT_RATE[d.id]??1,index=reduce?0:Math.floor(phase*rate+r3*frames.length)%frames.length,body=unitMaterial(d,owner,frames[index]),bodyW=s*(['ripple','flutter','school','spore','stream'].includes(d.style)?3.9:3.45);
   if(body){if(moving){ctx.drawImage(tailSprite(c),-length*2.2,-s*.40,length*2.5,s*.8)}ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';ctx.drawImage(mip(body,bodyW),-bodyW/2,-bodyW/2,bodyW,bodyW)}
   else ctx.drawImage(sprite(style,c,rim,r1<.5?-1:1),-length*3,-s*1.05,length*4,s*2.1);
   ctx.restore();
  }
 }
 function ready(ids=Object.keys(SKIN_ART)){return Promise.all([...new Set(ids.map(k=>artForSkin(k).id))].map(load)).then(results=>results.every(Boolean))}
 return Object.freeze({drawSite,drawFleet,ready,load,siteEnvelope});
}

// Optional actual gas-advection background. Pure presentation, no game clock or state.
// The canvas is layered below the tactical canvas. Caller retains CSS fallback until ready.
const FLOW_MODES=Object.freeze({starlight:0,reef:1,verdant:2,insectoid:3,microbial:4,crystalline:5,plasma:6,fauna:7,warped:8,fungus:9});
export function createLivingBackground(canvas,biome='starlight',{reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,onReady=()=>{}}={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false});
 if(!gl){onReady(false);return {ready:false,destroy(){},setReduced(){}}}
 let active=false,dead=false,stopped=reduce,raf=0,stamp=0,first=0,ratio=1,count=0,texture=null,program=null,buf=null;
 const vs='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
 const fs=`precision mediump float;varying vec2 uv;uniform sampler2D image;uniform float time;uniform float ratio;uniform vec2 size;uniform float kind;uniform float moving;
 float maskCrystal(vec2 q){vec2 edge=min(q,1.-q);return smoothstep(.22,.32,edge.x)*smoothstep(.25,.33,edge.y);}
 void main(){vec2 q=vec2(uv.x,1.-uv.y);float ar=size.x/size.y;if(ar<1.){q=vec2(q.y,1.-q.x);ar=1./ar;}if(ar>ratio)q.y=(q.y-.5)*ratio/ar+.5;else q.x=(q.x-.5)*ar/ratio+.5;
 float t=time*.63;float amp=.018,speed=1.;if(kind==1.){amp=.022;speed=.85;}if(kind==2.){amp=.014;speed=.68;}if(kind==3.){amp=.010;speed=.55;}if(kind==4.){amp=.023;speed=.92;}if(kind==5.){amp=.021;speed=.65;}if(kind==6.){amp=.029;speed=1.35;}if(kind==7.){amp=.022;speed=.79;}if(kind==8.){amp=.030;speed=1.1;}if(kind==9.){amp=.020;speed=.72;}
 t*=speed;vec2 d=vec2(sin(q.y*9.+t)+.54*sin(q.x*12.+q.y*20.-t*.66),.86*sin(q.x*11.-t*.85)+.48*cos(q.x*22.+q.y*8.+t*.58));if(kind==4.||kind==8.)d+=.48*vec2(cos(q.y*16.-t*1.1),sin(q.x*17.+t*.88));
 vec2 edge=min(q,1.-q);vec2 offset=amp*d*moving*smoothstep(0.,.055,min(edge.x,edge.y));vec2 w=q+offset;
 // Hard crystal material occupies outer authored geometry. Gate both the
 // original and sampled locations, keeping edge facets exactly fixed.
 if(kind==5.)offset*=maskCrystal(q)*maskCrystal(w);
 w=clamp(q+offset,.001,.999);vec3 original=texture2D(image,q).rgb,advected=texture2D(image,w).rgb;
 vec3 color=mix(original,advected,moving);float lum=dot(original,vec3(.24,.62,.14));
 // Soft gas-only radiance, not a moving rigid picture or particle overlay.
 float cloud=sin(q.x*10.5+q.y*8.5+t*.55)*cos(q.x*4.3-q.y*11.+t*.72);
 float gas=smoothstep(.025,.15,lum)*(1.-smoothstep(.3,.58,lum));if(kind==5.)gas*=maskCrystal(q);
 color*=1.+moving*cloud*.10*gas;gl_FragColor=vec4(color,1.);}`;
 function compile(type,src){const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader}
 let uniforms;
 try{program=gl.createProgram();const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);uniforms=Object.fromEntries(['image','time','ratio','size','kind','moving'].map(k=>[k,gl.getUniformLocation(program,k)]));gl.uniform1i(uniforms.image,0)}
 catch(e){onReady(false);return {ready:false,destroy(){},setReduced(){}}}
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const scale=Math.min(1,960/Math.max(w,h)),W=Math.round(w*scale),H=Math.round(h*scale);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}}
 function render(ms){if(!active||dead)return;resize();gl.uniform1f(uniforms.time,stopped?0:(ms-first)/1000);gl.uniform1f(uniforms.ratio,ratio);gl.uniform2f(uniforms.size,canvas.width,canvas.height);gl.uniform1f(uniforms.kind,FLOW_MODES[biome]??0);gl.uniform1f(uniforms.moving,stopped?0:1);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);count++}
 function loop(ms){if(dead)return;if(!document.hidden&&(!stopped&&ms-stamp>=31||stopped&&count===0)){render(ms);stamp=ms}raf=requestAnimationFrame(loop)}
 const observer=new ResizeObserver(()=>{if(active){resize();render(performance.now())}});observer.observe(canvas);
 const img=new Image();img.onload=()=>{if(dead)return;try{ratio=img.width/img.height;gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);active=true;first=performance.now();render(first);onReady(true);raf=requestAnimationFrame(loop)}catch(e){active=false;onReady(false)}};img.onerror=()=>onReady(false);img.src=backgroundFor(biome);
 return {get ready(){return active},get frameCount(){return count},setReduced(value){stopped=!!value;if(active)render(performance.now())},destroy(){if(dead)return;dead=true;cancelAnimationFrame(raf);observer.disconnect();gl.deleteTexture(texture);gl.deleteBuffer(buf);gl.deleteProgram(program)}};
}
