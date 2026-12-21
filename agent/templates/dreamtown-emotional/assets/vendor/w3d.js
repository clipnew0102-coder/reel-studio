/* Shared low-poly 3D helpers for HyperFrames scenes. Deterministic: everything is a function of t. */
(function(){
const T=window.THREE, W={};
W.rng=function(s){return function(){s|=0;s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
W.hash=function(i){let x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
W.clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
W.lerp=(a,b,x)=>a+(b-a)*x;
W.sstep=(a,b,x)=>{x=W.clamp((x-a)/(b-a));return x*x*(3-2*x);};
W.eio=x=>{x=W.clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;};
W.eout=x=>1-Math.pow(1-W.clamp(x),3);

W.renderer=function(root){
  const c=document.createElement('canvas');c.width=1080;c.height=1920;
  c.style.cssText='position:absolute;left:0;top:0;width:1080px;height:1920px;';
  root.insertBefore(c,root.firstChild);
  const r=new T.WebGLRenderer({canvas:c,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  r.setPixelRatio(1);r.setSize(1080,1920,false);
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.0;
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
  return r;
};

/* Camera path: keys [{t,p:[x,y,z],l:[x,y,z]}], Catmull-Rom through keys, timed per segment. */
W.camPath=function(keys){
  const P=keys.map(k=>new T.Vector3(...k.p)),L=keys.map(k=>new T.Vector3(...k.l));
  const cr=(a,b,c,d,u)=>{const u2=u*u,u3=u2*u;return 0.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u2+(-a+3*b-3*c+d)*u3);};
  function at(arr,i,u){const n=arr.length;const g=j=>arr[Math.max(0,Math.min(n-1,j))];const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);
    return new T.Vector3(cr(a.x,b.x,c.x,d.x,u),cr(a.y,b.y,c.y,d.y,u),cr(a.z,b.z,c.z,d.z,u));}
  return function(t,cam,shake){
    let i=0;while(i<keys.length-2&&t>keys[i+1].t)i++;
    const t0=keys[i].t,t1=keys[i+1].t;let u=W.clamp((t-t0)/(t1-t0));
    if(i===0&&keys[0].easeIn)u=W.sstep(0,1,u)*.5+u*.5;
    if(keys[i+1].ease)u=W.eio(u);
    const p=at(P,i,u),l=at(L,i,u);
    if(shake){p.x+=shake*(Math.sin(t*61.3)+Math.sin(t*37.1))*.5;p.y+=shake*(Math.sin(t*53.7+1)+Math.sin(t*29.3))*.5;}
    cam.position.copy(p);cam.lookAt(l);
  };
};

/* Soft round sprite texture */
W.dotTex=function(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};
W.smokeTex=function(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const r=W.rng(9);
  for(let i=0;i<14;i++){const x=34+r()*60,y=34+r()*60,rad=18+r()*26;const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,rad,0,7);g.fill();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};

/* Facade textures: colour map and window mask (for emissive). */
W.facade=function(seed,wall,win,frame){
  const c=document.createElement('canvas');c.width=128;c.height=128;const g=c.getContext('2d');
  const m=document.createElement('canvas');m.width=128;m.height=128;const h=m.getContext('2d');
  g.fillStyle=wall;g.fillRect(0,0,128,128);h.fillStyle='#000';h.fillRect(0,0,128,128);
  const r=W.rng(seed);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){const px=x*32+7,py=y*32+6;
    g.fillStyle=frame;g.fillRect(px-2,py-2,22,24);g.fillStyle=win;g.fillRect(px,py,18,20);
    const lit=r()<.62;if(lit){const k=180+Math.floor(r()*75);h.fillStyle=`rgb(${k},${Math.floor(k*.82)},${Math.floor(k*.5)})`;h.fillRect(px,py,18,20);}}
  const a=new T.CanvasTexture(c),b=new T.CanvasTexture(m);
  [a,b].forEach(t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.anisotropy=4;});a.colorSpace=T.SRGBColorSpace;b.colorSpace=T.SRGBColorSpace;
  return {map:a,emi:b};
};
/* Box with UVs scaled so one texture tile = 'tile' metres. Bottom at y=0. */
W.boxGeo=function(w,h,d,tile){const g=new T.BoxGeometry(w,h,d);g.translate(0,h/2,0);
  const uv=g.attributes.uv,n=g.attributes.normal;
  for(let i=0;i<uv.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));
    const sw=ny>.5?w:(nx>.5?d:w),sh=ny>.5?d:h;uv.setXY(i,uv.getX(i)*sw/tile,uv.getY(i)*sh/tile);}
  return g;};

/* Coloured merged geometry: parts [{geo,color}] -> one geometry with vertex colours */
W.paint=function(geo,color){const col=new T.Color(color);const n=geo.attributes.position.count;const a=new Float32Array(n*3);
  for(let i=0;i<n;i++){a[i*3]=col.r;a[i*3+1]=col.g;a[i*3+2]=col.b;}geo.setAttribute('color',new T.BufferAttribute(a,3));return geo;};
W.merge=function(parts){return T.mergeGeometries(parts.map(p=>W.paint(p.geo.index?p.geo.toNonIndexed():p.geo,p.color)));};

const PAL={skin:['#f1c27d','#e0ac69','#c68642','#8d5524','#ffdbac'],shirt:['#e63946','#457b9d','#f4a261','#2a9d8f','#e9c46a','#6d597a','#ffffff','#264653','#ff7b54','#3a86ff'],pants:['#1d3557','#3d405b','#2b2d42','#6b705c','#14213d'],hair:['#2b1d14','#120c08','#6b3e1f','#d4a017','#3b2a20']};
W.PAL=PAL;
/* Low-poly person: returns group with legs/arms to animate. Height ~1.75 */
W.person=function(seed,mat){
  const r=W.rng(seed*97+3);const pick=a=>a[Math.floor(r()*a.length)];
  const skin=pick(PAL.skin),shirt=pick(PAL.shirt),pants=pick(PAL.pants),hair=pick(PAL.hair);
  const G=new T.Group();
  const torso=new T.CylinderGeometry(.2,.17,.62,7);torso.translate(0,1.2,0);
  const head=new T.IcosahedronGeometry(.15,1);head.translate(0,1.66,0);
  const hr=new T.SphereGeometry(.16,7,5,0,Math.PI*2,0,Math.PI*.55);hr.translate(0,1.69,-.01);
  const hip=new T.CylinderGeometry(.17,.17,.16,7);hip.translate(0,.86,0);
  const body=new T.Mesh(W.merge([{geo:torso,color:shirt},{geo:head,color:skin},{geo:hr,color:hair},{geo:hip,color:pants}]),mat);
  body.castShadow=true;G.add(body);
  const lg=new T.BoxGeometry(.13,.8,.15);lg.translate(0,-.4,0);const lgC=W.merge([{geo:lg,color:pants}]);
  const ag=new T.BoxGeometry(.1,.6,.11);ag.translate(0,-.3,0);const agC=W.merge([{geo:ag,color:shirt}]);
  const mk=(geo,x,y)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,0);m.castShadow=true;G.add(m);return m;};
  G.userData={legL:mk(lgC,-.09,.82),legR:mk(lgC,.09,.82),armL:mk(agC,-.26,1.48),armR:mk(agC,.26,1.48),body};
  return G;
};
W.walk=function(p,ph,amp=1){const s=Math.sin(ph)*.55*amp,u=p.userData;u.legL.rotation.x=s;u.legR.rotation.x=-s;u.armL.rotation.x=-s*.8;u.armR.rotation.x=s*.8;u.body.position.y=Math.abs(Math.cos(ph))*.04*amp;};

