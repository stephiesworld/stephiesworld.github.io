{
const $=i=>document.getElementById(i),root=document.documentElement,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
if($('books'))$('books').innerHTML=[['klara','Klara and the Sun'],['creative-act','The Creative Act'],['mans-search','Man’s Search for Meaning'],['breath','When Breath Becomes Air'],['inner-game','The Inner Game of Tennis'],['open','Open'],['wedding-people','The Wedding People'],['water','Water'],['unreasonable-hospitality','Unreasonable Hospitality'],['brave-new-world','Brave New World']].map(b=>`<img src="images/books/${b[0]}.jpg" alt="${b[1]}">`).join('');

/* ── the real sun ── */
const C=[['New York','America/New_York',40.71,-74],['London','Europe/London',51.51,-.13],['Paris','Europe/Paris',48.86,2.35],['Shanghai','Asia/Shanghai',31.23,121.47]];
const hr=(z,d=new Date())=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,+x.value]));return p.hour+p.minute/60};
const clock=h=>{let m=Math.round(h*60)%1440,H=m/60|0;return `${H%12||12}:${String(m%60).padStart(2,'0')} ${H<12?'am':'pm'}`};
// where the sun is: 0 at solar noon, -1 at sunrise, 1 at sunset, beyond that it's night
const sunAt=(c,h)=>{const d=new Date(),N=(d-Date.UTC(d.getUTCFullYear(),0,0))/864e5,dec=-23.44*Math.cos(2*Math.PI*(N+10)/365)*Math.PI/180,
  half=Math.acos(-Math.tan(c[2]*Math.PI/180)*Math.tan(dec))*12/Math.PI;let off=hr(c[1],d)-hr('UTC',d);off=((off+36)%24)-12;const noon=12-c[3]/15+off;return (h-noon)/half};
if(window.HERE)C.splice(0,9,HERE);
let city=0,hour=hr(C[0][1]),live=true;
try{const m=JSON.parse(sessionStorage.sun);if(!window.HERE&&C[m.city]){city=m.city;live=m.live;hour=live?hr(C[city][1]):m.hour}}catch(e){}
const tgt={a:0,amb:[.8,.6,.5],lit:[1,.86,.68],night:0},cur={a:0,amb:[.8,.6,.5],lit:[1,.86,.68],night:0};
const mix=(x,y,k)=>x.map((v,i)=>v+(y[i]-v)*k);
// the sun's own path: an arc that crosses the horizon at today's real sunrise and sunset
const noonHalf=c=>{const z=sunAt(c,0),half=1/(sunAt(c,1)-z);return [-z*half,half]},high=(h,noon)=>Math.cos((h-noon)/12*Math.PI);
const place=h=>{const i=$('hour'),[noon,half]=noonHalf(C[city]);i.value=h;i.style.setProperty('--c',high(h,noon).toFixed(3));
  if(arcOf!==city){arcOf=city;const y=h=>(50-50*high(h,noon)).toFixed(1),run=(a,b)=>{let d='';for(let k=0;k<=40;k++){const h=a+(b-a)*k/40;d+=(k?'L':'M')+(h/24*100).toFixed(2)+' '+y(h)}return d},up=noon-half,dn=noon+half;
    $('arc').innerHTML=`<path d="M0 ${y(up)}H100" opacity=".3"/><path d="${run(0,up)}${run(dn,24)}" opacity=".38" stroke-dasharray="1 6"/><path d="${run(up,dn)}"/>`}};
