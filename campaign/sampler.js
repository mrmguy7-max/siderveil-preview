'use strict';
// Temporary preview-only motion preference; no storage, worker, installer or audio.
const motion=document.getElementById('motion');let moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;function apply(){document.documentElement.classList.toggle('motion-off',!moving);motion.setAttribute('aria-pressed',String(moving));motion.setAttribute('aria-label',moving?'Pause living background motion':'Resume living background motion');motion.textContent=moving?'✧':'Ⅱ'}motion.addEventListener('click',()=>{moving=!moving;apply()});apply();