/* Low-poly car / bus. Faces -z. */
W.car=function(color,mat,bus){
  const G=new T.Group();const L=bus?11:4.3,Wd=bus?2.5:1.9,H=bus?2.6:.7;
  const parts=[{geo:(()=>{const g=new T.BoxGeometry(Wd,H,L);g.translate(0,.35+H/2,0);return g;})(),color}];
  if(!bus){const cab=new T.BoxGeometry(Wd*.86,.6,L*.5);cab.translate(0,1.35,.25);parts.push({geo:cab,color:'#cfe3f2'});
    const roof=new T.BoxGeometry(Wd*.84,.08,L*.46);roof.translate(0,1.68,.25);parts.push({geo:roof,color});}
  else{for(let i=0;i<6;i++){const w=new T.BoxGeometry(Wd+.02,.9,1.3);w.translate(0,2.1,-4.2+i*1.65);parts.push({geo:w,color:'#bcd7ea'});}}
  const hl=new T.BoxGeometry(Wd*.8,.18,.05);hl.translate(0,.75,-L/2-.01);parts.push({geo:hl,color:'#fff6d0'});
  const tl=new T.BoxGeometry(Wd*.8,.16,.05);tl.translate(0,.78,L/2+.01);parts.push({geo:tl,color:'#c1121f'});
  const body=new T.Mesh(W.merge(parts),mat);body.castShadow=true;G.add(body);
  const wg=W.merge([{geo:new T.CylinderGeometry(.36,.36,.28,10).rotateZ(Math.PI/2),color:'#1a1a1a'}]);
  const wz=bus?[-L/2+1.6,L/2-1.8]:[-L/2+.85,L/2-.85];
  wz.forEach(z=>[-1,1].forEach(s=>{const w=new T.Mesh(wg,mat);w.position.set(s*(Wd/2-.08),.36,z);G.add(w);}));
  G.userData={L,body};return G;
};

