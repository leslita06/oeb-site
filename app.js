(function(){
const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const hd=$('#hd'),isProg=!!$('.ph-hero');
if(isProg)document.body.classList.add('prog');
function onScroll(){hd.classList.toggle('solid',scrollY>40)}
addEventListener('scroll',onScroll,{passive:true});onScroll();

// vidéo d'accueil : portrait sur téléphone
const v=$('.hero-v');
if(v){const m=matchMedia('(max-width:700px)').matches;v.src=m?v.dataset.srcM:v.dataset.srcD;v.play&&v.play().catch(()=>{})}

// méga-menu
$$('.ni').forEach(ni=>{const b=$('.nb',ni);
 b.addEventListener('click',e=>{e.stopPropagation();const o=ni.classList.contains('open');$$('.ni').forEach(x=>{x.classList.remove('open');$('.nb',x).setAttribute('aria-expanded','false')});if(!o){ni.classList.add('open');b.setAttribute('aria-expanded','true')}});
 if(matchMedia('(hover:hover) and (min-width:961px)').matches){ni.addEventListener('mouseenter',()=>{$$('.ni').forEach(x=>x.classList.remove('open'));ni.classList.add('open')});ni.addEventListener('mouseleave',()=>ni.classList.remove('open'))}
});
document.addEventListener('click',e=>{if(!e.target.closest('.ni'))$$('.ni').forEach(x=>x.classList.remove('open'))});
$('#burger').addEventListener('click',()=>document.body.classList.toggle('menu'));
$$('.nav a').forEach(a=>a.addEventListener('click',()=>document.body.classList.remove('menu')));

// parcours
$$('.pt').forEach(t=>t.addEventListener('click',()=>{$$('.pt').forEach(x=>x.classList.toggle('on',x===t));$$('.pp').forEach(p=>p.classList.toggle('on',p.dataset.p===t.dataset.t))}));
if(location.hash.startsWith('#p-')){const t=$(location.hash);if(t)t.click()}
addEventListener('hashchange',()=>{if(location.hash.startsWith('#p-')){const t=$(location.hash);if(t){t.click();$('#parcours').scrollIntoView()}}});

// filtre programmes
$$('#filt button').forEach(b=>b.addEventListener('click',()=>{$$('#filt button').forEach(x=>x.classList.toggle('on',x===b));const f=b.dataset.f;$$('#pgrid .pc').forEach(c=>c.classList.toggle('hide',f!=='all'&&!$('small',c).textContent.startsWith(f)))}));

// WhatsApp (démonstration : numéro à confirmer)
const wa=$('#wa');
$$('.wa-open').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();$('#wa-msg').textContent=b.dataset.msg||'Bonjour OEB';wa.classList.add('on')}));
wa.addEventListener('click',e=>{if(e.target===wa||e.target.closest('.wa-x'))wa.classList.remove('on')});

// visio : jours, créneaux et fuseaux
const days=$('#days');
if(days){const j=['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'],mo=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];let d=new Date(),n=0;
 while(n<5){d.setDate(d.getDate()+1);if(d.getDay()===0)continue;const b=document.createElement('button');b.type='button';b.innerHTML=j[d.getDay()]+'<small>'+d.getDate()+' '+mo[d.getMonth()]+'</small>';days.appendChild(b);n++}
 const pick=(c)=>c.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;$$('button',c).forEach(x=>x.classList.toggle('on',x===t));if(c.id==='slots')tz(+t.dataset.h)});
 pick(days);pick($('#slots'));$('button',days).classList.add('on');
 function f(h){h=(h+24)%24;return String(h).padStart(2,'0')+':00'}
 function tz(h){$$('#tz span').forEach(s=>s.textContent=f(h+(+s.dataset.off)))}
 $$('#slots button').forEach(b=>{b.innerHTML=b.textContent+'<small>Paris '+f(+b.dataset.h+1)+'</small>'});
 $('#slots button:nth-child(2)').click();
}

// formulaires de démonstration
$$('form[data-demo]').forEach(fm=>fm.addEventListener('submit',e=>{e.preventDefault();$('.ok',fm).hidden=false}));

// simulateur
const sim=$('form[data-sim]');
if(sim){const fmt=x=>Math.round(x).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g,' ')+' FCFA';
 const pr=sim.prix;
 function calc(){const p=+pr.value.replace(/\D/g,'')||0,a=+sim.ac.value,d=+sim.du.value;sim.ao.value=a+' %';sim.do.value=d+' mois';
  const ac=p*a/100,r=p-ac;$('[data-r=a]',sim).textContent=fmt(ac);$('[data-r=r]',sim).textContent=fmt(r);$('[data-r=m]',sim).textContent=fmt(r/d)}
 pr.addEventListener('input',()=>{const p=pr.value.replace(/\D/g,'');pr.value=p?(+p).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g,' '):'';calc()});
 sim.ac.addEventListener('input',calc);sim.du.addEventListener('input',calc);calc()}

// galerie
const lb=$('#lb');
if(lb){$$('.g-it').forEach(g=>g.addEventListener('click',()=>{$('img',lb).src=g.dataset.full;lb.classList.add('on')}));lb.addEventListener('click',()=>lb.classList.remove('on'))}

// apparition au défilement
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
$$('.sh,.pc,.proof,.steps li,.sv,.pp,.feat-in>*,.ov>*').forEach(el=>{el.classList.add('reveal');io.observe(el)});
})();
