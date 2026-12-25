export const BIOMES=Object.freeze({
 starlight:{title:'First Starlight',kind:'star',sites:[['a','blue',36,.17,.62,1.15],['b','blue',19,.36,.84,.88],['n','neutral',8,.43,.30,.75],['e','orange',15,.76,.23,.72],['f','orange',13,.83,.69,.65]]},
 reef:{title:'Celestial Reef',kind:'reef',sites:[['a','blue',38,.20,.32,1.12],['b','blue',22,.29,.78,.88],['n','neutral',9,.46,.47,.78],['r','neutral',7,.64,.82,.67],['e','orange',15,.77,.20,.73],['f','orange',14,.86,.61,.65]]},
 verdant:{title:'Verdant Reach',kind:'verdant',sites:[['a','blue',39,.15,.28,1.13],['b','blue',21,.32,.65,.88],['n','neutral',8,.53,.16,.75],['r','neutral',10,.49,.83,.78],['e','orange',16,.76,.42,.72],['f','orange',13,.86,.78,.65]]},
 crystal:{title:'Crystal Rift',kind:'crystal',sites:[['a','blue',38,.19,.78,1.15],['b','blue',22,.32,.29,.88],['n','neutral',9,.53,.54,.75],['r','neutral',7,.69,.17,.68],['e','orange',16,.83,.32,.72],['f','orange',14,.76,.83,.65]]}
});
export class Battle{
constructor(biome='starlight'){this.biome=Object.hasOwn(BIOMES,biome)?biome:'starlight';this.sites=BIOMES[this.biome].sites.map(([id,owner,units,x,y,rate])=>({id,owner,units,x,y,rate}));this.fleets=[];this.time=0;this.cooldown=0;this.nextAI=9;this.seq=0;this.orders=0;this.captures=0;this.blinks=0;this.events=[];this.result=null;}
site(id){return this.sites.find(s=>s.id===id)}
destination(f){return f.target.site?this.site(f.target.site):f.target}
valid(d){return d&&(d.site?!!this.site(d.site):Number.isFinite(d.x)&&Number.isFinite(d.y)&&d.x>=0&&d.x<=1&&d.y>=0&&d.y<=1)}
total(owner){return this.sites.filter(s=>s.owner===owner).reduce((n,s)=>n+s.units,0)+this.fleets.filter(f=>f.owner===owner).reduce((n,f)=>n+f.units,0)}
send(ids,d,pct=75,owner='blue'){if(this.result||!this.valid(d)||![25,50,75,100].includes(pct))return false;let n=0;for(const id of new Set(ids)){const s=this.site(id);if(!s||s.owner!==owner||d.site===id)continue;const units=Math.floor(s.units*pct/100);if(units<1)continue;s.units-=units;this.fleets.push({id:++this.seq,owner,units,x:s.x,y:s.y,target:{...d},moving:true});n++}if(owner==='blue'&&n)this.orders++;return n>0}
redirect(id,d){if(this.result||!this.valid(d))return false;const f=this.fleets.find(f=>f.id===id&&f.owner==='blue');if(!f)return false;f.target={...d};f.moving=true;this.orders++;return true}
blink(id){if(this.result||this.cooldown>0)return false;let f=this.fleets.find(f=>f.id===id&&f.owner==='blue'&&f.moving);if(!f)return false;let z=this.destination(f),from={x:f.x,y:f.y};f.x+=(z.x-f.x)*.88;f.y+=(z.y-f.y)*.88;this.cooldown=22;this.blinks++;this.events.push({type:'blink',from,to:{x:f.x,y:f.y},pos:from,owner:'blue'});return true}
drain(){return this.events.splice(0)}
arrive(f){const s=this.site(f.target.site);if(!s){f.moving=false;return}if(s.owner===f.owner){s.units+=f.units}else{if(f.units>s.units){s.owner=f.owner;s.units=f.units-s.units;if(f.owner==='blue')this.captures++;this.events.push({type:'capture',owner:f.owner,pos:{x:s.x,y:s.y}})}else{s.units-=f.units}}
this.events.push({type:'arrival',owner:f.owner,pos:{x:s.x,y:s.y}});f.units=0}
ai(){const own=this.sites.filter(s=>s.owner==='orange'&&s.units>=9);if(!own.length)return;let targets=this.sites.filter(s=>s.owner!=='orange');if(!targets.length)return;let choice=null;for(const s of own)for(const z of targets){let d=Math.hypot(z.x-s.x,z.y-s.y),cost=z.units+d*7-(z.owner==='neutral'?4:0),score=s.units*.6-cost;if(!choice||score>choice.score)choice={s,z,score}}if(choice&&choice.score>-3)this.send([choice.s.id],{site:choice.z.id},50,'orange')}
step(dt){if(this.result||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.25);this.time+=dt;this.cooldown=Math.max(0,this.cooldown-dt);for(const s of this.sites)if(s.owner!=='neutral')s.units=Math.min(90,s.units+s.rate*dt);if(this.time>=this.nextAI){this.nextAI+=6.5;this.ai()}
for(const f of this.fleets){if(!f.moving)continue;let z=this.destination(f),dx=z.x-f.x,dy=z.y-f.y,dist=Math.hypot(dx,dy),step=.105*dt;if(dist<=step+.008){f.x=z.x;f.y=z.y;this.arrive(f)}else{f.x+=dx/dist*step;f.y+=dy/dist*step}}
for(let i=0;i<this.fleets.length;i++)for(let j=i+1;j<this.fleets.length;j++){let a=this.fleets[i],b=this.fleets[j];if(a.owner===b.owner||a.units<=0||b.units<=0||Math.hypot(a.x-b.x,a.y-b.y)>.025)continue;let n=Math.min(a.units,b.units,Math.max(1,Math.floor(dt*28)));a.units-=n;b.units-=n;this.events.push({type:'clash',owner:a.owner,pos:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}})}
this.fleets=this.fleets.filter(f=>f.units>0);for(const owner of ['blue','orange'])if(!this.sites.some(s=>s.owner===owner)&&!this.fleets.some(f=>f.owner===owner))this.result=owner==='blue'?'orange':'blue'}
inspect(){return{time:this.time,cooldown:this.cooldown,orders:this.orders,captures:this.captures,blinks:this.blinks,result:this.result,blue:this.total('blue'),orange:this.total('orange')}}
}

