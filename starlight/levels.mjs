// Ten intentionally separate Starlight battlefields. Initial asset/owner values are disclosed in-game.
const row=(id,owner,units,x,y,rate=1)=>({id,owner,units,x,y,rate});
const B=(id,n,x,y,r=1)=>row(id,'blue',n,x,y,r),N=(id,n,x,y,r=.75)=>row(id,'neutral',n,x,y,r),E=(id,n,x,y,r=.8)=>row(id,'orange',n,x,y,r);
export const LEVELS=Object.freeze([
{title:'First Starlight',tag:'Learn to capture',brief:'Capture the nearby moon, then send reinforcements toward the rival suns.',par:35,retention:.45,ai:[9,7.6,.48],sites:[B('a',36,.17,.62,1.15),B('b',19,.36,.84,.88),N('n',8,.43,.30,.75),E('e',15,.76,.23,.72),E('f',13,.83,.69,.65)]},
{title:'The Lantern Drift',tag:'Choose an approach',brief:'Two neutral moons offer different entrances to a loose rival pair. Gather a fleet before committing.',par:45,retention:.45,ai:[8,7,.52],sites:[B('a',36,.18,.34,1.12),B('b',23,.29,.83,.95),N('n',10,.47,.51,.8),N('r',7,.56,.15,.7),E('e',19,.79,.23,.78),E('f',16,.84,.77,.72)]},
{title:'Silver Shoals',tag:'Stage then converge',brief:'A crescent of moons divides the approach. Park a fleet in open space and redirect it when a path opens.',par:50,retention:.43,ai:[7.5,6.8,.52],sites:[B('a',40,.14,.69,1.15),B('b',23,.28,.2,.93),N('n',12,.43,.42,.8),N('r',8,.55,.82,.72),N('s',8,.65,.17,.7),E('e',23,.83,.33,.8),E('f',19,.85,.76,.75)]},
{title:'Twin Arcs',tag:'Launch from both sides',brief:'The two rival arms converge on the center. A lasso can select several friendly worlds and fleets.',par:55,retention:.42,ai:[7,6.3,.55],sites:[B('a',33,.18,.17,1.04),B('b',26,.20,.76,.95),B('c',15,.40,.53,.85),N('n',13,.54,.12,.8),N('r',9,.54,.88,.73),E('e',20,.76,.38,.87),E('f',19,.83,.72,.75),E('g',15,.86,.13,.77)]},
{title:'The Hollow Sun',tag:'Exploit the center',brief:'A ring of smaller suns surrounds one neutral center. Capture it or circle around the defenders.',par:60,retention:.42,ai:[6.5,6,.54],sites:[B('a',40,.17,.5,1.1),B('b',22,.31,.82,.93),N('n',16,.49,.5,.9),N('r',8,.39,.14,.72),E('e',19,.67,.15,.77),E('f',22,.84,.5,.85),E('g',18,.7,.82,.75)]},
{title:'Veilbreak',tag:'Hold a reserve',brief:'Two tempting moons and a far rival flank. A reserve in space can redirect without waiting for a new dispatch.',par:65,retention:.40,ai:[6,5.8,.58],sites:[B('a',42,.14,.21,1.12),B('b',29,.2,.78,.98),N('n',12,.38,.44,.83),N('r',9,.48,.15,.76),N('s',10,.61,.8,.78),E('e',23,.72,.44,.85),E('f',19,.86,.19,.76),E('g',15,.88,.8,.76)]},
{title:'Crescent Crossing',tag:'Time a split attack',brief:'The rival occupies a crescent. Time a split attack and use a power on the moving fleets.',par:70,retention:.39,ai:[5.8,5.4,.58],sites:[B('a',42,.16,.47,1.14),B('b',30,.33,.81,.96),N('n',16,.36,.14,.83),N('r',12,.51,.50,.80),N('s',9,.65,.87,.72),E('e',25,.68,.17,.9),E('f',19,.85,.40,.78),E('g',19,.85,.73,.78)]},
{title:'Aurora Fork',tag:'Change direction',brief:'Three friendly worlds start separated. Reposition the wing that has the advantage and keep the other safe.',par:75,retention:.39,ai:[5.3,5.1,.60],sites:[B('a',31,.14,.19,1.08),B('b',27,.17,.81,.98),B('c',19,.39,.53,.9),N('n',13,.52,.15,.77),N('r',11,.54,.85,.78),E('e',21,.71,.44,.87),E('f',19,.85,.17,.8),E('g',18,.86,.79,.78),N('s',8,.45,.30,.7)]},
{title:'The Long Dusk',tag:'Pressure several fronts',brief:'The rival holds four smaller suns. Avoid sending every fleet to the same target; watch openings develop.',par:82,retention:.38,ai:[5,4.8,.62],sites:[B('a',34,.12,.49,1.08),B('b',27,.29,.16,.98),B('c',21,.31,.85,.93),N('n',13,.46,.43,.8),N('r',10,.57,.14,.76),N('s',11,.57,.85,.76),E('e',21,.76,.12,.83),E('f',20,.78,.48,.85),E('g',18,.87,.77,.77),E('h',17,.62,.64,.78)]},
{title:'Crown of Starlight',tag:'The last constellation',brief:'The final constellation is a scattered crown. Converge, redirect, and combine your learned powers when the rival commits.',par:90,retention:.36,ai:[4.8,4.5,.64],sites:[B('a',35,.12,.20,1.10),B('b',28,.17,.79,1),B('c',21,.37,.47,.91),N('n',15,.43,.12,.78),N('r',12,.45,.87,.77),N('s',13,.62,.49,.82),E('e',22,.74,.16,.88),E('f',23,.87,.44,.88),E('g',20,.81,.82,.8),E('h',16,.58,.72,.77)]}
].map((l,i)=>Object.freeze({...l,id:i+1,sites:Object.freeze(l.sites.map(Object.freeze))})));
export const getLevel=n=>LEVELS.find(l=>l.id===Number(n))??null;
export const SKILLS=Object.freeze([
 {id:'gravity',group:'Gravity',title:'Gravity Well',cost:1,minClear:1,description:'Place a well that bends nearby rival fleets off course. Their original destination remains.',requires:null},
 {id:'blink-group',group:'Blink',title:'Formation Jump',cost:2,minClear:2,description:'Blink every selected moving fleet together, rather than just one.',requires:null},
 {id:'stasis',group:'Stasis',title:'Time Fold',cost:2,minClear:3,description:'Place a short field that freezes nearby rival fleets and their production.',requires:null},
 {id:'gravity-sling',group:'Gravity',title:'Slingshot',cost:2,minClear:4,description:'Your fleets traveling through a Gravity Well accelerate while rivals are displaced.',requires:'gravity'},
 {id:'stasis-safe',group:'Stasis',title:'Safe Passage',cost:2,minClear:5,description:'Your fleets inside Time Fold pass through rival fleets without mid-flight clashes.',requires:'stasis'}
]);
export const MASTERY={stars:25,clears:10};
export function grade(report,level){if(!report||report.winner!=='blue')return 0;return report.time<=level.par&&report.retention>=level.retention?3:report.time<=level.par*1.8?2:1}


export const RELEASED=10;