let arcOf=-1;
$('hour').insertAdjacentHTML('beforebegin','<svg id="arc" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>');
const set=()=>{
  try{if(!window.HERE)sessionStorage.sun=JSON.stringify({city,hour,live})}catch(e){}
  const a=sunAt(C[city],hour),night=Math.abs(a)>1.04,g=Math.min(1,Math.abs(a))**2.2;
  tgt.night=+night;tgt.a=night?-.26:a;
  if(night){tgt.amb=[.105,.085,.2];tgt.lit=[.4,.23,.34]}
  else{tgt.amb=mix([.80,.60,.49],a<0?[.75,.53,.50]:[.75,.47,.36],g);tgt.lit=mix([1,.885,.72],a<0?[1,.80,.69]:[1,.74,.42],g)}
  root.classList.toggle('night',night);root.style.setProperty('--sx',(-tgt.a*34).toFixed(0)+'px');
  place(hour);$('hour').setAttribute('aria-valuetext',clock(hour));
  $('where').textContent=live?`${C[city][0]}, right now. Drag the ${night?'moon':'sun'}.`:`${clock(hour)} in ${C[city][0]}`;
  if($('greet'))$('greet').textContent=night?'Come in. The lights are on.':`Come in. The light is lovely this ${hour<12?'morning':'afternoon'}.`;
  document.querySelectorAll('.sun button').forEach((b,i)=>{b.setAttribute('aria-pressed',i===city);b.querySelector('time').textContent=clock(hr(C[i][1]))});
};
$('sun').insertAdjacentHTML('afterbegin',C.map(c=>`<button type="button">${c[0]}<time></time></button>`).join(''));
document.querySelectorAll('.sun button').forEach((b,i)=>b.onclick=()=>{city=i;live=true;hour=hr(C[i][1]);set();kick()});
$('hour').oninput=e=>{live=false;hour=+e.target.value;set();kick()};
// once a visit, on the homepage, the sun drifts a little by itself and the light goes with it
const hint=()=>{let seen;try{seen=sessionStorage.nudged}catch(e){}if(still||seen||!live||!$('greet')||scrollY>80)return;
  const dark=h=>Math.abs(sunAt(C[city],h))>1.04,n=dark(hour),way=[sunAt(C[city],hour)<0?2.2:-2.2,sunAt(C[city],hour)<0?-2.2:2.2].find(d=>hour+d>0&&hour+d<23.9&&dark(hour+d)===n);if(!way)return;
  let t0,off=false;const stop=()=>{off=true};['pointerdown','keydown'].forEach(k=>addEventListener(k,stop,{once:true,capture:true}));
  const step=t=>{t0??=t;const k=Math.min(1,(t-t0)/4200);if(off||!live){set();return}
    const h=hour+way*(1-Math.cos(k*2*Math.PI))/2;place(h);if(!n)tgt.a=sunAt(C[city],h);
    if(k<1)requestAnimationFrame(step);else{set();try{sessionStorage.nudged=1}catch(e){}}};requestAnimationFrame(step)};
setTimeout(hint,1800);
setInterval(()=>{if(live)hour=hr(C[city][1]);set()},30000);

