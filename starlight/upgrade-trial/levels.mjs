const row=(id,owner,units,x,y,rate,cap)=>({id,owner,units,x,y,rate,cap,development:1});
export const LEVELS=[{id:1,title:'Worldforge Trial',tag:'Grow worlds or marshal fleets',brief:'Tap a friendly world to upgrade its production using local units. Developed worlds keep their level when captured.',par:80,retention:.4,ai:[7,5.8,.52],sites:[row('a','blue',42,.18,.36,1,3),row('b','blue',24,.28,.82,.9,1),row('n','neutral',12,.47,.14,.82,5),row('r','neutral',9,.52,.65,.8,2),row('s','neutral',8,.43,.86,.75,1),row('e','orange',33,.77,.28,1,3),row('f','orange',24,.85,.73,.9,2)]}];
export const getLevel=n=>Number(n)===1?LEVELS[0]:null;export const SKILLS=[];export const RELEASED=1;export const grade=()=>0;
export const cost=tier=>[0,10,16,22,28][tier]??null;
export const production=s=>s.rate*(1+.4*(s.development-1));
