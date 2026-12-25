// Visual-only biome materials. No combat, progression or storage imports.
const B=(id,title,description)=>Object.freeze({id,title,background:'art/'+id+'.webp',description});
export const BIOME_ART=Object.freeze({
 starlight:B('starlight','Starlight','Luminous stellar plasma'),reef:B('reef','Celestial Reef','Translucent cosmic coral'),verdant:B('verdant','Verdant','Living galactic filaments'),insectoid:B('insectoid','Insectoid','Iridescent alien shells'),microbial:B('microbial','Microbial','Cellular nebula colonies'),crystalline:B('crystalline','Crystalline','Refractive star minerals'),plasma:B('plasma','Plasma','Charged ion currents'),fauna:B('fauna','Fauna','Bioelectric cosmic life'),warped:B('warped','Warped Starlight','Distorted spacetime')
});
const skin=(id,title,style,hue,colors)=>Object.freeze({id,title,style,hue,texture:'art/site-'+id+'.webp',palette:Object.freeze(colors)});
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
 distorted:{shape:'warp',stretch:1.16,wobble:1.7,tail:1.95}
});
export function createArtRenderer(ctx){
 const images=new Map(),materials=new Map(),sprites=new Map(),pending=new Map();
 function load(id){const d=artForSkin(id);if(!pending.has(d.id)){const img=new Image();images.set(d.id,img);pending.set(d.id,new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=d.texture}))}return pending.get(d.id)}
 function material(id,owner){const d=artForSkin(id),key=d.id+'/'+owner;if(materials.has(key))return materials.get(key);const img=images.get(d.id);if(!img?.complete||!img.naturalWidth){load(d.id);return null}
  const tile=document.createElement('canvas');tile.width=tile.height=384;const g=tile.getContext('2d');
  if(owner==='orange')g.filter='hue-rotate(194deg) saturate(1.35)';else if(owner==='violet')g.filter='hue-rotate(106deg) saturate(1.15)';else if(owner==='neutral')g.filter='grayscale(.94) sepia(.18) saturate(.72)';else if(d.hue)g.filter='hue-rotate('+d.hue+'deg) saturate(1.04)';
  g.drawImage(img,0,0,384,384);g.filter='none';
  // Owner dominance: preserve material highlights, but remove conflicting interior
  // hues from generated faction variants. The legacy solar tint is unchanged.
  if(d.id==='reef'){
   // Keep the reef's broad organic material contrast beneath the faction rim.
   // Dark channels and bright pearl/coral ridges remain visually separate.
   const im=g.getImageData(0,0,384,384),px=im.data,lo=owner==='orange'?[17,18,36]:owner==='violet'?[18,16,40]:owner==='neutral'?[18,25,39]:[4,28,43],mid=owner==='orange'?[192,80,40]:owner==='violet'?[133,74,170]:owner==='neutral'?[112,134,145]:[22,147,176],hi=owner==='orange'?[255,207,146]:owner==='violet'?[250,196,249]:owner==='neutral'?[210,225,227]:[204,247,255];
   for(let i=0;i<px.length;i+=4){if(!px[i+3])continue;let v=(Math.max(px[i],px[i+1],px[i+2])*.55+(px[i]+px[i+1]+px[i+2])/3*.45)/255;v=Math.pow(clamp((v-.06)/.89,0,1),.96);const k=v<.56?v/.56:(v-.56)/.44,a=v<.56?lo:mid,z=v<.56?mid:hi;for(let j=0;j<3;j++)px[i+j]=Math.round((a[j]+(z[j]-a[j])*k)*.8+px[i+j]*.2)}
   g.putImageData(im,0,0);
  }else if(d.id!=='original'&&(owner==='orange'||owner==='violet')){
   const im=g.getImageData(0,0,384,384),px=im.data,lo=owner==='orange'?[37,9,4]:[28,8,42],mid=owner==='orange'?[235,102,21]:[209,57,179],hi=owner==='orange'?[255,244,170]:[255,224,255];
   for(let i=0;i<px.length;i+=4){if(!px[i+3])continue;const v=(Math.max(px[i],px[i+1],px[i+2])*.55+(px[i]+px[i+1]+px[i+2])/3*.45)/255,k=v<.62?v/.62:(v-.62)/.38,a=v<.62?lo:mid,z=v<.62?mid:hi;for(let j=0;j<3;j++)px[i+j]=Math.round((a[j]+(z[j]-a[j])*k)*.84+px[i+j]*.16)}
   g.putImageData(im,0,0);
  }
  // Feather only the generated transparent atlas boundary; preserve original solar source.
  if(d.id!=='original'){g.globalCompositeOperation='destination-in';const edge=g.createRadialGradient(192,192,173,192,192,192);edge.addColorStop(0,'#ffffffff');edge.addColorStop(1,'#ffffff00');g.fillStyle=edge;g.fillRect(0,0,384,384)}
  materials.set(key,tile);return tile;
 }
 function drawSite({x,y,r,owner='neutral',skin='original',t=0,reduce=false}){
  const d=artForSkin(skin),c=owner==='blue'?d.palette:OWNER_COLORS[owner]??OWNER_COLORS.neutral, rim=OWNER_RIMS[owner]??OWNER_RIMS.neutral;
  const phase=reduce?0:t,texture=material(d.id,owner);
  ctx.save();ctx.translate(x,y);
  const glow=ctx.createRadialGradient(0,0,r*.55,0,0,r*2.35);glow.addColorStop(0,c[1]+'4c');glow.addColorStop(.55,c[1]+'16');glow.addColorStop(1,c[1]+'00');ctx.fillStyle=glow;ctx.fillRect(-r*2.35,-r*2.35,r*4.7,r*4.7);
  ctx.save();ctx.rotate(-.3);
  ctx.strokeStyle=rim+'66';ctx.lineWidth=.75;for(let j=0;j<2;j++){ctx.beginPath();ctx.ellipse(0,0,r*(1.55+j*.34),r*(.56+j*.19),0,0,TAU);ctx.stroke()}
  for(let j=0;j<4;j++){let a=phase*.52+j*1.57+x*.01;disc(ctx,Math.cos(a)*r*1.75,Math.sin(a)*r*.70,Math.max(1.4,r*.07),rim+'d9')}
  ctx.restore();
  if(texture){const s=d.id==='original'?r*1.34:r*1.16;ctx.save();ctx.rotate(x*.005+y*.004+phase*.022);ctx.drawImage(texture,-s,-s,s*2,s*2);ctx.restore()}
  else {const g=ctx.createRadialGradient(-r*.25,-r*.28,0,0,0,r);g.addColorStop(0,c[0]);g.addColorStop(.23,c[1]);g.addColorStop(.88,c[2]);g.addColorStop(1,c[0]);disc(ctx,0,0,r,g)}
  // Stable faction outline independently from the cosmetic material, never from skin hue.
  ctx.strokeStyle=rim+'be';ctx.lineWidth=owner==='neutral'?.8:1.25;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
  if(d.id==='original'){for(let i=0;i<14;i++){let a=i*Math.PI/7+phase*.12+x*.01,h=1.02+.24*(.5+.5*Math.sin(i*7.21+phase*.8));ctx.strokeStyle=c[1]+(owner==='neutral'?'26':'53');ctx.lineWidth=i%4===0?1.45:.65;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.91,Math.sin(a)*r*.91);ctx.bezierCurveTo(Math.cos(a+.13)*r*h*1.5,Math.sin(a+.13)*r*h*1.5,Math.cos(a+.3)*r*h*.9,Math.sin(a+.3)*r*h*.85,Math.cos(a+.58)*r*.94,Math.sin(a+.58)*r*.94);ctx.stroke()}}
  ctx.restore();
 }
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
   else if(style.shape==='warp'){dx+=Math.sin(a*3+phase*2)*span*.12;dy+=Math.cos(a*2-phase*1.5)*span*.12}
   const qx=x+co*dx-si*dy,qy=y+si*dx+co*dy,s=size*(.72+.43*r2),length=s*(moving?style.tail:1.22);
   ctx.save();ctx.translate(qx,qy);ctx.rotate(aim);ctx.globalAlpha=.83+.17*r0;ctx.drawImage(sprite(style,c,rim,r1<.5?-1:1),-length*3,-s*1.05,length*4,s*2.1);ctx.restore();
  }
 }
 function ready(ids=Object.keys(SKIN_ART)){return Promise.all([...new Set(ids.map(k=>artForSkin(k).id))].map(load)).then(results=>results.every(Boolean))}
 return Object.freeze({drawSite,drawFleet,ready,load});
}

