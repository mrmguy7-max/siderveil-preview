// Presentation only. Model remains sole owner of elapsed time, retention and star thresholds.
const clock=s=>{const whole=Math.max(0,Math.ceil(s));return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')};
const percent=x=>Math.max(0,Math.min(100,Math.floor(x*100+1e-9)));
const exact=n=>Number(n.toFixed(1)).toLocaleString('en-US');
export function starGoalSnapshot(b,level){
 const elapsed=b.tick/20,deadline=level.par,remaining=deadline-elapsed,retained=b.retention(),target=level.retention,met=retained>=target,retainedText=percent(retained)+'%',targetText=Math.round(target*100)+'%';
 return {elapsed,deadline,remaining,retained,met,clockMissed:remaining<0,clockText:remaining<0?'3★ time missed':'3★ '+clock(remaining)+' left',retentionText:retainedText+' kept ('+targetText+' goal)',label:'Battle information and star goals. Elapsed '+elapsed.toFixed(2)+' seconds. '+(remaining<0?'Three-star deadline missed.':clock(remaining)+' remaining for three stars.')+' '+retainedText+' available units kept; '+targetText+' required. Open for details.'};
}
export function paintStarGoals(b,level,button,copy){const v=starGoalSnapshot(b,level);let time=copy.querySelector('.star-clock'),kept=copy.querySelector('.star-retention');if(!time||!kept){time=document.createElement('span');time.className='star-clock';kept=document.createElement('span');kept.className='star-retention';copy.replaceChildren(time,kept);copy.classList.add('live-star-goals')}if(time.textContent!==v.clockText)time.textContent=v.clockText;if(kept.textContent!==v.retentionText)kept.textContent=v.retentionText;time.dataset.missed=String(v.clockMissed);kept.dataset.missed=String(!v.met);const label='Battle information and star goals. '+Math.floor(v.elapsed)+' seconds elapsed. '+v.clockText+'. '+v.retentionText+'. Open for details.';if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);return v}
export function starGoalDetails(b,level,{live=false}={}){
 const v=starGoalSnapshot(b,level);const base='3★: win within '+level.par+'s and keep '+Math.round(level.retention*100)+'% of available units. Upgrades spend units, reducing both your remaining and available totals. Your kept percentage can drop. 2★: win within '+Number((level.par*1.8).toFixed(1))+'s.';
 if(!live)return base;
 const q=b.retentionBasis();return base+'\nNow: '+v.elapsed.toFixed(2)+'s elapsed; '+v.retentionText+'. Units available = '+exact(q.starting)+' starting + '+exact(q.generated)+' gained − '+exact(q.spent)+' invested. '+exact(q.remaining)+' remain.';
}