/* Particle bursts: list of particles defined at setup; update(t) poses them. */
W.Bursts=function(scene,tex,size){
  const ps=[];this.ps=ps;
  this.add=function(o,t0,n,color,spd,up,life,grav,seed){const r=W.rng(seed||1);const c=new T.Color(color);
    for(let i=0;i<n;i++){const a=r()*Math.PI*2,e=r()*.9+.1,s=spd*(.4+r()*.6);
      ps.push({o:o.clone().add(new T.Vector3((r()-.5)*.3,r()*1.4,(r()-.5)*.3)),v:new T.Vector3(Math.cos(a)*s*(1-e*.5),up*(.5+r())+s*e*.5,Math.sin(a)*s*(1-e*.5)),t0:t0+r()*.08,life:life*(.6+r()*.5),c,g:grav});}};
  this.build=function(){const n=ps.length;this.geo=new T.BufferGeometry();this.pos=new Float32Array(n*3);this.col=new Float32Array(n*3);
    this.geo.setAttribute('position',new T.BufferAttribute(this.pos,3));this.geo.setAttribute('color',new T.BufferAttribute(this.col,3));
    this.pts=new T.Points(this.geo,new T.PointsMaterial({size:size,map:tex,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,sizeAttenuation:true}));
    this.pts.frustumCulled=false;scene.add(this.pts);};
  this.update=function(t){for(let i=0;i<ps.length;i++){const p=ps[i],d=t-p.t0;
    if(d<0||d>p.life){this.pos[i*3+1]=-999;this.col[i*3]=this.col[i*3+1]=this.col[i*3+2]=0;continue;}
    const k=Math.pow(1-d/p.life,1.6);
    this.pos[i*3]=p.o.x+p.v.x*d;this.pos[i*3+1]=Math.max(.02,p.o.y+p.v.y*d-.5*p.g*d*d);this.pos[i*3+2]=p.o.z+p.v.z*d;
    this.col[i*3]=p.c.r*k;this.col[i*3+1]=p.c.g*k;this.col[i*3+2]=p.c.b*k;}
    this.geo.attributes.position.needsUpdate=true;this.geo.attributes.color.needsUpdate=true;};
};

