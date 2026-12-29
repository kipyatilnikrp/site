/* котик: маленький 3D-рендер на WebGL без библиотек */
(function(){
var box=document.getElementById('cat'),hint=document.getElementById('hint'),cv=document.createElement('canvas');
var gl=cv.getContext('webgl',{alpha:true,antialias:true});
if(!gl){box.style.display=hint.style.display='none';return}
box.appendChild(cv);
function sh(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s}
var pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec3 p,n;attribute vec2 u;uniform mat4 M;varying vec3 N;varying vec2 U;void main(){N=mat3(M)*n;U=u;gl_Position=M*vec4(p,1.);}'));
gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 N;varying vec2 U;uniform vec4 C;uniform sampler2D S;uniform float useTex;void main(){vec3 n=normalize(N);vec3 l=vec3(.76,.78,.82)+vec3(.5)*max(dot(n,normalize(vec3(-.4,.6,.7))),0.);vec3 rim=vec3(.02,.06,.1)*max(dot(n,normalize(vec3(.9,.2,-.1))),0.);if(useTex>.5){gl_FragColor=texture2D(S,U);}else{gl_FragColor=vec4(C.rgb*l+rim,C.a);}}'));
gl.linkProgram(pr);gl.useProgram(pr);
var data=[];
[[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]].forEach(function(f){
 [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]].forEach(function(q){for(var i=0;i<3;i++)data.push((f[0][i]+f[1][i]*(q[0]*2-1)+f[2][i]*(q[1]*2-1))*.5);data.push(f[0][0],f[0][1],f[0][2],q[0],q[1])})});
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
[['p',3,0],['n',3,12],['u',2,24]].forEach(function(a){var l=gl.getAttribLocation(pr,a[0]);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,a[1],gl.FLOAT,false,32,a[2])});
var uM=gl.getUniformLocation(pr,'M'),uC=gl.getUniformLocation(pr,'C'),uT=gl.getUniformLocation(pr,'useTex');
function mul(a,b){var o=new Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function T(x,y,z){return[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]}
function S(x,y,z){return[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]}
function rot(i,a){var m=S(1,1,1),j=(i+1)%3,k=(i+2)%3,c=Math.cos(a),s=Math.sin(a);m[j*4+j]=c;m[k*4+k]=c;m[j*4+k]=s;m[k*4+j]=-s;return m}
function node(p,size,pos,col,rz,rx){var n={size:size,p:pos.slice(),r:[rx||0,0,rz||0],sy:1,c:col,a:1,kids:[],on:true};if(p)p.kids.push(n);return n}
function rgb(h){return[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255]}
function cube(p,w,h,d,x,y,z,col,rz,rx){return node(p,[w,h,d],[x,y,z],rgb(col),rz,rx)}
var P;(function(){var f=1/Math.tan(15*Math.PI/180),n=1,F=100;P=mul([f,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0],T(0,-.3,-23))})();
function draw(n,M){if(!n.on)return;var m=mul(mul(mul(mul(mul(M,T(n.p[0],n.p[1],n.p[2])),rot(1,n.r[1])),rot(0,n.r[0])),rot(2,n.r[2])),S(1,n.sy,1));
 if(n.size){gl.uniformMatrix4fv(uM,false,mul(m,S(n.size[0],n.size[1],n.size[2])));gl.uniform4f(uC,n.c[0],n.c[1],n.c[2],n.a);gl.uniform1f(uT,n.tex?1:0);gl.drawArrays(gl.TRIANGLES,0,36)}
 n.kids.forEach(function(k){draw(k,m)})}
/* цвета из texture_котик.png */
var K=0x23292f,K2=0x1c2025,EYE=0x080b10;
var root=node(null,null,[0,0,0]),cat=node(root,null,[0,0,0]),body=node(cat,null,[0,0,0]),head=node(cat,null,[0,0,0]),eyes=[];
cube(head,5,3.8,2.6,0,-.3,0,K2);cube(head,2,3.82,2.62,0,-.3,0,K);cube(head,3,.7,2.4,0,-2.5,0,K);
[[-1.7,0xe0be8f,0xead3b3],[1.7,0xa0bdec,0xc8d9f3]].forEach(function(e){var X=e[0];
 cube(head,2.4,2.4,.7,X,-.1,1.55,e[1]);cube(head,1.2,.32,.72,X-.6,.94,1.56,e[2]);cube(head,.32,1.2,.72,X-1.04,.5,1.56,e[2]);
 var eye=cube(head,1.8,1.8,.1,X,-.1,1.92,EYE);eyes.push(eye);cube(eye,.34,.34,.05,-.45,.45,.07,0xc8d9f3)});
[-1,1].forEach(function(s){cube(head,1.15,2,1,s*2.3,2.25,-.2,K,-s*.52)});
cube(head,1.15,.36,1.1,2.8,2.3,-.15,0xd4dbdd,-.62);
cube(body,4.5,2.9,3,0,-.75,-2.6,K);cube(body,1,1.4,.9,1.2,.9,-3.9,K,0,-.5);
var paws=[[-1.25,.6],[1.25,.6],[-1.25,-3],[1.25,-3]].map(function(p){return cube(cat,1,1,1,p[0],-3.9,p[1],K)});
/* лёд */
var tc=document.createElement('canvas');tc.width=tc.height=64;var g=tc.getContext('2d');
var tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)});
[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)});
function upload(){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc)}
function freshIce(){g.clearRect(0,0,64,64);g.fillStyle='rgba(150,205,255,.30)';g.fillRect(0,0,64,64);g.fillStyle='rgba(235,248,255,.8)';
 g.fillRect(0,0,64,2);g.fillRect(0,62,64,2);g.fillRect(0,0,2,64);g.fillRect(62,0,2,64);
 for(var i=0;i<26;i++)g.fillRect(4+2*Math.floor(Math.random()*28),4+2*Math.floor(Math.random()*28),4,2);upload()}
