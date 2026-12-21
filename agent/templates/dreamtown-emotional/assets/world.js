      const R=W.renderer(root);R.toneMappingExposure=1.05;
      const scene=new T.Scene();
      const cam=new T.PerspectiveCamera(40,1080/1920,.1,2000);
      const sky=W.sky(scene);
      scene.fog=new T.Fog('#120f2e',180,950);
      const hemi=new T.HemisphereLight('#dcefff','#8a7a5a',1.2);scene.add(hemi);
      const sun=new T.DirectionalLight('#fff1d6',2.8);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
      sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;scene.add(sun,sun.target);
      const MC={};const M=c=>MC[c]||(MC[c]=new T.MeshStandardMaterial({color:c,roughness:.75}));
      function box(w,h,d,c,x,y,z,p){const m=new T.Mesh(new T.BoxGeometry(w,h,d),typeof c==='string'?M(c):c);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(p||scene).add(m);return m;}
      function cyl(r1,r2,h,seg,c,x,y,z,p){const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,seg),typeof c==='string'?M(c):c);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(p||scene).add(m);return m;}
      function ctex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');fn(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
      const S=W.sstep,clamp=W.clamp,lerp=W.lerp,PI=Math.PI,D2R=PI/180;
      const sm=x=>{x=clamp(x);return x*x*(3-2*x);};
      const hash=W.hash;
      const gold=new T.MeshStandardMaterial({color:'#f2c14e',roughness:.25,metalness:.85,emissive:'#7a5200',emissiveIntensity:.32});

      /* ---------- THE MUSIC BOX ---------- */
      const RD=50;
      const boxG=new T.Group();scene.add(boxG);
      const woodT=ctex(512,512,(g)=>{g.fillStyle='#7a3f1d';g.fillRect(0,0,512,512);const r=W.rng(11);
        for(let i=0;i<140;i++){g.strokeStyle=`rgba(${40+r()*40|0},${18+r()*16|0},6,${.18+r()*.25})`;g.lineWidth=1+r()*3;g.beginPath();const y=r()*512;g.moveTo(0,y);g.bezierCurveTo(170,y+r()*30-15,340,y+r()*30-15,512,y+r()*20-10);g.stroke();}});
      woodT.wrapS=woodT.wrapT=T.RepeatWrapping;woodT.repeat.set(3,1);
      const woodM=new T.MeshStandardMaterial({map:woodT,roughness:.55});
      const body=new T.Mesh(new T.BoxGeometry(124,44,124),woodM);body.position.y=-23.6;body.receiveShadow=true;boxG.add(body);
      // gold inlay frame on each side
      [[0,0],[PI/2,0],[PI,0],[-PI/2,0]].forEach(([a])=>{const g=new T.Group();g.rotation.y=a;boxG.add(g);
        box(104,1.2,.6,gold,0,-6,62.2,g);box(104,1.2,.6,gold,0,-41,62.2,g);box(1.2,36,.6,gold,-52,-23.5,62.2,g);box(1.2,36,.6,gold,52,-23.5,62.2,g);
        const cr=cyl(5,5,.6,6,gold,0,-23.5,62.2,g);cr.rotation.x=PI/2;});
      [[-62,-62],[62,-62],[-62,62],[62,62]].forEach(([x,z])=>{cyl(2.4,2.4,46,12,gold,x,-23,z,boxG);cyl(3.2,3.2,2,12,gold,x,.2,z,boxG);});
      // top deck
      const deckT=ctex(512,512,(g)=>{g.fillStyle='#5e2b12';g.fillRect(0,0,512,512);g.strokeStyle='#d9a93c';g.lineWidth=8;g.strokeRect(20,20,472,472);g.lineWidth=3;g.strokeRect(38,38,436,436);});
      const deck=new T.Mesh(new T.BoxGeometry(124,1.2,124),[woodM,woodM,new T.MeshStandardMaterial({map:deckT,roughness:.6}),woodM,woodM,woodM]);deck.position.y=-1.2;deck.receiveShadow=true;boxG.add(deck);
      // lid (open, mirror inside)
      const lidG=new T.Group();lidG.position.set(0,-.6,-62);lidG.rotation.x=-(PI/2+.2);boxG.add(lidG);
      const lid=new T.Mesh(new T.BoxGeometry(124,3,124),woodM);lid.position.set(0,1.5,62);lid.castShadow=true;lidG.add(lid);
      const lidInT=ctex(1024,1024,(g)=>{const gr=g.createLinearGradient(0,0,0,1024);gr.addColorStop(0,'#2b1650');gr.addColorStop(1,'#5a2f7a');g.fillStyle=gr;g.fillRect(0,0,1024,1024);
        const r=W.rng(9);g.fillStyle='#ffe9a8';for(let i=0;i<180;i++){const x=r()*1024,y=r()*1024,s=1+r()*3;g.beginPath();g.arc(x,y,s,0,7);g.fill();}
        g.strokeStyle='#e8b84a';g.lineWidth=18;g.strokeRect(40,40,944,944);g.lineWidth=6;g.strokeRect(80,80,864,864);
        const mg=g.createRadialGradient(512,500,40,512,500,330);mg.addColorStop(0,'#eef3ff');mg.addColorStop(.7,'#b9c6e6');mg.addColorStop(1,'#8796c4');g.fillStyle=mg;g.beginPath();g.ellipse(512,500,260,330,0,0,7);g.fill();
        g.lineWidth=22;g.strokeStyle='#e8b84a';g.stroke();
        g.fillStyle='#e8b84a';g.font='bold 120px serif';g.textAlign='center';g.fillText('\u266B',512,930);g.fillText('\u266A',200,200);g.fillText('\u266A',824,200);});
      const lidIn=new T.Mesh(new T.PlaneGeometry(122,122),new T.MeshStandardMaterial({map:lidInT,roughness:.35,metalness:.2,emissive:'#3a2060',emissiveIntensity:.25}));
      lidIn.rotation.x=PI/2;lidIn.position.set(0,-.05,62);lidG.add(lidIn);
      // disc (town ground)
      const discT=ctex(1024,1024,(g)=>{g.fillStyle='#cfe3a8';g.fillRect(0,0,1024,1024);const r=W.rng(4);for(let i=0;i<900;i++){g.fillStyle=r()>.5?'rgba(120,170,80,.18)':'rgba(240,250,200,.2)';g.fillRect(r()*1024,r()*1024,6,6);}});
      const disc=new T.Mesh(new T.CylinderGeometry(RD,RD,1.6,128),[new T.MeshStandardMaterial({color:'#9b1d2e',roughness:.9}),new T.MeshStandardMaterial({map:discT,roughness:.95}),M('#6b1020')]);
      disc.position.y=-.8;disc.receiveShadow=true;scene.add(disc);
      const rim=new T.Mesh(new T.TorusGeometry(RD+.2,.7,12,180),gold);rim.rotation.x=PI/2;rim.position.y=.05;rim.castShadow=true;scene.add(rim);
      // plaza + ring roads
      const plazaT=ctex(512,512,(g)=>{g.fillStyle='#e9dcc0';g.fillRect(0,0,512,512);g.strokeStyle='rgba(150,120,80,.35)';g.lineWidth=3;for(let r=20;r<256;r+=26){g.beginPath();g.arc(256,256,r,0,7);g.stroke();}
        for(let i=0;i<24;i++){g.save();g.translate(256,256);g.rotate(i*PI/12);g.beginPath();g.moveTo(0,0);g.lineTo(0,-256);g.stroke();g.restore();}});
      const plaza=new T.Mesh(new T.CircleGeometry(12.5,64),new T.MeshStandardMaterial({map:plazaT,roughness:.9}));plaza.rotation.x=-PI/2;plaza.position.y=.02;plaza.receiveShadow=true;scene.add(plaza);
      [[12.5,16],[31.5,35]].forEach(([a,b])=>{const rd=new T.Mesh(new T.RingGeometry(a,b,128),M('#8a7f8f'));rd.rotation.x=-PI/2;rd.position.y=.03;rd.receiveShadow=true;scene.add(rd);});
      const PA=(a,r,y)=>[Math.sin(a)*r,y||0,Math.cos(a)*r];
      // stars all around (floating in the dark)
      const sg=new T.BufferGeometry();const sp=new Float32Array(3000*3);const srr=W.rng(5);
      for(let i=0;i<3000;i++){const u=srr()*2-1,a=srr()*PI*2,r=Math.sqrt(1-u*u);sp[i*3]=Math.cos(a)*r*700;sp[i*3+1]=u*700;sp[i*3+2]=Math.sin(a)*r*700;}
      sg.setAttribute('position',new T.BufferAttribute(sp,3));
      const stars=new T.Points(sg,new T.PointsMaterial({color:'#ffffff',size:1.7,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars);
      const underGlow=new T.Sprite(new T.SpriteMaterial({map:W.dotTex(),color:'#8a6cff',transparent:true,opacity:.55,depthWrite:false,fog:false,blending:T.AdditiveBlending}));underGlow.scale.set(320,180,1);underGlow.position.set(0,-60,0);scene.add(underGlow);
      const moon=new T.Mesh(new T.SphereGeometry(16,32,16),new T.MeshBasicMaterial({color:'#fff6dc',fog:false}));moon.position.set(-170,240,-330);scene.add(moon);
      const moonGlow=new T.Sprite(new T.SpriteMaterial({map:W.dotTex(),color:'#bcd4ff',transparent:true,opacity:.5,depthWrite:false,fog:false,blending:T.AdditiveBlending}));moonGlow.scale.set(120,120,1);moonGlow.position.copy(moon.position);scene.add(moonGlow);

      /* ---------- TOWER ---------- */
      const HUBH=16.6;
      const hubT=ctex(512,512,(g)=>{for(let i=0;i<16;i++){g.fillStyle=i%2?'#ffd6e0':'#fff5e6';g.fillRect(i*32,0,32,512);}g.fillStyle='rgba(0,0,0,.05)';for(let y=0;y<512;y+=64)g.fillRect(0,y,512,3);});
      hubT.wrapS=hubT.wrapT=T.RepeatWrapping;hubT.repeat.set(2,2);
      const hub=new T.Mesh(new T.CylinderGeometry(4,4.6,HUBH,40),new T.MeshStandardMaterial({map:hubT,roughness:.7}));hub.position.y=HUBH/2;hub.castShadow=true;hub.receiveShadow=true;scene.add(hub);
      [2,6,10,14].forEach(y=>{const b=new T.Mesh(new T.TorusGeometry(4.35-y*.02,.18,8,48),gold);b.rotation.x=PI/2;b.position.y=y;scene.add(b);});
      cyl(5.4,5.8,1.2,40,gold,0,.6,0);
      // gear-room door (front, +z)
      box(2.2,3.4,.4,'#2a1608',0,1.7+1.2,4.45);const arch=cyl(1.1,1.1,.4,24,'#2a1608',0,4.6,4.45);arch.rotation.x=PI/2;
      const doorGlow=new T.MeshStandardMaterial({color:'#3a2208',emissive:'#ffb347',emissiveIntensity:0});box(1.8,3.0,.1,doorGlow,0,2.9,4.68).castShadow=false;
      const plat=cyl(6.2,5.4,.9,48,gold,0,HUBH-.45,0);
      const platTop=new T.Mesh(new T.CircleGeometry(5.9,48),new T.MeshStandardMaterial({map:ctex(512,512,(g)=>{g.fillStyle='#f3e6f0';g.fillRect(0,0,512,512);g.strokeStyle='#c79bb5';g.lineWidth=6;
        for(let r=40;r<256;r+=44){g.beginPath();g.arc(256,256,r,0,7);g.stroke();}}),roughness:.8}));
      platTop.rotation.x=-PI/2;platTop.position.y=HUBH+.01;platTop.receiveShadow=true;scene.add(platTop);
      const rail=new T.Mesh(new T.TorusGeometry(5.9,.12,8,64),gold);rail.rotation.x=PI/2;rail.position.y=HUBH+1.15;scene.add(rail);
      for(let i=0;i<20;i++){const a=i/20*PI*2;if(Math.abs(Math.sin(a/2))<.12)continue;box(.16,1.15,.16,gold,Math.cos(a)*5.9,HUBH+.57,Math.sin(a)*5.9);}
      // spiral stairs
      const NST=64,STA=2.25*PI*2;
      const stepPos=i=>{const p=i/(NST-1);const a=p*STA;return [Math.cos(a)*5.05,.25+p*(HUBH-.7),Math.sin(a)*5.05,a];};
      for(let i=0;i<NST;i++){const [x,y,z,a]=stepPos(i);const s=box(2.0,.28,1.05,i%2?'#c28a5c':'#d49a6a',x,y-.14,z);s.rotation.y=-a;}
      // keyhole boss + butterfly key
      cyl(1.0,1.15,.5,32,gold,0,HUBH+.25,0);
      function makeKey(){const k=new T.Group();
        cyl(.16,.16,1.4,12,gold,0,.7,0,k);cyl(.3,.3,.2,16,gold,0,1.45,0,k);
        [-1,1].forEach(sd=>{const l=new T.Mesh(new T.TorusGeometry(.42,.15,12,32),gold);l.scale.set(1.15,.85,1);l.position.set(sd*.52,2.0,0);l.castShadow=true;k.add(l);});
        const gem=new T.Mesh(new T.OctahedronGeometry(.2),new T.MeshStandardMaterial({color:'#ff8fd0',emissive:'#ff4fb0',emissiveIntensity:.8,roughness:.2}));gem.position.y=2.0;k.add(gem);k.userData.gem=gem;return k;}
      const key=makeKey();key.position.set(0,HUBH-.4,0);scene.add(key);
      const keyLight=new T.PointLight('#ffd9a0',10,14,1.2);keyLight.position.set(2.2,HUBH+3.4,3.2);scene.add(keyLight);

      /* ---------- TOWN ---------- */
      const COLS=[['#ff8787','#c92a2a'],['#ffa94d','#c25e00'],['#8ce99a','#2b8a3e'],['#63e6be','#0b7285'],['#f783ac','#a61e4d'],['#b197fc','#5f3dc4'],['#74c0fc','#1864ab'],['#ffd43b','#e67700']];
      function roofGeo(w,h,d){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);s.lineTo(-w/2,0);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g;}
      const winMats=[];
      function house(p,ry,wall,roof,sc){const g=new T.Group();g.position.set(p[0],0,p[2]);g.rotation.y=ry;g.scale.setScalar(sc||1);scene.add(g);
        box(6,3.8,5,wall,0,1.9,-2.5,g);const r=new T.Mesh(roofGeo(6.9,2.2,5.7),M(roof));r.position.set(0,3.8,-2.5);r.castShadow=true;r.receiveShadow=true;g.add(r);
        box(1.15,2.15,.12,'#6d4527',-1.5,1.1,.04,g);cyl(.07,.07,.08,8,'#f1c40f',-1.1,1.1,.12,g).rotation.x=PI/2;
        box(.6,1.2,.6,roof,1.6,5.0,-3.5,g);
        const wm=new T.MeshStandardMaterial({color:'#5f86a8',roughness:.25,emissive:'#ffc46b',emissiveIntensity:0});winMats.push(wm);box(1.6,1.25,.1,'#ffffff',1.4,2.25,.03,g);const q=new T.Mesh(new T.PlaneGeometry(1.35,1.0),wm);q.position.set(1.4,2.25,.09);g.add(q);
        return g;}
      const trees=[];
      function tree(p,s,c1,c2){const g=new T.Group();g.position.set(p[0],0,p[2]);g.scale.setScalar(s);scene.add(g);box(.55,1.9,.55,'#7b4a26',0,.95,0,g);box(2.3,1.7,2.3,c1,0,2.6,0,g);box(1.5,1.1,1.5,c2,0,3.8,0,g);trees.push(g);return g;}
      const lamps=[];
      function lamp(p){const g=new T.Group();g.position.set(p[0],0,p[2]);scene.add(g);box(.18,3.6,.18,'#2c2e3a',0,1.8,0,g);
        const hm=new T.MeshStandardMaterial({color:'#fff6da',emissive:'#ffd27a',emissiveIntensity:0});const h=box(.5,.4,.5,hm,0,3.7,0,g);h.castShadow=false;lamps.push(hm);return g;}
      const HA=[];// house angle list (inner ring r=21, outer ring r=41)
      const A_BAKE=PI*.3,A_HOME=-PI*.3;
      for(let i=0;i<10;i++){if(i===1||i===8)continue;const a=i/10*PI*2+PI/10;HA.push([a,21]);}
      for(let i=0;i<16;i++){const a=i/16*PI*2+PI/16;HA.push([a,41.5]);}
      HA.forEach(([a,r],i)=>{const [wall,roof]=COLS[i%8];const p=PA(a,r);house(p,a+PI,wall,roof,r>30?1.1:1);});
      // special inner houses: bakery and home
      const bakeG=house(PA(A_BAKE,21),A_BAKE+PI,'#fff3bf','#e67700',1.05);const homeG=house(PA(A_HOME,21),A_HOME+PI,'#d0ebff','#1c7ed6',1.05);
      const bakeSignT=ctex(512,160,(g)=>{g.fillStyle='#fff8e1';g.fillRect(0,0,512,160);g.strokeStyle='#8a4b12';g.lineWidth=12;g.strokeRect(6,6,500,148);g.fillStyle='#8a4b12';g.font='bold 96px Oswald, Arial Black, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('BAKERY',256,84);});
      {const s=new T.Mesh(new T.PlaneGeometry(4.2,1.3),new T.MeshStandardMaterial({map:bakeSignT}));s.position.set(0,4.35,.2);bakeG.add(s);
        // awning + counter + bread
        const aw=box(6.2,.18,1.8,'#e03131',0,3.4,.9,bakeG);aw.rotation.x=.25;box(3.4,1.05,1.0,'#a0612b',.6,.52,1.9,bakeG);
        for(let i=0;i<5;i++){const b=box(.62,.32,.34,'#d68b3c',-.6+i*.6,1.2,1.9+(i%2)*.12,bakeG);b.rotation.y=.3*(i%2?1:-1);}}
      // remove the (hidden) duplicate ring houses at bake/home angles is not needed: inner ring angles avoid them
      // trees + lamps
      for(let i=0;i<10;i++){const a=i/10*PI*2+PI/10;const tp=PA(a,26.5);tree(tp,.9+hash(i*7)*.3,'#4cae4f','#5cc35f');}
      for(let i=0;i<14;i++){const a=i/14*PI*2+.2;tree(PA(a,47.2),.85+hash(i*3)*.35,'#3f9e46','#5cc35f');}
      for(let i=0;i<12;i++){const a=i/12*PI*2+PI/12;lamp(PA(a,17.2));}
      for(let i=0;i<16;i++){const a=i/16*PI*2+PI/16;lamp(PA(a,30.4));}
      // rule sign at plaza edge, facing +z
      const signT=ctex(512,400,(g)=>{g.fillStyle='#fffdf5';g.fillRect(0,0,512,400);g.fillStyle='#7048e8';g.fillRect(0,0,512,120);
        g.fillStyle='#fff';g.font='bold 92px Oswald, Arial Black, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('ONE RULE',256,64);
        g.fillStyle='#1d1d1d';g.font='bold 60px Oswald, Arial Black, sans-serif';g.fillText('THE SONG',256,190);g.fillText('CAN NEVER',256,260);g.fillText('STOP!',256,330);
        g.strokeStyle='#1d1d1d';g.lineWidth=10;g.strokeRect(5,5,502,390);});
      const SGP=[3.2,0,10.6];const signG=new T.Group();signG.position.set(SGP[0],0,SGP[2]);signG.rotation.y=.25;scene.add(signG);
      box(.22,2.6,.22,'#5a4632',-1.3,1.3,0,signG);box(.22,2.6,.22,'#5a4632',1.3,1.3,0,signG);
      {const sb=new T.Mesh(new T.BoxGeometry(3.4,2.65,.14),[M('#fff'),M('#fff'),M('#fff'),M('#fff'),new T.MeshStandardMaterial({map:signT,roughness:.6}),M('#fff')]);sb.position.set(0,3.2,.05);sb.castShadow=true;signG.add(sb);}
      // ball for kids
      const ball=new T.Mesh(new T.SphereGeometry(.3,16,12),new T.MeshStandardMaterial({color:'#ff6b6b',roughness:.5}));ball.castShadow=true;scene.add(ball);

      /* ---------- GEAR ROOM (inside the box) ---------- */
      const GX=400;const gr=new T.Group();gr.position.set(GX,0,0);scene.add(gr);
      const metalT=ctex(256,256,(g)=>{g.fillStyle='#3a2a1c';g.fillRect(0,0,256,256);g.fillStyle='#4a3626';for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i+j)%2)g.fillRect(i*32,j*32,32,32);g.fillStyle='#c9a24a';for(let i=0;i<8;i++)for(let j=0;j<8;j++){g.beginPath();g.arc(i*32+4,j*32+4,2,0,7);g.fill();}});
      metalT.wrapS=metalT.wrapT=T.RepeatWrapping;metalT.repeat.set(5,5);
      const gfl=new T.Mesh(new T.BoxGeometry(24,.2,24),new T.MeshStandardMaterial({map:metalT,roughness:.6,metalness:.3}));gfl.position.y=-.1;gfl.receiveShadow=true;gr.add(gfl);
      box(24,16,.4,woodM,0,8,-9,gr);box(.4,16,24,woodM,-12,8,0,gr);box(.4,16,24,woodM,12,8,0,gr);box(24,.4,24,woodM,0,16,0,gr);
      const brass=new T.MeshStandardMaterial({color:'#d4a64a',roughness:.3,metalness:.85});const copper=new T.MeshStandardMaterial({color:'#c06a3a',roughness:.35,metalness:.8});
      function gear(r,n,th,mat){const g=new T.Group();const c=new T.Mesh(new T.CylinderGeometry(r,r,th,48),mat);c.rotation.x=PI/2;c.castShadow=true;c.receiveShadow=true;g.add(c);
        const hb=new T.Mesh(new T.CylinderGeometry(r*.22,r*.22,th*1.6,24),M('#3a2a1c'));hb.rotation.x=PI/2;g.add(hb);
        for(let i=0;i<n;i++){const a=i/n*PI*2;const t=new T.Mesh(new T.BoxGeometry(r*.16,r*.2,th),mat);t.position.set(Math.cos(a)*(r+r*.08),Math.sin(a)*(r+r*.08),0);t.rotation.z=a;t.castShadow=true;g.add(t);}
        for(let i=0;i<5;i++){const a=i/5*PI*2;const h=new T.Mesh(new T.CylinderGeometry(r*.17,r*.17,th*1.1,16),M('#24180e'));h.rotation.x=PI/2;h.position.set(Math.cos(a)*r*.56,Math.sin(a)*r*.56,0);g.add(h);}
        return g;}
      const GEARS=[[-6,6.5,-7,4.6,28,brass,.25],[5.8,7.2,-7.4,5.2,32,copper,-.22],[1.2,11.8,-6.2,2.4,16,brass,.48],[-2.4,2.6,-5.6,2.6,18,copper,-.44],[8,2.4,-5.2,2.2,14,brass,.5],[-9,12,-7.6,3,20,copper,-.38]].map(([x,y,z,r,n,m,s])=>{const g=gear(r,n,.7,m);g.position.set(x,y,z);gr.add(g);return [g,s];});
      // mainspring (spiral)
      const sprPts=[];for(let i=0;i<=360;i++){const a=i/360*PI*2*6;const r=.35+i/360*2.3;sprPts.push(new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,0));}
      const sprMat=new T.MeshStandardMaterial({color:'#c7ced8',roughness:.25,metalness:.9,emissive:'#ffcf5a',emissiveIntensity:0});
      const spring=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(sprPts),400,.09,8,false),sprMat);spring.position.set(0,4.2,-3.2);spring.castShadow=true;gr.add(spring);
      const sprHub=cyl(.45,.45,.5,16,brass,0,4.2,-3.2,gr);sprHub.rotation.x=PI/2;
      const sprBreak=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.7,.25,0),new T.Vector3(1.3,.2,0),new T.Vector3(1.8,-.2,0)]),24,.09,8,false),sprMat);
      sprBreak.position.set(2.65,4.2,-3.2);gr.add(sprBreak);
      // pinned cylinder + comb
      const pinCyl=new T.Group();pinCyl.position.set(-5.2,1.6,.6);gr.add(pinCyl);
      {const c=new T.Mesh(new T.CylinderGeometry(1.0,1.0,5,32),brass);c.rotation.z=PI/2;c.castShadow=true;pinCyl.add(c);const pr=W.rng(21);
        for(let i=0;i<70;i++){const a=pr()*PI*2,x=-2.3+pr()*4.6;const p=new T.Mesh(new T.CylinderGeometry(.04,.04,.24,6),M('#e9ecef'));p.position.set(x,Math.cos(a)*1.08,Math.sin(a)*1.08);p.rotation.x=a;pinCyl.add(p);}}
      for(let i=0;i<18;i++){box(.18,.08,1.8,'#dee2e6',-7.5+i*.27,1.6,2.3,gr);} box(5.2,.5,.8,'#868e96',-5.2,1.35,3.3,gr);
      const gearL=new T.PointLight('#ffb45c',0,40,1.2);gearL.position.set(GX+2,10,6);scene.add(gearL);
      const sprL=new T.PointLight('#ffd27a',0,16,1.4);sprL.position.set(GX,4.6,-1.6);scene.add(sprL);