/* Smoke puffs: sprites that rise and fade. */
W.Smoke=function(scene,tex){const L=[];this.L=L;
  this.add=function(o,t0,n,color,rise,grow,life,seed){const r=W.rng(seed||5);
    for(let i=0;i<n;i++){const m=new T.SpriteMaterial({map:tex,color,transparent:true,depthWrite:false,opacity:0});const s=new T.Sprite(m);s.visible=false;scene.add(s);
      L.push({s,o:o.clone().add(new T.Vector3((r()-.5)*.8,r()*.4,(r()-.5)*.8)),t0:t0+i*(life/n)*.5,life,rise:rise*(.7+r()*.6),grow,drift:(r()-.5)*1.2,rot:r()*6});}};
  this.update=function(t,gain){for(const p of L){const d=t-p.t0;if(d<0||d>p.life){p.s.visible=false;continue;}const u=d/p.life;
    p.s.visible=true;p.s.position.set(p.o.x+p.drift*d,p.o.y+p.rise*d,p.o.z);const sc=1+p.grow*u;p.s.scale.set(sc,sc,1);p.s.material.rotation=p.rot+u;
    p.s.material.opacity=Math.sin(Math.PI*Math.min(1,u*1.3))*.75*(gain===undefined?1:gain);}};
};

/* Sky dome with vertical gradient */
W.sky=function(scene){const u={top:{value:new T.Color('#3a6fb0')},hor:{value:new T.Color('#f6c992')},bot:{value:new T.Color('#f6c992')},sun:{value:new T.Vector3(0,.1,-1)},sunCol:{value:new T.Color('#fff0c0')},sunAmt:{value:0}};
  const m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,hor,bot,sun,sunCol;uniform float sunAmt;varying vec3 vD;void main(){float y=vD.y;vec3 c=y>0.?mix(hor,top,pow(clamp(y,0.,1.),.55)):mix(hor,bot,clamp(-y*4.,0.,1.));float s=max(dot(normalize(vD),normalize(sun)),0.);c+=sunCol*(pow(s,600.)*3.+pow(s,12.)*.35)*sunAmt;gl_FragColor=vec4(c,1.);}'});
  const s=new T.Mesh(new T.SphereGeometry(450,32,16),m);s.renderOrder=-1;scene.add(s);return u;};

/* Drive a scene from HyperFrames time: hf-seek (global) and a GSAP tween (local) both call draw(localT). */
W.drive=function(id,start,dur,tl,draw){const S={t:0};
  tl.to(S,{t:dur,duration:dur,ease:'none',onUpdate:()=>draw(S.t)},0);
  window.addEventListener('hf-seek',e=>{const lt=e.detail.time-start;if(lt>=-0.001&&lt<=dur+0.05)draw(Math.max(0,Math.min(dur,lt)));});
  draw(0);};