function crack(){g.fillStyle='#fff';for(var n=0;n<3;n++){var x=12+Math.random()*40,y=12+Math.random()*40,dx=Math.random()<.5?-2:2,dy=Math.random()<.5?-2:2;
 for(var i=0;i<14;i++){g.fillRect(Math.round(x),Math.round(y),2,2);if(Math.random()<.5)x+=dx;else y+=dy}}upload()}
var ice=cube(null,7.4,8.2,7,0,-.4,-1.1,0xbfe4ff);ice.tex=true;
var winter,frozen,hits,NEED=5,shake=0,jump=0,shards=[],tx=0,ty=0;
function label(){hint.textContent=frozen?'Котик замёрз! Кликай по льду: '+hits+'/'+NEED:winter?'Согрелся. Мрр!':'Нажми на котика'}
function reset(){winter=document.documentElement.classList.contains('winter');frozen=winter;hits=0;shards=[];freshIce();label()}
addEventListener('kipmode',reset);reset();
function burst(){for(var i=0;i<60;i++){var m=cube(null,.5+Math.random()*.7,.5+Math.random()*.7,.4,(Math.random()-.5)*7,(Math.random()-.5)*8,(Math.random()-.3)*3,0xbfe4ff);
 m.a=.85;m.v=[m.p[0]*.05,m.p[1]*.04+.08,.05+Math.random()*.1];shards.push(m)}}
function poke(){if(frozen){hits++;shake=1;if(hits>=NEED){frozen=false;burst();jump=1}else crack()}else jump=1;label()}
box.addEventListener('click',poke);box.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();poke()}});
addEventListener('pointermove',function(e){var r=box.getBoundingClientRect();tx=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(innerWidth*.4)));
 ty=Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/(innerHeight*.5)))});
function size(){var s=Math.round(box.clientWidth*Math.min(devicePixelRatio||1,2));cv.width=cv.height=s;cv.style.width=cv.style.height='100%';gl.viewport(0,0,s,s)}size();addEventListener('resize',size);
gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
(function tick(t){t=(t||0)/1000;var f=frozen?0:1;
 head.r[1]+=(tx*.85*f-head.r[1])*.09;head.r[0]+=(ty*.45*f-head.r[0])*.09;body.r[1]+=(tx*.18*f-body.r[1])*.05;cat.r[1]=-.22;
 jump=Math.max(0,jump-.025);shake=Math.max(0,shake-.06);
 var bob=frozen?0:Math.sin(t*2)*.14;cat.p[1]=bob+Math.sin(jump*Math.PI)*1.6;
 paws.forEach(function(p,i){p.p[1]=-3.9-(frozen?0:bob*.6+Math.sin(t*2+i*1.6)*.07)});
 eyes.forEach(function(m){m.sy=(!frozen&&t%4<.14)?.12:1});
 ice.p[0]=Math.sin(t*60)*shake*.25;ice.r[1]=-.22;
 shards=shards.filter(function(m){m.v[1]-=.012;for(var i=0;i<3;i++)m.p[i]+=m.v[i];m.r[0]+=.08;m.r[2]+=.05;m.a-=.009;return m.a>0});
 gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 draw(root,P);gl.depthMask(false);if(frozen)draw(ice,P);shards.forEach(function(m){draw(m,P)});
 requestAnimationFrame(tick)})();
})();