/* ── what stands between the sun and the wall ── */
const S=1024,layer=f=>{const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';x.fillRect(0,0,S,S);x.fillStyle=x.strokeStyle='#fff';f(x);return x.getImageData(0,0,S,S).data};
let s=41;const r=()=>(s=s*16807%2147483647)/2147483647;
const panes=layer(x=>{for(let i=0;i<3;i++)for(let j=0;j<4;j++)x.fillRect(150+i*246,120+j*199,232,185)});
const leaves=layer(x=>{const branch=(px,py,ang,n,len)=>{x.lineWidth=5;x.beginPath();x.moveTo(px,py);const pts=[];for(let i=0;i<n;i++){ang+=(r()-.42)*.16;px+=Math.cos(ang)*len;py+=Math.sin(ang)*len;x.lineTo(px,py);pts.push([px,py,ang])}x.stroke();
  pts.forEach(([a,b,g],i)=>[-1,1].forEach(k=>{const L=(62+r()*34)*(1-i/n*.45);x.save();x.translate(a,b);x.rotate(g+k*(.75+r()*.35));x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(L*.45,-L*.2,L,0);x.quadraticCurveTo(L*.45,L*.2,0,0);x.fill();x.restore()}))};
  branch(90,60,.62,15,44);branch(100,250,.5,10,42);branch(330,70,.5,12,44);branch(560,60,.75,8,42);branch(120,60,1.25,9,46);x.globalAlpha=.5;x.lineWidth=8;x.lineCap='round';x.stroke(new Path2D('M532 824C518 800 548 786 532 758C524 744 534 734 538 724M560 824C546 800 576 786 560 762'))});
const cup=x=>{x.setTransform(1,0,0,1,0,0);x.lineWidth=9;x.fill(new Path2D('M508 838H582Q580 886 560 894H530Q510 886 508 838Z'));x.stroke(new Path2D('M580 850C604 846 604 878 572 878'));x.fillRect(494,894,104,10)};
const cat=layer(x=>{x.translate(626,589);x.scale(1.12,1.12);
  x.fill(new Path2D('M56 84C40 112 34 150 38 186C40 220 36 250 32 280H176C200 270 196 214 178 178C164 146 138 124 116 84Z'));
  x.fill(new Path2D('M40 -12Q58 6 70 30Q85 24 100 30Q112 6 130 -12Q136 30 127 64L136 78L123 80L122 94L107 95L98 108L85 102L72 108L63 95L48 94L47 80L34 78L43 64Q34 30 40 -12Z'));
  x.lineWidth=19;x.lineCap='round';x.stroke(new Path2D('M160 268C194 276 208 250 203 216C200 192 206 178 216 172'));cup(x)});
const alien=layer(x=>{x.translate(580,452);x.scale(1.5,1.5);
  x.fill(new Path2D('M100 -14C36 -14 22 38 42 74C56 100 84 136 100 136C116 136 144 100 158 74C178 38 164 -14 100 -14Z'));
  x.fill(new Path2D('M93 124H107V180Q110 188 130 194Q164 202 170 232L178 300H22L30 232Q36 202 70 194Q90 188 93 180Z'));cup(x)});
const pack=new Uint8Array(S*S*4);for(let i=0;i<S*S*4;i+=4){pack[i]=panes[i];pack[i+1]=leaves[i];pack[i+2]=cat[i];pack[i+3]=alien[i]}

const cv=$('wall'),gl=cv.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true});
let kick=()=>{};
if(gl){
const FS=`precision highp float;uniform vec2 R;uniform float T,A,N,F;uniform vec3 amb,lit;uniform sampler2D X;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
 vec2 p=gl_FragCoord.xy/R.y;float asp=R.x/R.y;p.y=1.-p.y;
 float w=min(1.18,asp*1.22),H=asp<.8?.58:1.12;
 vec2 c=vec2(asp*(asp<.8?.47:.66)-A*.03*asp,asp<.8?.36:.46);
 vec2 d=p-c;
 d.y+=d.x*(-.16*sign(A+.001)*smoothstep(0.,.5,abs(A))-.04);
 d.x+=(d.y-.38*H)*A*.6;
 vec2 q=vec2(d.x/w,d.y/H)+.5;
 float soft=mix(.0055,.026,clamp(1.-q.y,0.,1.))*(1.+abs(A)*.35);
 float j=h(gl_FragCoord.xy)*6.283,L=0.;
 for(int i=0;i<20;i++){float k=float(i)+.5;float t=k*2.39996+j;vec2 o=vec2(cos(t),sin(t))*sqrt(k/20.)*soft;
  vec2 u=q+o;
  vec2 v=q+o*.9;v+=vec2(sin(T*.55+v.y*5.),cos(T*.43+v.x*4.))*.007*(1.2-v.y);
  vec2 z=u;z.x+=sin(T*.9)*.016*smoothstep(.885,.76,u.y)*smoothstep(.775,.80,u.x);
  float in1=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
  float g=texture2D(X,u).r*in1;float l=texture2D(X,clamp(v,0.,1.)).g;vec4 f=texture2D(X,clamp(z,0.,1.));
  L+=g*(1.-.86*l)*(1.-.95*mix(f.b,f.a,F));}
 L/=20.;
 float fall=.80+.20*smoothstep(1.2,.1,length(d));
 float pl=n(p*7.)*.5+n(p*19.)*.3+n(p*vec2(160.,120.))*.2;
 vec3 nc=mix(vec3(.50,.23,.34),mix(vec3(.53,.32,.24),vec3(.33,.28,.40),smoothstep(.5,.95,q.x)),smoothstep(.1,.6,q.x));
 vec3 li=mix(lit,nc,N);
 vec3 a=amb*(.94+.10*smoothstep(1.3,.0,length(d)));
 vec3 col=mix(a,li,L*fall*mix(.97,.85,N));
 col*=.975+.05*pl;col+=(h(gl_FragCoord.xy+.5)-.5)*.016;
 gl_FragColor=vec4(col,1.);}`;
const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);gl.useProgram(P);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,S,S,0,gl.RGBA,gl.UNSIGNED_BYTE,pack);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
const U=k=>gl.getUniformLocation(P,k),u={R:U('R'),T:U('T'),A:U('A'),N:U('N'),F:U('F'),amb:U('amb'),lit:U('lit')};
let fig=+!!window.ALIEN,figT=fig,last=0,prev=0;
if($('novel')&&!window.ALIEN)new IntersectionObserver(e=>{figT=+e[0].isIntersecting;kick()},{rootMargin:'-45% 0px -45% 0px'}).observe($('novel'));
const draw=(t,snap)=>{const k=snap?1:1-Math.exp(-Math.min(t-prev,400)/480);prev=t;cur.a+=(tgt.a-cur.a)*k;cur.night+=(tgt.night-cur.night)*k;cur.amb=mix(cur.amb,tgt.amb,k);cur.lit=mix(cur.lit,tgt.lit,k);fig+=(figT-fig)*k;
  const W=Math.min(innerWidth,1800),H=Math.round(W*innerHeight/innerWidth);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;gl.viewport(0,0,W,H)}
  gl.uniform2f(u.R,W,H);gl.uniform1f(u.T,still?0:t/1000);gl.uniform1f(u.A,cur.a);gl.uniform1f(u.N,cur.night);gl.uniform1f(u.F,fig);gl.uniform3fv(u.amb,cur.amb);gl.uniform3fv(u.lit,cur.lit);gl.drawArrays(gl.TRIANGLES,0,3)};