// Optional actual gas-advection background. Pure presentation, no game clock or state.
// The canvas is layered below the tactical canvas. Caller retains CSS fallback until ready.
const FLOW_MODES=Object.freeze({starlight:0,reef:1,verdant:2,insectoid:3,microbial:4,crystalline:5,plasma:6,fauna:7,warped:8});
export function createLivingBackground(canvas,biome='starlight',{reduce=matchMedia('(prefers-reduced-motion:reduce)').matches,onReady=()=>{}}={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false});
 if(!gl){onReady(false);return {ready:false,destroy(){},setReduced(){}}}
 let active=false,dead=false,stopped=reduce,raf=0,stamp=0,first=0,ratio=1,count=0,texture=null,program=null,buf=null;
 const vs='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
 const fs=`precision mediump float;varying vec2 uv;uniform sampler2D image;uniform float time;uniform float ratio;uniform vec2 size;uniform float kind;uniform float moving;
 float maskCrystal(vec2 q){vec2 edge=min(q,1.-q);return smoothstep(.22,.32,edge.x)*smoothstep(.25,.33,edge.y);}
 void main(){vec2 q=vec2(uv.x,1.-uv.y);float ar=size.x/size.y;if(ar<1.){q=vec2(q.y,1.-q.x);ar=1./ar;}if(ar>ratio)q.y=(q.y-.5)*ratio/ar+.5;else q.x=(q.x-.5)*ar/ratio+.5;
 float t=time*.63;float amp=.018,speed=1.;if(kind==1.){amp=.022;speed=.85;}if(kind==2.){amp=.014;speed=.68;}if(kind==3.){amp=.010;speed=.55;}if(kind==4.){amp=.023;speed=.92;}if(kind==5.){amp=.021;speed=.65;}if(kind==6.){amp=.029;speed=1.35;}if(kind==7.){amp=.022;speed=.79;}if(kind==8.){amp=.030;speed=1.1;}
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
