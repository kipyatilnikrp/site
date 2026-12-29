/* зима: снежинки 3 типов поверх страницы; без снега: кипящая вода на фоне */
(function(){
var h=document.documentElement,btn=document.getElementById('mode'),c=document.getElementById('fx'),x=c.getContext('2d');
var winter=true;try{winter=localStorage.getItem('kip-mode')!=='std'}catch(e){}
var T=[],mx=-999,my=-999,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function measure(){T=[];var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n,r=document.createRange();
 while(n=w.nextNode()){if(!n.data.trim()||n.parentElement.closest('script,style'))continue;r.selectNodeContents(n);
  [].forEach.call(r.getClientRects(),function(k){T.push([k.left+scrollX,k.top+scrollY,k.right+scrollX,k.bottom+scrollY])})}
 document.querySelectorAll('img.logo').forEach(function(e){var k=e.getBoundingClientRect();if(k.width)T.push([k.left+scrollX,k.top+scrollY,k.right+scrollX,k.bottom+scrollY])})}
function size(){c.width=innerWidth;c.height=innerHeight;measure()}
function set(v){winter=v;h.classList.toggle('winter',v);if(btn)btn.textContent=v?'❄ Убрать снег':'❄ Вернуть снег';
 try{localStorage.setItem('kip-mode',v?'snow':'std')}catch(e){}measure();dispatchEvent(new CustomEvent('kipmode',{detail:v}))}
function flake(rows){var i=document.createElement('canvas');i.width=i.height=rows.length;var g=i.getContext('2d');g.fillStyle='#fff';
 rows.forEach(function(r,y){for(var k=0;k<r.length;k++)if(r[k]==='#')g.fillRect(k,y,1,1)});return i}
var K=[flake(['#.#','.#.','#.#']),flake(['.#.','#.#','.#.']),flake(['#'])],F=[],B=[];
for(var i=0;i<90;i++)F.push({x:Math.random(),y:Math.random(),v:.3+Math.random()*.7,p:Math.random()*6,k:i%3,a:1});
for(i=0;i<46;i++)B.push({x:Math.random(),y:Math.random(),v:.5+Math.random()*1.4,s:4+4*Math.floor(Math.random()*4),p:Math.random()*6,dx:0});
addEventListener('mousemove',function(e){mx=e.clientX;my=e.clientY});
addEventListener('resize',size);addEventListener('load',size);
if(btn)btn.onclick=function(){set(!winter)};
size();set(winter);
(function tick(t){t=t||0;x.clearRect(0,0,c.width,c.height);x.imageSmoothingEnabled=false;
 if(winter){var H=c.height+12,view=T.filter(function(k){return k[3]>scrollY-20&&k[1]<scrollY+c.height+20});
  F.forEach(function(f){if(!still){f.y+=f.v/H;if(f.y>1){f.y-=1;f.x=Math.random()}}
   var px=f.x*c.width+Math.sin(t/1200+f.p)*14,py=(((f.y*H-scrollY)%H)+H)%H-12,d=60;
   view.forEach(function(k){var dx=Math.max(k[0]-scrollX-px,0,px-(k[2]-scrollX)),dy=Math.max(k[1]-scrollY-py,0,py-(k[3]-scrollY));d=Math.min(d,Math.hypot(dx,dy))});
   /* очень медленно растворяются над текстом и никогда не исчезают совсем */
   var s=d/60;s=s*s*(3-2*s);f.a+=(.35+.65*s-f.a)*.008;x.globalAlpha=f.a;var im=K[f.k];x.drawImage(im,px,py,im.width*3,im.height*3)});
 }else{B.forEach(function(b){if(!still){b.y-=b.v/c.height;if(b.y<-.05){b.y=1.05;b.x=Math.random()}}
   var px=b.x*c.width+Math.sin(t/500+b.p)*6+b.dx,py=b.y*c.height,ux=px-mx,uy=py-my,d=Math.hypot(ux,uy);
   if(d<110)b.dx+=(ux<0?-1:1)*(110-d)*.03;b.dx*=.95;
   x.globalAlpha=.12+.5*Math.max(0,Math.min(1,b.y*1.3));x.strokeStyle='#8fd8ff';x.lineWidth=2;x.strokeRect(px,py,b.s,b.s);x.fillStyle='#d9f4ff';x.fillRect(px+3,py+3,Math.max(2,b.s/4),Math.max(2,b.s/4))})}
 x.globalAlpha=1;requestAnimationFrame(tick)})();
})();