set();draw(0,true);
if(still){kick=()=>draw(0,true);addEventListener('resize',kick)}
else{const loop=t=>{requestAnimationFrame(loop);if(t-last<30)return;last=t;draw(t)};requestAnimationFrame(loop)}
}else set();

// The guestbook. FormData needs no preflight, so a slow FormSubmit is waited on once, not twice. The note is never cleared until it is confirmed.
if($('gb'))$('gb').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button'),s=$('sent'),m=f.message.value.trim();if(!m||b.disabled)return;
  const ok=()=>{f.reset();s.textContent='Got it. Thank you for stopping by.'};if(f._honey.value)return ok();
  const d=new FormData;d.append('message',m);d.append('_subject','A note in your guestbook');d.append('_captcha','false');
  const stop=new AbortController,slow=setTimeout(()=>s.textContent='Still sending. The mail is slow today.',8000),end=setTimeout(()=>stop.abort(),60000);
  b.disabled=true;s.textContent='Sending…';
  try{const q=await fetch(f.action.replace('.co/','.co/ajax/'),{method:'POST',headers:{Accept:'application/json'},body:d,signal:stop.signal});if(String((await q.json()).success)!=='true')throw 0;ok()}
  catch(x){const a=document.createElement('a');a.href='mailto:'+f.action.split('/').pop()+'?subject='+encodeURIComponent('A note for your guestbook')+'&body='+encodeURIComponent(m);a.textContent='Email it to me instead';
    s.replaceChildren(stop.signal.aborted?'I can’t tell if that went through. ':'That didn’t go through. ',a)}
  finally{clearTimeout(slow);clearTimeout(end);b.disabled=false}};
}