window.W3D=W;
})();
(function(){
const T=window.THREE,W=window.W3D;
W.std=c=>new T.MeshStandardMaterial({color:c,roughness:.85});
W.vmat=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
W.lights=function(scene,o){o=o||{};const h=new T.HemisphereLight(o.sky||'#cfe2ff',o.ground||'#6b5a44',o.hi===undefined?1.1:o.hi);scene.add(h);
  const s=new T.DirectionalLight(o.color||'#fff1d6',o.si===undefined?2.4:o.si);s.position.set(...(o.pos||[40,60,30]));
  if(o.shadow!==false){s.castShadow=true;const z=o.size||50;s.shadow.mapSize.set(o.map||2048,o.map||2048);Object.assign(s.shadow.camera,{left:-z,right:z,top:z,bottom:-z,near:1,far:o.far||250});s.shadow.bias=-.0006;}
  s.target.position.set(...(o.target||[0,0,0]));scene.add(s,s.target);return {hemi:h,sun:s};};
W.shadowAll=function(obj,cast,recv){obj.traverse(m=>{if(m.isMesh){if(cast)m.castShadow=true;if(recv)m.receiveShadow=true;}});};
/* Quadruped: dog/cat/deer/wolf/rabbit. Faces -z. */
W.quad=function(o,mat){const G=new T.Group();const L=o.len,H=o.hgt,Wd=o.wid,leg=o.leg;
  const bodyG=new T.BoxGeometry(Wd,H,L);bodyG.translate(0,leg+H/2,0);
  const parts=[{geo:bodyG,color:o.c}];
  const hs=o.head;const hg=new T.BoxGeometry(hs*.9,hs*.85,hs*1.05);hg.translate(0,0,0);
  const head=new T.Group();head.position.set(0,leg+H*.9+(o.neck||0),-L/2-hs*.25);G.add(head);
  const hp=[{geo:hg,color:o.c2||o.c}];
  const sn=new T.BoxGeometry(hs*.5,hs*.42,hs*.55);sn.translate(0,-hs*.15,-hs*.7);hp.push({geo:sn,color:o.snout||o.c2||o.c});
  const nose=new T.BoxGeometry(hs*.2,hs*.15,hs*.08);nose.translate(0,-hs*.05,-hs*.98);hp.push({geo:nose,color:'#1a1a1a'});
  [-1,1].forEach(s=>{const e=new T.BoxGeometry(hs*.12,hs*.12,hs*.05);e.translate(s*hs*.25,hs*.12,-hs*.53);hp.push({geo:e,color:'#111'});
    if(o.ears==='cat'||o.ears==='wolf'){const ear=new T.ConeGeometry(hs*.2,hs*.45,4);ear.translate(s*hs*.28,hs*.6,0);hp.push({geo:ear,color:o.c});}
    else if(o.ears==='dog'){const ear=new T.BoxGeometry(hs*.12,hs*.5,hs*.3);ear.translate(s*hs*.48,0,0);hp.push({geo:ear,color:o.c3||o.c});}
    else if(o.ears==='rabbit'){const ear=new T.BoxGeometry(hs*.15,hs*.9,hs*.12);ear.translate(s*hs*.18,hs*.8,.05);hp.push({geo:ear,color:o.c});}
    if(o.antlers){const a=new T.CylinderGeometry(.03,.04,hs*1.1,4);a.rotateZ(s*.5);a.translate(s*hs*.35,hs*.85,0);hp.push({geo:a,color:'#d8c3a0'});
      const b=new T.CylinderGeometry(.025,.03,hs*.6,4);b.rotateZ(-s*.4);b.translate(s*hs*.55,hs*1.15,0);hp.push({geo:b,color:'#d8c3a0'});}});
  if(o.neck){const nk=new T.BoxGeometry(hs*.55,o.neck+hs*.5,hs*.55);nk.translate(0,-o.neck/2-hs*.2,hs*.2);hp.push({geo:nk,color:o.c});}
  const hm=new T.Mesh(W.merge(hp),mat);head.add(hm);
  const body=new T.Mesh(W.merge(parts),mat);G.add(body);
  const lg=new T.BoxGeometry(Wd*.28,leg,Wd*.28);lg.translate(0,-leg/2,0);const lgm=W.merge([{geo:lg,color:o.c3||o.c}]);
  const legs=[];[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>{const m=new T.Mesh(lgm,mat);m.position.set(sx*Wd*.32,leg+.02,sz*L*.36);G.add(m);legs.push(m);});
  let tail=null;if(o.tail){const tg=new T.BoxGeometry(Wd*.18,Wd*.18,o.tail);tg.translate(0,0,o.tail/2);tail=new T.Mesh(W.merge([{geo:tg,color:o.c}]),mat);tail.position.set(0,leg+H*.85,L/2);tail.rotation.x=o.tailUp||.6;G.add(tail);}
  W.shadowAll(G,true,false);G.userData={legs,head,body,tail,leg,H,tailUp:o.tailUp||.6};return G;};
W.gait=function(q,ph,amp,run){const u=q.userData;const a=(run?.9:.5)*amp;const s=Math.sin(ph);
  u.legs[0].rotation.x=s*a;u.legs[3].rotation.x=s*a;u.legs[1].rotation.x=-s*a;u.legs[2].rotation.x=-s*a;
  if(run){u.legs[0].rotation.x=s*a;u.legs[1].rotation.x=s*a*.8;u.legs[2].rotation.x=-s*a;u.legs[3].rotation.x=-s*a*.8;}
  const bob=Math.abs(Math.cos(ph))*.06*amp*(run?2:1);u.body.position.y=bob;u.head.position.y=u.leg+u.H*.9+bob+(u.headDy||0);
  if(u.tail)u.tail.rotation.y=Math.sin(ph*2)*.5*amp;};
/* Track: keys [[t,x,z,y?]] -> pose */
W.track=function(keys){const cum=[0];for(let i=1;i<keys.length;i++)cum.push(cum[i-1]+Math.hypot(keys[i][1]-keys[i-1][1],keys[i][2]-keys[i-1][2]));
  return function(t){let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;const a=keys[i],b=keys[i+1];const u=W.clamp((t-a[0])/(b[0]-a[0]));
    const x=W.lerp(a[1],b[1],u),z=W.lerp(a[2],b[2],u),y=W.lerp(a[3]||0,b[3]||0,u);const moving=(t>a[0]&&t<b[0]&&(a[1]!==b[1]||a[2]!==b[2]));
    let hx=b[1]-a[1],hz=b[2]-a[2];if(!hx&&!hz){for(let j=i;j>0;j--){hx=keys[j][1]-keys[j-1][1];hz=keys[j][2]-keys[j-1][2];if(hx||hz)break;}}
    const spd=Math.hypot(b[1]-a[1],b[2]-a[2])/Math.max(.001,b[0]-a[0]);
    return {x,y,z,yaw:Math.atan2(-hx,-hz),dist:W.lerp(cum[i],cum[i+1],u),moving,spd};};};
W.pose=function(q,p,stride,run){q.position.set(p.x,p.y,p.z);q.rotation.y=p.yaw;W.gait(q,p.dist/stride*Math.PI*2,p.moving?1:0,run&&p.spd>3);};
/* House: faces +z. parts for animation */
W.house=function(o,mat){const G=new T.Group();const w=o.w||8,d=o.d||7,h=o.h||3.4,rh=o.rh||2.4;
  const walls=new T.Mesh(W.merge([{geo:(()=>{const g=new T.BoxGeometry(w,h,d);g.translate(0,h/2,0);return g;})(),color:o.wall||'#e8d9c0'}]),mat);G.add(walls);
  const sh=new T.Shape();sh.moveTo(-w/2-.4,0);sh.lineTo(0,rh);sh.lineTo(w/2+.4,0);sh.lineTo(-w/2-.4,0);
  const rg=new T.ExtrudeGeometry(sh,{depth:d+.8,bevelEnabled:false});rg.translate(0,h,-d/2-.4);
  const roof=new T.Mesh(W.merge([{geo:rg,color:o.roof||'#9b3b2e'}]),mat);G.add(roof);
  const door=new T.Group();door.position.set(-.55+(o.doorX||0),0,d/2+.03);G.add(door);
  const dm=new T.Mesh(W.merge([{geo:(()=>{const g=new T.BoxGeometry(1.1,2.1,.1);g.translate(.55,1.05,0);return g;})(),color:o.door||'#6b3f26'}]),mat);door.add(dm);
  const wins=[];[[-w*.3,1.9],[w*.3,1.9]].forEach(([x,y])=>{const f=new T.Mesh(W.merge([{geo:new T.BoxGeometry(1.4,1.2,.08),color:'#f4f1e6'}]),mat);f.position.set(x,y,d/2+.02);G.add(f);
    const gl=new T.Mesh(new T.PlaneGeometry(1.2,1),new T.MeshStandardMaterial({color:o.glass||'#9cc9e6',roughness:.2,metalness:.2}));gl.position.set(x,y,d/2+.07);G.add(gl);wins.push(gl);});
  if(o.chimney!==false){const c=new T.Mesh(W.merge([{geo:new T.BoxGeometry(.7,1.6,.7),color:'#7a4a3a'}]),mat);c.position.set(w*.25,h+rh*.6,-d*.2);G.add(c);}
  W.shadowAll(G,true,true);G.userData={walls,roof,door,wins,w,d,h,rh};return G;};
W.tree=function(seed,mat,o){o=o||{};const r=W.rng(seed*31+7);const G=new T.Group();const th=(o.h||3)*(.8+r()*.5);
  const parts=[{geo:(()=>{const g=new T.CylinderGeometry(.14,.24,th,6);g.translate(0,th/2,0);return g;})(),color:o.trunk||'#6b4a32'}];
  const greens=o.greens||['#4f8f3a','#5fa043','#3f7a35','#6aa84f','#2f6b3a'];const n=2+Math.floor(r()*3);
  for(let i=0;i<n;i++){const s=(o.s||1.4)*(.7+r()*.6);const g=new T.IcosahedronGeometry(s,0);g.translate((r()-.5)*1.2,th+(r()-.2)*1.2,(r()-.5)*1.2);parts.push({geo:g,color:greens[Math.floor(r()*greens.length)]});}
  if(o.pine){parts.length=1;for(let i=0;i<3;i++){const g=new T.ConeGeometry(1.6-i*.4,1.8,7);g.translate(0,th*.6+i*1.1,0);parts.push({geo:g,color:greens[i%greens.length]});}}
  const m=new T.Mesh(W.merge(parts),mat);m.castShadow=true;G.add(m);return G;};
W.bird=function(mat,col){const G=new T.Group();const body=new T.Mesh(W.merge([{geo:new T.BoxGeometry(.18,.16,.5),color:col||'#3a3a44'}]),mat);G.add(body);
  const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute([0,0,-.15,0,0,.15,.7,0,0],3));wg.computeVertexNormals();
  const wm=new T.MeshStandardMaterial({color:col||'#3a3a44',side:T.DoubleSide,roughness:.9});
  const L=new T.Mesh(wg,wm),R=new T.Mesh(wg,wm);R.rotation.y=Math.PI;G.add(L,R);G.userData={L,R};return G;};
W.flap=function(b,ph){const a=Math.sin(ph)*.9;b.userData.L.rotation.z=a;b.userData.R.rotation.z=-a;};
W.tuftGeo=function(col){const parts=[];for(let i=0;i<5;i++){const g=new T.ConeGeometry(.05,.5+i%3*.15,3);g.translate(0,.25,0);g.rotateZ((i-2)*.22);g.rotateY(i*1.3);parts.push({geo:g,color:col||'#5a9a3a'});}return W.merge(parts);};
/* Procedural planet texture */
W.planetTex=function(mode,N){N=N||512;const M=N/2;const c=document.createElement('canvas');c.width=N;c.height=M;const g=c.getContext('2d');const img=g.createImageData(N,M);
  const vn=(x,y,z)=>Math.sin(x*1.7+Math.sin(y*2.3)*1.3)+Math.sin(y*2.1+Math.sin(z*1.9)*1.2)+Math.sin(z*1.6+Math.sin(x*2.7)*1.1)+.5*Math.sin(x*4.1+y*3.3)+.5*Math.sin(y*4.7-z*3.9)+.35*Math.sin(z*6.3+x*5.1);
  for(let j=0;j<M;j++)for(let i=0;i<N;i++){const lon=(i/N)*Math.PI*2,lat=(.5-j/M)*Math.PI;const x=Math.cos(lat)*Math.cos(lon),y=Math.sin(lat),z=Math.cos(lat)*Math.sin(lon);
    const v=vn(x*1.6,y*1.6,z*1.6);const L=v>.55;const ice=Math.abs(lat)>1.28;const o=(j*N+i)*4;let col;
    if(mode==='day'){col=ice?[235,242,250]:L?(v>1.6?[150,130,90]:[70+v*12,140-v*10,62]):[30+v*6,90+v*8,170];}
    else col=ice?[170,185,205]:L?[58+v*10,82+v*8,60]:[16,38,86];
    img.data[o]=col[0];img.data[o+1]=col[1];img.data[o+2]=col[2];img.data[o+3]=255;}
  g.putImageData(img,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};
W.stars=function(scene,n,d){const g=new T.BufferGeometry();const p=new Float32Array(n*3);const r=W.rng(77);for(let i=0;i<n;i++){const a=r()*6.283,b=Math.acos(2*r()-1);p[i*3]=d*Math.sin(b)*Math.cos(a);p[i*3+1]=d*Math.cos(b);p[i*3+2]=d*Math.sin(b)*Math.sin(a);}
  g.setAttribute('position',new T.BufferAttribute(p,3));const s=new T.Points(g,new T.PointsMaterial({size:d/220,color:'#dfe6ff'}));scene.add(s);return s;};
W.atmo=function(r,col){return new T.Mesh(new T.SphereGeometry(r,48,32),new T.ShaderMaterial({transparent:true,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{c:{value:new T.Color(col||'#4f8cff')}},vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader:'uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(n,v)),3.);gl_FragColor=vec4(c*f*1.6,1.);}'}));};
/* Rippling water plane */
W.water=function(w,d,sx,sz,col,op){const g=new T.PlaneGeometry(w,d,sx,sz);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.MeshStandardMaterial({color:col||'#2d6a80',roughness:.15,metalness:.35,transparent:op!==undefined,opacity:op===undefined?1:op,flatShading:true}));
  const base=g.attributes.position.array.slice();m.userData.ripple=function(t,amp){const p=g.attributes.position.array;for(let i=0;i<p.length;i+=3){const x=base[i],z=base[i+2];p[i+1]=amp*(Math.sin(x*.9+t*2.1)+Math.sin(z*.7-t*1.7)+.5*Math.sin((x+z)*1.9+t*3.1));}g.attributes.position.needsUpdate=true;g.computeVertexNormals();};return m;};
/* Rain streaks */
W.rain=function(scene,n,box,col){const g=new T.BufferGeometry();const p=new Float32Array(n*6);g.setAttribute('position',new T.BufferAttribute(p,3));
  const m=new T.LineSegments(g,new T.LineBasicMaterial({color:col||'#b8c8dc',transparent:true,opacity:.55}));m.frustumCulled=false;scene.add(m);const r=W.rng(31);const D=[];for(let i=0;i<n;i++)D.push([box[0]+r()*(box[1]-box[0]),box[2]+r()*(box[3]-box[2]),r()]);
  m.userData.update=function(t,on){const H=box[5]-box[4];for(let i=0;i<n;i++){const [x,z,ph]=D[i];const y=on?box[5]-((t*22+ph*H)%H):-999;p[i*6]=x;p[i*6+1]=y;p[i*6+2]=z;p[i*6+3]=x+.05;p[i*6+4]=y-.9;p[i*6+5]=z+.1;}g.attributes.position.needsUpdate=true;};return m;};
/* Label helper: items [[t0,t1,title,sub]] */
W.labels=function(lbl,lt,ls,items){return function(t){let a=0;for(const it of items){if(t>=it[0]-.05&&t<=it[1]){lt.textContent=it[2];ls.textContent=it[3]||'';a=W.sstep(it[0],it[0]+.3,t)*(1-W.sstep(it[1]-.3,it[1],t));lbl.style.transform=`scale(${1+.2*(1-W.sstep(it[0],it[0]+.35,t))})`;break;}}lbl.style.opacity=a;};};
W.dip=function(el,ts,t){let a=0;for(const c of ts){a=Math.max(a,1-W.clamp(Math.abs(t-c)/.18));}el.style.opacity=a;};
})();
