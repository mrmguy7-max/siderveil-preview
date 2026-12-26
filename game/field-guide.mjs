import {BIOMES} from './levels.mjs';
import {artForSkin,createArtRenderer} from './art.mjs';
const notes={
 starlight:['original','Conquer worlds and grow fleets.','Stellar fire • flowing comet-like fleets'],
 reef:['reef','Currents push traveling fleets along their direction.','Coral atolls • finned marine fleets'],
 verdant:['verdant','Thorn fields slow and damage passing fleets.','Living roots • luminous leaf-like fleets'],
 insectoid:['insectoid','Moving allied fleets near each other inside the hive move 35% faster.','Chitin shells • winged swarms'],
 microbial:['microbial','Park fleets in fertile growth to culture more units.','Cell colonies • drifting micro-organisms'],
 crystalline:['crystalline','Crystal shields reduce incoming force at worlds within their reach.','Crystal crowns • deliberate formations'],
 plasma:['plasma','Active storms slow and drift fleets, and suspend world production.','Charged plasma • electric streams'],
 fauna:['fauna','Moving fleets accelerate in the wake of wandering leviathans.','Cosmic life • schooling bioelectric fleets'],
 fungus:['fungus','Capture inside a charged colony to nourish up to two nearby allied worlds. Blooms have limited pulses.','Luminous mycelia • drifting spores'],
 warped:['warped','Paired spacefold rifts jump fleets once per order.','Fractured suns • distorted star trails']
};
const fleetFrame={original:'starlight-0',reef:'reef-0',verdant:'verdant-0',insectoid:'insectoid-0',microbial:'microbial-0',crystalline:'crystalline-0',plasma:'plasma-0',fauna:'fauna-0',fungus:'fungus-0',warped:'warped-0'};
function el(tag,className='',text){const n=document.createElement(tag);if(className)n.className=className;if(text)n.textContent=text;return n}
function pic(src,label){const f=el('figure','guide-image'),i=el('img');i.src=src;i.alt=label;i.loading='lazy';i.decoding='async';f.append(i,el('figcaption','',label));return f}
function sitePic(a,tier,label){const f=el('figure','guide-image'),img=el('img'),can=document.createElement('canvas');can.width=can.height=256;img.alt=label;img.src=a.texture;const g=can.getContext('2d'),renderer=createArtRenderer(g);renderer.load(a.id).then(ok=>{if(ok){renderer.drawSite({x:128,y:128,r:tier===1?66:77,owner:'blue',skin:a.id,t:0,reduce:true,tier,cap:5});img.src=can.toDataURL('image/png')}});f.append(img,el('figcaption','',label));return f}
export function renderFieldGuide(container,{showFinale=false}={}){
 if(!container)return;
 const list=el('div','av-guide-grid');
 for(const b of BIOMES){if(b.secret&&!showFinale)continue;const [skin,description,visual]=notes[b.id],a=artForSkin(skin),card=el('article','av-guide-card');card.dataset.biome=b.id;card.style.setProperty('--guide-accent',a.palette[0]);
  const hero=el('div','guide-hero');hero.style.backgroundImage=`linear-gradient(180deg,#06102211,#061022d9),url("art/${b.id}.webp")`;
  hero.append(el('p','guide-index',b.mechanicLabel),el('h2','',b.title));
  const art=el('div','guide-art');if(skin==='original'){art.append(sitePic(a,1,'Young world'),sitePic(a,5,'Mature world'))}else art.append(pic(a.young??a.texture,'Young world'),pic(a.texture,'Mature world'));art.append(pic('art/unit-'+fleetFrame[skin]+'.webp','Fleet'));
  const copy=el('div','guide-copy');copy.append(el('strong','',visual),el('p','',description));
  card.append(hero,art,copy);list.append(card);
 }
 container.replaceChildren(list);
}


