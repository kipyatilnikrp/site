/* котик из китикет.bbmodel: идёт, следит за курсором, зимой заморожен в лёд */
(function(){
var box=document.getElementById('cat'),hint=document.getElementById('hint'),cv=document.createElement('canvas');
var gl=cv.getContext('webgl',{alpha:true,antialias:true});
if(!gl){box.style.display=hint.style.display='none';return}
box.appendChild(cv);
function sh(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s}
var pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec3 p,n;attribute vec2 u;uniform mat4 M,P;varying vec3 N;varying vec2 U;void main(){N=mat3(M)*n;U=u;gl_Position=P*M*vec4(p,1.);}'));
gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 N;varying vec2 U;uniform sampler2D S;uniform float lit,alpha;void main(){vec4 c=texture2D(S,U);if(c.a<.05)discard;vec3 n=normalize(N);float l=.8+.5*max(dot(n,normalize(vec3(-.4,.7,.6))),0.);gl_FragColor=vec4(c.rgb*mix(1.,l,lit),c.a*alpha);}'));
gl.linkProgram(pr);gl.useProgram(pr);
var aP=gl.getAttribLocation(pr,'p'),aU=gl.getAttribLocation(pr,'u'),aN=gl.getAttribLocation(pr,'n');[aP,aU,aN].forEach(function(a){gl.enableVertexAttribArray(a)});
var uM=gl.getUniformLocation(pr,'M'),uP=gl.getUniformLocation(pr,'P'),uL=gl.getUniformLocation(pr,'lit'),uA=gl.getUniformLocation(pr,'alpha');
function mul(a,b){var o=new Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function chain(){return [].reduce.call(arguments,mul)}
function Tr(x,y,z){return[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]}
function rot(i,a){var m=Tr(0,0,0),j=(i+1)%3,k=(i+2)%3,c=Math.cos(a),s=Math.sin(a);m[j*4+j]=c;m[k*4+k]=c;m[j*4+k]=s;m[k*4+j]=-s;return m}
function mesh(v){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);return{b:b,n:v.length/8}}
function texture(src){var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)});
 [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)});
 function put(s){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s)}
 if(typeof src==='string'){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));var i=new Image();i.onload=function(){put(i)};i.src=src}else put(src);
 t.put=put;return t}
function draw(m,t,M,lit,a){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(aU,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(aN,3,gl.FLOAT,false,32,20);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.uniformMatrix4fv(uM,false,M);gl.uniform1f(uL,lit);gl.uniform1f(uA,a);gl.drawArrays(gl.TRIANGLES,0,m.n)}
var texs=CAT.tex.map(texture),parts=CAT.parts.map(function(p){return{n:p.n,t:p.t,m:mesh(p.v)}});
/* куб 1x1x1 для льда и осколков */
var cube=[];[[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]].forEach(function(f){
 [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]].forEach(function(q){for(var i=0;i<3;i++)cube.push((f[0][i]+f[1][i]*(q[0]*2-1)+f[2][i]*(q[1]*2-1))*.5);cube.push(q[0],1-q[1],f[0][0],f[0][1],f[0][2])})});
cube=mesh(cube);
function px(fn){var c=document.createElement('canvas');c.width=c.height=16;var g=c.getContext('2d');fn(g);return c}
var seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
/* лёд 16x16 в стиле игры; если рядом положить ice.png из Minecraft, возьмётся он */
var iceTex=texture(px(function(g){g.fillStyle='rgba(125,170,250,.62)';g.fillRect(0,0,16,16);
 for(var i=0;i<34;i++){g.fillStyle=rnd()<.5?'rgba(165,200,255,.55)':'rgba(105,150,240,.55)';g.fillRect(rnd()*16|0,rnd()*16|0,2,1)}
 g.fillStyle='rgba(215,235,255,.85)';for(var k=0;k<6;k++){g.fillRect(2+k,8-k,1,1);g.fillRect(8+k,14-k,1,1)}g.fillRect(0,0,16,1);g.fillRect(0,0,1,16);
 g.fillStyle='rgba(90,130,225,.8)';g.fillRect(0,15,16,1);g.fillRect(15,0,1,16)}));
/* 10 стадий трещин: каждая следующая содержит предыдущую */
var path=[[8,8]],seen={'8,8':1};
while(path.length<60){var s=path[rnd()<.6?Math.max(0,path.length-1-(rnd()*8|0)):rnd()*path.length|0],x=s[0]+(rnd()*3|0)-1,y=s[1]+(rnd()*3|0)-1;
 if(x<0||y<0||x>15||y>15||seen[x+','+y])continue;seen[x+','+y]=1;path.push([x,y])}
