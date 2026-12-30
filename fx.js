/* зима: снежинки 3 типов поверх страницы; без снега: кипящая вода на фоне */
(function(){
var h=document.documentElement,btn=document.getElementById('mode'),c=document.getElementById('fx'),x=c.getContext('2d');
var winter=true;try{winter=localStorage.getItem('kip-mode')!=='std'}catch(e){}
var mx=-999,my=-999,still=matchMedia('(prefers-reduced-motion: reduce)').matches,quiet=document.body.hasAttribute('data-nobubbles');
var T=[],dirty=true;
function measure(){dirty=false;T=[];
 function add(k,p){if(k.width&&k.height)T.push([k.left+scrollX-p,k.top+scrollY-p,k.width+2*p,k.height+2*p])}
 var BOX='.b,.btn,.mod,li[data-name],details,.logobox,article,.top a,.top button';
 document.querySelectorAll(BOX).forEach(function(e){add(e.getBoundingClientRect(),e.matches('li[data-name]')?8:0)});
 var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n,r=document.createRange();
 while(n=w.nextNode()){if(!n.data.trim()||n.parentElement.closest('script,style,#pop,'+BOX))continue;r.selectNodeContents(n);
  [].forEach.call(r.getClientRects(),function(k){add(k,4)})}}
function later(){dirty=true}
new MutationObserver(later).observe(document.body,{childList:true,subtree:true,characterData:true});
new ResizeObserver(later).observe(document.body);
addEventListener('load',later);addEventListener('toggle',later,true);addEventListener('kipmode',later);
function size(){dirty=true;c.width=innerWidth;c.height=innerHeight}
function set(v){winter=v;h.classList.toggle('winter',v);if(btn)btn.textContent=v?'❄ Убрать снег':'❄ Вернуть снег';
 try{localStorage.setItem('kip-mode',v?'snow':'std')}catch(e){}dispatchEvent(new CustomEvent('kipmode',{detail:v}))}
function flake(rows){var i=document.createElement('canvas');i.width=i.height=rows.length;var g=i.getContext('2d');g.fillStyle='#fff';
 rows.forEach(function(r,y){for(var k=0;k<r.length;k++)if(r[k]==='#')g.fillRect(k,y,1,1)});return i}
var K=[flake(['#.#','.#.','#.#']),flake(['.#.','#.#','.#.']),flake(['#'])],F=[],B=[];
for(var i=0;i<90;i++)F.push({x:Math.random(),y:Math.random(),v:.3+Math.random()*.7,p:Math.random()*6,k:i%3,a:1});
for(i=0;i<46;i++)B.push({x:Math.random(),y:Math.random(),v:.5+Math.random()*1.4,s:4+4*Math.floor(Math.random()*4),p:Math.random()*6,dx:0});
addEventListener('mousemove',function(e){mx=e.clientX;my=e.clientY});
addEventListener('resize',size);addEventListener('load',size);
if(btn)btn.onclick=function(){set(!winter)};
addEventListener('kipoff',function(){winter=false});
size();set(winter);
(function tick(t){t=t||0;x.clearRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;
 if(winter){var H=c.height+12;x.globalAlpha=.85;if(dirty)measure();
  F.forEach(function(f){if(!still)f.y=(f.y+f.v/H)%1;
   /* без смены x на новом круге: иначе при прокрутке снежинка пропадала посреди экрана */
   x.drawImage(K[f.k],f.x*c.width+Math.sin(t/1200+f.p)*14,(((f.y*H-scrollY)%H)+H)%H-12,K[f.k].width*3,K[f.k].height*3)});
  T.forEach(function(k){x.clearRect(k[0]-scrollX,k[1]-scrollY,k[2],k[3])});
 }else if(!quiet){B.forEach(function(b){if(!still){b.y-=b.v/c.height;if(b.y<-.05){b.y=1.05;b.x=Math.random()}}
   var px=b.x*c.width+Math.sin(t/500+b.p)*6+b.dx,py=b.y*c.height,ux=px-mx,uy=py-my,d=Math.hypot(ux,uy);
   if(d<110)b.dx+=(ux<0?-1:1)*(110-d)*.03;b.dx*=.95;
   x.globalAlpha=.12+.5*Math.max(0,Math.min(1,b.y*1.3));x.strokeStyle='#8fd8ff';x.lineWidth=2;x.strokeRect(px,py,b.s,b.s);x.fillStyle='#d9f4ff';x.fillRect(px+3,py+3,Math.max(2,b.s/4),Math.max(2,b.s/4))})}
 x.globalAlpha=1;requestAnimationFrame(tick)})();
})();

/* настройки из админ-панели: тексты, картинки, зимнее оформление */
(function(){
var page=(location.pathname.split('/').pop()||'index.html').replace('.html','')||'index';
fetch('site.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():{}}).then(function(s){
 var h=document.documentElement;
 if(s.winter===false){h.classList.remove('winter');dispatchEvent(new CustomEvent('kipoff'));var m=document.getElementById('mode');if(m)m.style.display='none'}
 var one=function(q,src){var e=document.querySelector(q);if(e&&src)e.src=src};
 one('img.logo',s.logo);one('img.frost',s.logoWinter||s.logo);one('img.island',s.hero);
 var g=document.querySelector('.glow');if(g&&s.glow===false){g.style.display='none';var i=document.querySelector('.island');if(i)i.style.filter='none'}
 var map=(s.texts||{})[page]; if(!map)return;
 function swap(){var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;
  while(n=w.nextNode()){if(n.parentElement.closest('script,style,li[data-name]'))continue;var t=n.data.trim();
   if(Object.prototype.hasOwnProperty.call(map,t)&&map[t]!==t)n.data=n.data.replace(t,function(){return map[t]})}}
 swap();new MutationObserver(swap).observe(document.body,{childList:true,subtree:true,characterData:true});
}).catch(function(){});
})();
