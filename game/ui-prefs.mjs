// Presentation preferences, intentionally outside campaign/playtest storage.
// OS preference is authoritative until the player explicitly chooses a mode.
export const MOTION_KEY='aetherveil.ui.motion.v1';
const valid=v=>['system','reduce','full'].includes(v);
const media=matchMedia('(prefers-reduced-motion: reduce)'), listeners=new Set();
let mode='system';
function load(){try{const raw=localStorage.getItem(MOTION_KEY);return valid(raw)?raw:'system'}catch{return 'system'}}
mode=load();
export const motionMode=()=>mode;
export const reducedMotion=()=>mode==='reduce'||mode==='system'&&media.matches;
function emit(){document.documentElement.dataset.reducedMotion=String(reducedMotion());for(const cb of listeners){try{cb(reducedMotion(),mode)}catch{}}}
export function setMotionMode(value){if(!valid(value))return false;mode=value;try{localStorage.setItem(MOTION_KEY,value)}catch{}emit();return true}
export function subscribeMotion(fn){listeners.add(fn);fn(reducedMotion(),mode);return()=>listeners.delete(fn)}
const update=()=>{mode=load();emit()};
window.addEventListener('storage',e=>{if(e.key===MOTION_KEY||e.key===null)update()});
window.addEventListener('pageshow',e=>{if(e.persisted)update()});
if(media.addEventListener)media.addEventListener('change',emit);else media.addListener(emit);
emit();