var stages=[];for(var n=0;n<10;n++)stages.push(texture(px(function(g){g.fillStyle='rgba(20,35,70,.6)';path.slice(0,(n+1)*6).forEach(function(q){g.fillRect(q[0],q[1],1,1)})})));
function swap(name,t){var i=new Image();i.onload=function(){try{t.put(i)}catch(e){}};i.src=name}
swap('ice.png',iceTex);stages.forEach(function(t,i){swap('destroy_stage_'+i+'.png',t)});
var P=(function(){var f=1/Math.tan(15*Math.PI/180),n=1,F=100;return mul([f,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0],chain(Tr(0,0,-27),rot(0,.2)))})();
var winter,frozen,hits,NEED=10,shake=0,jump=0,shards=[],tx=0,ty=0,hy=0,hx=0,walk=0,last=0,YAW=.6;
function label(){hint.textContent=frozen?'Котик замёрз! Кликай по льду: '+hits+'/'+NEED:winter?'Согрелся. Мрр!':'Нажми на котика'}
function reset(){winter=document.documentElement.classList.contains('winter');frozen=winter;hits=0;shards=[];label()}
addEventListener('kipmode',reset);reset();
function poke(){if(frozen){hits++;shake=1;if(hits>=NEED){frozen=false;jump=1;
 for(var i=0;i<60;i++){var p=[(Math.random()-.5)*8,(Math.random()-.5)*8,(Math.random()-.5)*6];shards.push({p:p,s:.4+Math.random()*.6,a:.9,r:Math.random()*6,v:[p[0]*.05,p[1]*.04+.1,p[2]*.05]})}}}else jump=1;label()}
box.addEventListener('click',poke);box.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();poke()}});
addEventListener('pointermove',function(e){var r=box.getBoundingClientRect();tx=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(innerWidth*.4)));
 ty=Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/(innerHeight*.5)))});
function size(){var s=Math.round(box.clientWidth*Math.min(devicePixelRatio||1,2));cv.width=cv.height=s;cv.style.width=cv.style.height='100%';gl.viewport(0,0,s,s)}size();addEventListener('resize',size);
gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
(function tick(t){t=(t||0)/1000;var dt=Math.min(.05,t-last);last=t;if(!frozen)walk+=dt*6;
 var wantY=frozen?0:Math.max(-1,Math.min(1,tx*1.1-YAW)),wantX=frozen?0:-ty*.4;hy+=(wantY-hy)*.09;hx+=(wantX-hx)*.09;
 jump=Math.max(0,jump-.025);shake=Math.max(0,shake-.06);
 var bob=frozen?0:Math.abs(Math.sin(walk))*.22,base=chain(Tr(0,Math.sin(jump*Math.PI)*1.6,0),rot(1,Math.PI+YAW));
 gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(uP,false,P);
 parts.forEach(function(p){var M=base;
  if(p.n.indexOf('paw')===0){var ph=walk+((p.n[3]===p.n[4])?0:Math.PI);if(!frozen)M=mul(M,Tr(0,Math.max(0,Math.sin(ph))*.75,Math.cos(ph)*.8))}
  else if(p.n==='head')M=chain(M,Tr(0,bob,0),Tr(0,.8,-2.4),rot(1,hy),rot(0,hx),Tr(0,-.8,2.4));
  else if(p.n==='tail')M=chain(M,Tr(0,bob,0),Tr(0,.2,4),rot(1,frozen?0:Math.sin(walk*.7)*.35),Tr(0,-.2,-4));
  else M=mul(M,Tr(0,bob,0));
  draw(p.m,texs[p.t],M,1,1)});
 gl.depthMask(false);
 if(frozen){var I=chain(Tr(Math.sin(t*60)*shake*.25,.2,0),rot(1,Math.PI+YAW),[9.4,0,0,0,0,8.6,0,0,0,0,9.4,0,0,0,0,1]);
  draw(cube,iceTex,I,0,.8);if(hits)draw(cube,stages[hits-1],mul(I,[1.004,0,0,0,0,1.004,0,0,0,0,1.004,0,0,0,0,1]),0,1)}
 shards=shards.filter(function(s){s.v[1]-=.012;for(var i=0;i<3;i++)s.p[i]+=s.v[i];s.r+=.1;s.a-=.012;if(s.a<=0)return false;
  draw(cube,iceTex,chain(Tr(s.p[0],s.p[1],s.p[2]),rot(0,s.r),rot(2,s.r),[s.s,0,0,0,0,s.s,0,0,0,0,s.s,0,0,0,0,1]),0,s.a);return true});
 requestAnimationFrame(tick)})();
})();
