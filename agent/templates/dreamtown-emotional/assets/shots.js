
      /* ---------- HELPERS ---------- */
      const v3=new T.Vector3();
      const ALL=[kid,teen,mia,miaG,mom,baker,...F,girl,bigMom,grandpa,teacher];
      function reset(c){c.g.visible=false;c.g.rotation.set(0,0,0);c.g.scale.setScalar(1);c.body.position.set(0,0,0);c.body.rotation.set(0,0,0);[c.legL,c.legR,c.armL,c.armR,c.head,c.torso].forEach(p=>p.rotation.set(0,0,0));c.torso.position.y=2;}
      function put(c,p,ry){c.g.visible=true;c.g.position.set(p[0],p[1],p[2]);c.g.rotation.y=ry||0;}
      function walk(c,ph,a){const s=Math.sin(ph)*a;c.legL.rotation.x=s;c.legR.rotation.x=-s;c.armL.rotation.x=-s*.9;c.armR.rotation.x=s*.9;c.body.position.y=Math.abs(Math.cos(ph))*.05*a;}
      function sit(c,h){c.legL.rotation.x=c.legR.rotation.x=-PI/2;c.body.position.y=h-2*c.s;}
      function lie(c,p,ry){put(c,[p[0],c.s*.5+(p[1]||0),p[2]],ry||0);c.g.rotation.x=-PI/2;}
      const ryTo=(a,b)=>Math.atan2(b[0]-a[0],b[2]-a[2]);
      function stair(p){const a=p*STA;return {p:[Math.cos(a)*5.05,.25+p*(HUBH-.7),Math.sin(a)*5.05],ry:-a,a};}
      function onPlat(ang,r){return [Math.sin(ang)*r,HUBH,Math.cos(ang)*r];}
      function keeper(c,t,spd,ang,r){const rr=r||(c===kid?1.3:1.45);const p=onPlat(ang||0,rr);put(c,p,ryTo(p,[0,0,0]));
        const up=c===kid?-2.35:-2.05;c.armL.rotation.x=up;c.armR.rotation.x=up;c.armL.rotation.z=-.22;c.armR.rotation.z=.22;
        if(spd){c.torso.rotation.y=Math.sin(t*spd*PI*2)*.14;c.armL.rotation.x+=Math.sin(t*spd*PI*2)*.12;c.armR.rotation.x-=Math.sin(t*spd*PI*2)*.12;}}
      function low(c,t){c.armL.rotation.x=c.armR.rotation.x=-1.25+Math.sin(t*5)*.05;c.armL.rotation.z=-.1;c.armR.rotation.z=.1;}
      function climb(c,p,t){const s=stair(p);put(c,s.p,s.ry);walk(c,t*9,.75);c.torso.rotation.x=.12;return s;}
      function blinkE(t,o){return ((t+o)%3.4)<.12;}
      const win=(a,b)=>WORDS.filter(w=>w[1]>=a&&w[1]<b).map(w=>[w[1],w[2]]);
      const TALK=win(12.4,16.5).concat(win(37.6,40.3),win(50.1,53.5),win(70.3,71.4));
      function flap(t,L){for(const w of L)if(t>=w[0]-.03&&t<w[1]+.05)return ((t*11)|0)%3!==2;return false;}
      function headPos(c){c.g.updateMatrixWorld(true);c.head.getWorldPosition(v3);return [v3.x,v3.y+.62*c.s,v3.z];}
      function cuCam(c,d,side,dy,fov,ldy){const h=headPos(c);const ry=c.g.rotation.y+side;return {cam:[[h[0]+Math.sin(ry)*d,h[1]+dy,h[2]+Math.cos(ry)*d],[h[0],h[1]+(ldy||0),h[2]],fov]};}
      function twoCam(a,b,d,side,dy,fov,ldy){const A=headPos(a),B=headPos(b);const m=[(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2];const ang=Math.atan2(B[0]-A[0],B[2]-A[2])+PI/2+(side||0);return {cam:[[m[0]+Math.sin(ang)*d,m[1]+dy,m[2]+Math.cos(ang)*d],[m[0],m[1]+(ldy||0),m[2]],fov]};}
      function LW(g,x,y,z){g.updateMatrixWorld(true);v3.set(x,y,z);g.localToWorld(v3);return [v3.x,v3.y,v3.z];}
      const orbit=(c,r,h,a,fov,ly)=>({cam:[[c[0]+Math.sin(a)*r,c[1]+h,c[2]+Math.cos(a)*r],[c[0],c[1]+(ly||0),c[2]],fov]});

      /* ---------- NOTES / ZZZ ---------- */
      let ni=0;
      function notes(c,t,n,rad,h,spd,col,sz,fall,alpha,seed){for(let k=0;k<n&&ni<NOTES.length;k++,ni++){const s=NOTES[ni];const i=k+(seed||0)*31;
        const life=((t*spd/h+hash(i*1.7+.3))%1+1)%1;const ang=hash(i*3.1)*PI*2+life*1.6;const r=rad*(.35+.65*hash(i*5.3))*(.6+.6*life);
        s.visible=true;s.position.set(c[0]+Math.sin(ang)*r,c[1]+(fall?-1:1)*life*h,c[2]+Math.cos(ang)*r);
        s.material.opacity=Math.sin(life*PI)*(alpha||1);s.material.color.set(col);s.material.blending=col==='#ffd36b'?T.AdditiveBlending:T.NormalBlending;
        const z=sz*(.75+.5*hash(i*7.7));s.scale.set(z,z,1);s.material.rotation=Math.sin(t*2+i)*.3;}}
      let zi=0;
      function zz(p,t,sz){for(let k=0;k<3&&zi<ZS.length;k++,zi++){const s=ZS[zi];const life=((t*.55+k/3)%1);s.visible=true;
        s.position.set(p[0]+life*sz*.9,p[1]+life*sz*2.2,p[2]);s.material.opacity=Math.sin(life*PI);const z=sz*(.5+life*.7);s.scale.set(z,z,1);}}
      const KTOP=[0,HUBH+1.6,0];

      /* ---------- ENV ---------- */
      const PAL={
        V:{top:'#05030f',hor:'#23195a',bot:'#0a0820',fog:'#120f2e',fn:400,ff:1400,hs:'#a6b0ff',hg:'#2a2440',hi:1.45,sc:'#d2d8ff',si:2.1,dir:[-.4,.9,.5],st:1,lamp:1},
        D:{top:'#3b4fa8',hor:'#ffb37a',bot:'#ffd9b0',fog:'#f0b48c',fn:160,ff:900,hs:'#ffe2c4',hg:'#6b4a3a',hi:1.15,sc:'#ffc58a',si:2.7,dir:[.8,.5,.35],st:.25,lamp:.35},
        N:{top:'#0a0a2e',hor:'#3a3480',bot:'#16143e',fog:'#1c1a48',fn:160,ff:900,hs:'#a6a8ff',hg:'#2e2a52',hi:1.6,sc:'#cbd0ff',si:2.1,dir:[-.4,.9,-.6],st:1,lamp:1},
        W:{top:'#0c1734',hor:'#3d5a8f',bot:'#1a2b52',fog:'#2b3f6b',fn:60,ff:400,hs:'#c2d4ff',hg:'#3a4a6a',hi:1.6,sc:'#d6e2ff',si:1.9,dir:[-.4,.9,-.6],st:.7,lamp:1},
        T:{top:'#07070c',hor:'#262a40',bot:'#111320',fog:'#1a1d2c',fn:40,ff:300,hs:'#a9b4d6',hg:'#3a3a46',hi:2.1,sc:'#c6d0ee',si:2.1,dir:[-.5,.9,.4],st:0,lamp:1},
        G:{top:'#120a04',hor:'#2a1708',bot:'#120a04',fog:'#1a0f06',fn:40,ff:200,hs:'#ffcf8a',hg:'#3a2410',hi:.55,sc:'#ffb45c',si:0,dir:[0,1,0],st:0,lamp:0,gear:1},
        R:{top:'#1a1230',hor:'#3a2850',bot:'#1a1230',fog:'#241a34',fn:1400,ff:5200,hs:'#ffd9c0',hg:'#4a3450',hi:1.35,sc:'#ffc89a',si:2.2,dir:[.5,.8,.6],st:0,lamp:.6,room:1,rl:1.2},
        M:{top:'#9cc4ff',hor:'#ffe8d0',bot:'#ffe8d0',fog:'#f6dcc8',fn:1600,ff:5600,hs:'#fff4e6',hg:'#a88a70',hi:1.55,sc:'#fff0d0',si:2.9,dir:[.7,.6,.5],st:0,lamp:.2,room:1,rl:.6,day:1},
        K:{top:'#151518',hor:'#2a2a30',bot:'#151518',fog:'#24242a',fn:250,ff:900,hs:'#b8bdc8',hg:'#4a4a50',hi:1.6,sc:'#d0d6e0',si:1.5,dir:[.3,.9,.4],st:0,lamp:0},
        A:{top:'#6a7fd6',hor:'#ffc4a3',bot:'#ffe3cc',fog:'#f0c9b8',fn:160,ff:900,hs:'#ffe4d0',hg:'#6b5a4a',hi:1.1,sc:'#ffc59a',si:2.4,dir:[.9,.35,.2],st:.3,lamp:.3}};
      const CC={};const col=c=>CC[c]||(CC[c]=new T.Color(c));
      function env(e,focus,shs){const P=PAL[e];sky.top.value.copy(col(P.top));sky.hor.value.copy(col(P.hor));sky.bot.value.copy(col(P.bot));sky.sunAmt.value=e==='D'||e==='A'?.9:0;
        sky.sun.value.set(P.dir[0],Math.max(.05,P.dir[1]*.25),P.dir[2]);
        scene.fog.color.copy(col(P.fog));scene.fog.near=P.fn;scene.fog.far=P.ff;hemi.color.copy(col(P.hs));hemi.groundColor.copy(col(P.hg));hemi.intensity=P.hi;sun.color.copy(col(P.sc));sun.intensity=P.si;
        stars.material.opacity=P.st;moon.visible=moonGlow.visible=P.st>.5&&e!=='W';
        lamps.forEach(m=>m.emissiveIntensity=P.lamp*2.6);winMats.forEach((m,i)=>{m.emissiveIntensity=P.lamp*(i%4===1?0:1.4);m.color.set(P.lamp>.5?'#6b5a40':'#5f86a8');});
        gearL.intensity=P.gear?34:0;room.visible=!!P.room;roomL.intensity=(P.rl||0)*1.6;winGlass.emissive.set(P.day?'#fff2c8':'#5a6fc8');winGlass.emissiveIntensity=P.day?1.4:.6;underGlow.visible=!P.room&&e!=='K';doorGlow.emissiveIntensity=e==='N'||e==='T'||e==='W'?.6:.2;
        const d=new T.Vector3(...P.dir).normalize();sun.target.position.set(focus[0],focus[1],focus[2]);const sd=Math.max(150,(shs||16)*1.6);sun.position.set(focus[0]+d.x*sd,focus[1]+d.y*sd,focus[2]+d.z*sd);
        const z=shs||16;Object.assign(sun.shadow.camera,{left:-z,right:z,top:z,bottom:-z,near:10,far:Math.max(400,sd*2.4)});sun.shadow.camera.updateProjectionMatrix();}

      /* ---------- PLACES ---------- */
      const KH=HUBH;
      const SN=[.247,0,.969];const signAt=d=>[SGP[0]+SN[0]*d,3.0,SGP[2]+SN[2]*d];
      const STREET=a=>PA(a,33.3);
      const KIDS=[0,0,18.8];
      const gp=(x,y,z)=>[GX+x,y,z];
      const BAKER=()=>LW(bakeG,.6,0,1.05);
      const DOOR=()=>LW(homeG,-1.15,0,.5);
      function bakerPose(t,asleep){put(baker,BAKER(),A_BAKE+PI);if(asleep){baker.torso.rotation.x=.75;baker.head.rotation.z=.55;baker.head.rotation.x=-.2;baker.armL.rotation.x=baker.armR.rotation.x=-1.4;baker.face('closed','o','n');}else baker.face('happy','smile','n');}
      function momPose(t,asleep){put(mom,DOOR(),A_HOME+PI);if(asleep){mom.g.rotation.z=.16;mom.head.rotation.z=.35;mom.armL.rotation.z=-.1;mom.face('closed','o','n');}else mom.face('open','smile','n');}
      function kidsPose(t,asleep,jump){[6,7,8].forEach((i,j)=>{const y=asleep?[.75,1.0,.62][j]:Math.abs(Math.sin(t*5.5+j*1.3))*.9;put(F[i],[KIDS[0]-1.4+j*1.4,y,KIDS[2]+(j%2)*.5],PI+(j-1)*.3);
        F[i].legL.rotation.x=-.5;F[i].legR.rotation.x=.3;if(asleep){F[i].armL.rotation.x=F[i].armR.rotation.x=-.25;F[i].head.rotation.x=.45;F[i].face('closed','o','n');}else{F[i].armL.rotation.x=F[i].armR.rotation.x=-2.8;F[i].face('happy','grin','up');}});
        ball.visible=!asleep;ball.position.set(KIDS[0]+.6,asleep?1.9:1.5+Math.abs(Math.sin(t*4))*1.2,KIDS[2]-.6);}
      function walkers(t){[0,1,2,3].forEach((i,j)=>{const a=-.1+j*.055+(t-5.4)*.018;const p=STREET(a);p[0]+=Math.cos(a)*(j%2?.9:-.9);p[2]-=Math.sin(a)*(j%2?.9:-.9);put(F[i],p,a+PI/2);walk(F[i],t*8+j,.75);F[i].head.rotation.z=Math.sin(t*6+j)*.15;F[i].face('happy',j%2?'smile':'grin','n');});}

      /* ---------- NEW STORY HELPERS ---------- */
      const GZ=-290,LIDO=-(PI/2+.2);
      function girlSit(e,m,b,tr){put(girl,[0,TABY-4*92+80,GZ],0);gArms.visible=true;girl.head.rotation.x=-.12;girl.armL.rotation.x=girl.armR.rotation.x=0;girl.face(e||'open',m||'smile',b||'n',tr||0);}
      function girlFace(d,dx,dy,fov,ly){const h=headPos(girl);return {cam:[[h[0]+dx,h[1]+dy,h[2]+55+d],[h[0]+dx*.3,h[1]+(ly||0),h[2]],fov||36]};}
      function eyeCam(d,fov){const h=headPos(girl);const e=[h[0]-19,h[1]+7,h[2]+55];return {cam:[[e[0]+3,e[1]+2,e[2]+d],[e[0],e[1],e[2]],fov||30]};}
      const EDGE=x=>LW(lidG,x,1.5,124.4);
      function onEdge(c,x,ry){const p=EDGE(x);put(c,p,ry===undefined?PI:ry);return p;}
      function overKid(back,up,side,fov){const h=headPos(kid);const g=headPos(girl);return {cam:[[h[0]+(side||0),h[1]+up,h[2]+back],[g[0],g[1]+4,g[2]+30],fov||44]};}
      const MOMP=[650,FLOORY,-1100];
      function momStand(p,e,m,b,paper){put(bigMom,p,ryTo(p,[0,0,GZ]));bigMom.face(e||'open',m||'smile',b||'n');bigMom.acc.paper.visible=!!paper;if(paper){bigMom.acc.paper.position.set(0,.45,.25);bigMom.acc.paper.scale.setScalar(.75);bigMom.armL.rotation.x=bigMom.armR.rotation.x=-1.9;}}
      const CROWD=()=>[F[0],F[1],F[2],F[3],F[4],F[5],baker,grandpa,teacher];
      function dance(t,r,jump){const L=CROWD();L.forEach((c,i)=>{const a=(i/(L.length-1)-.5)*1.1+Math.sin(t*.6)*.05;const rr=(r||10)+(i%2)*1.6;const p=[Math.sin(a)*rr,0,Math.cos(a)*rr];put(c,[p[0],Math.abs(Math.sin(t*(jump?6:4.5)+i))*(jump?.8:.3),p[2]],Math.sin(t*3+i)*.5);
        const w=Math.sin(t*4.5+i*1.3);c.armL.rotation.x=-2.5+w*.4;c.armR.rotation.x=-2.5-w*.4;c.armL.rotation.z=-.3;c.armR.rotation.z=.3;c.torso.rotation.z=w*.12;c.face('happy','grin','up');});
        [F[6],F[7],F[8]].forEach((c,j)=>{put(c,[-2.2+j*2.2,Math.abs(Math.sin(t*6+j))*.6,13.6],0);c.armL.rotation.x=c.armR.rotation.x=-2.8;c.face('happy','grin','up');});}
      function huddle(t){const L=CROWD();L.forEach((c,i)=>{const a=i/L.length*PI*2;const p=[Math.sin(a)*2.3,0,9.5+Math.cos(a)*2.3];put(c,p,ryTo(p,[0,0,9.5]));c.face('open','o','worried');});}
      function climbers(t){const L=[kid,F[0],F[1],grandpa,F[2],baker,F[3],teacher,F[4]];L.forEach((c,i)=>{const pp=clamp(.08+i*.075+(t-46.9)*.06,0,.97);climb(c,pp,t+i*.3);c.face('open','o','n');});}
      function edgeLine(){const L=[F[0],grandpa,F[1],baker,F[2],teacher,F[3],F[4]];L.forEach((c,i)=>{const x=(i<4?-1:1)*(1.6+(i%4)*1.5);onEdge(c,x);c.face('wide','o','up');});onEdge(kid,0);kid.face('wide','o','up');}

      /* ---------- SHOTS: [t0, env, cam [p0,p1,l0,l1,fov] | null, fn(t,u), opts] ---------- */
      const SH=[
        // hook
        [0,'V',[[0,150,330],[0,128,290],[0,-5,0],[0,0,0],40],(t,u)=>{notes(KTOP,t,30,14,24,6,'#ffe9a8',3);},{shs:80,keyspin:.6}],
        [1.25,'R',null,(t,u)=>{girlSit(t<1.75?'closed':'open','flat','n');return eyeCam(lerp(200,160,u),28);},{shs:200,nolid:1}],
        // the town
        [3.2,'D',null,(t,u)=>{notes(KTOP,t,24,10,16,4,'#fff3c4',1.6);return orbit([0,0,0],78,44,lerp(-.45,-.15,u),42,2);},{shs:60,keyspin:.6}],
        [5.15,'D',[PA(-.17,35.2,1.5),PA(-.15,35.1,1.6),PA(.05,32.6,1.5),PA(.07,32.6,1.6),46],(t,u)=>{walkers(t+0.3);},{shs:12}],
        [5.7,'D',null,(t,u)=>{bakerPose(t,0);baker.armR.rotation.x=-1.8+Math.sin(t*6)*.3;return {cam:[LW(bakeG,lerp(.9,.7,u),2.1,lerp(6.4,5.8,u)),LW(bakeG,.5,1.6,1.4),42]};},{shs:10}],
        [6.15,'D',[[1.2,1.8,28.5],[1.0,2.4,24.5],[0,12,0],[0,13,0],46],(t,u)=>{notes(KTOP,t,16,4,9,2.4,'#fff3c4',.9);},{shs:30,keyspin:.5}],
        // every morning the lid opens
        [7.85,'D',[[0,4,34],[0,4,30],[0,30,-40],[0,48,-55],52],null,{shs:60,lid:t=>lerp(-.62,LIDO,sm((t-7.9)/1.1))}],
        [9.0,'D',[[0,7,27],[0,6.5,24.5],[0,1.4,11.5],[0,1.4,11.5],44],(t,u)=>{dance(t);notes([0,3,0],t,20,8,6,2,'#fff3c4',.7);},{shs:16}],
        [10.4,'D',null,(t,u)=>{dance(t);put(kid,[0,Math.abs(Math.sin(t*5))*.3,8],PI*.95);kid.armL.rotation.x=-2.6+Math.sin(t*4.5)*.4;kid.armR.rotation.x=-2.6-Math.sin(t*4.5)*.4;kid.face('happy','grin','up');return cuCam(kid,lerp(3.0,2.6,u),0,.3,36,-.2);},{shs:10}],
        [11.35,'D',null,(t,u)=>{const p=STREET(.02);put(F[4],p,.02+PI);F[4].armL.rotation.z=-.9;F[4].armR.rotation.z=.9;F[4].armL.rotation.x=F[4].armR.rotation.x=-.5;F[4].face('open','flat','up');return cuCam(F[4],lerp(2.6,2.3,u),.3,.05,34,-.3);},{shs:8}],
        [12.4,'D',null,(t,u)=>{const p=STREET(.25);put(grandpa,p,.25+PI);grandpa.armR.rotation.x=-1.2;grandpa.face('happy',flap(t,TALK)?'open':'smile','n');return cuCam(grandpa,lerp(2.5,2.2,u),.35,.05,34,-.3);},{shs:8}],
        [14.7,'D',null,(t,u)=>{const p=STREET(-.25);put(teacher,p,-.25+PI);teacher.armL.rotation.x=-2.4;teacher.face('open',flap(t,TALK)?'open':'smile','up');return cuCam(teacher,lerp(2.5,2.2,u),-.35,.05,34,-.3);},{shs:8}],
        [16.5,'N',[[1.7,KH+2.1,2.5],[1.35,KH+1.95,2.0],[0,KH+1.55,0],[0,KH+1.55,0],38],(t,u)=>{notes(KTOP,t,10,1.6,3,1.2,'#ffe9a8',.32);},{shs:6,keyspin:1.2}],
        // the mirror
        [17.95,'N',null,(t,u)=>{put(kid,[-3,0,8],PI);kid.head.rotation.x=-.45;kid.face('open','o','up');return cuCam(kid,lerp(2.8,2.4,u),.15,.2,34,.1);},{shs:8}],
        [18.95,'N',[[-14,4,14],[-13,4,12],[0,58,-72],[0,61,-74],50],null,{shs:40}],
        [20.75,'N',[[-11,10,10],[-10,13,4],[0,60,-74],[0,60,-74],48],null,{shs:40,mshadow:t=>.8*S(21.4,22.6,t)}],
        [23.05,'N',null,(t,u)=>{put(kid,[-3,0,8],PI);kid.head.rotation.x=-.45;kid.face('wide','o','worried');return cuCam(kid,lerp(2.4,2.0,u),.1,.2,34,.1);},{shs:8,mshadow:.8}],
        // the climb
        [24.85,'N',null,(t,u)=>{const s=climb(kid,lerp(.35,.62,u),t);kid.face('open','flat','firm');return s;},{shs:14,follow:1}],
        [26.35,'N',null,(t,u)=>{const p=onPlat(.4,lerp(3.6,1.8,u));put(kid,p,PI);walk(kid,t*9,.7);kid.face('open','flat','firm');const c=onPlat(1.5,lerp(6.2,5.6,u));return {cam:[[c[0],KH+1.8,c[2]],[p[0],KH+.9,p[2]],42]};},{shs:8,keyspin:.4}],
        [26.95,'N',null,(t,u)=>{const p=onEdge(kid,0);walk(kid,t*6,.2);return {cam:[[p[0]+lerp(4,3,u),p[1]+1.6,p[2]+lerp(6,4.5,u)],[p[0],p[1]+.6,p[2]],40]};},{shs:20}],
        [27.85,'N',null,(t,u)=>{onEdge(kid,0);kid.torso.rotation.x=.3;kid.face('open','o','up');return cuCam(kid,lerp(2.4,2.1,u),0,.2,34,-.1);},{shs:8}],
        // the reveal
        [28.5,'R',null,(t,u)=>{girlSit(t<28.7?'closed':'wide','flat','n');return eyeCam(lerp(185,140,u),28);},{shs:200,nolid:1}],
        [29.7,'R',null,(t,u)=>{girlSit('open','smile','n');onEdge(kid,0);kid.face('wide','o','up');const k=sm(u);return overKid(lerp(1.4,4.5,k),lerp(.8,3,k),.3,lerp(40,56,k));},{shs:200}],
        [31.45,'R',[[430,150,420],[470,170,470],[0,40,-90],[0,40,-90],40],(t,u)=>{girlSit('happy','smile','n');},{shs:320}],
        [33.45,'R',[[280,70,250],[260,60,230],[75,-10,0],[75,-8,0],40],(t,u)=>{girlSit('happy','smile','n');},{shs:200,hand:1,wind:.8}],
        [35.0,'R',null,(t,u)=>{girlSit('open','smile','n');onEdge(kid,0);kid.face('sad','o','worried');return cuCam(kid,lerp(2.2,1.9,u),0,.15,34,-.1);},{shs:10}],
        // mom
        [35.7,'R',[[60,60,-40],[60,70,-60],[650,170,-1100],[650,200,-1100],40],(t,u)=>{girlSit('open','smile','n');momStand(MOMP,'open','flat','n');},{shs:600}],
        [37.6,'R',null,(t,u)=>{momStand(MOMP,'open',flap(t,TALK)?'open':'flat','n');girlSit('open','smile','n');return cuCam(bigMom,lerp(420,360,u),.15,10,34,-15);},{shs:500}],
        [39.35,'R',null,(t,u)=>{girlSit('sad','frown','worried');return girlFace(lerp(250,205,u),0,25,38,0);},{shs:200,nolid:1}],
        [40.35,'R',null,(t,u)=>{girlSit('sad','frown','worried');onEdge(kid,0);kid.face('wide','shout','worried');return cuCam(kid,lerp(2.0,1.7,u),0,.1,34,-.1);},{shs:10,shake:.01}],
        [41.55,'K',[[150,150,-260],[130,135,-225],[0,10,-20],[0,10,-20],40],null,{shs:150,lid:-.3,freeze:1,precip:'snow'}],
        // nobody believes
        [43.95,'N',null,(t,u)=>{const p=lerp(.72,.5,u);const s=stair(p);put(kid,s.p,s.ry+PI);walk(kid,t*12,.9);kid.face('wide','shout','worried');return s;},{shs:14,follow:1}],
        [44.95,'N',null,(t,u)=>{put(baker,[.6,0,14.5],-.35);put(grandpa,[-.6,0,14.5],.35);baker.face('happy','grin','n');grandpa.face('happy','grin','n');baker.torso.rotation.x=Math.sin(t*9)*.08;grandpa.torso.rotation.x=Math.sin(t*9+1)*.08;return {cam:[[0,2.2,lerp(21,20.2,u)],[0,1.7,14.5],40]};},{shs:10}],
        [45.75,'N',null,(t,u)=>{put(kid,[0,0,7.5],0);kid.armR.rotation.x=-2.9;kid.face('open','shout','firm');[F[0],F[1],grandpa,baker].forEach((c,i)=>{put(c,[[-2.6,-1.5,1.5,2.6][i],0,10.5],PI);c.head.rotation.x=-.5;c.face('wide','o','up');});return {cam:[[0,1.9,lerp(13.2,12.6,u)],[0,1.6,7.5],44]};},{shs:12}],
        [46.85,'N',null,(t,u)=>{climbers(t);return orbit([0,8,0],24,4,lerp(.4,.9,u),46,3);},{shs:20}],
        [47.95,'R',null,(t,u)=>{girlSit('open','flat','n');edgeLine();const E=EDGE(0);return {cam:[[E[0],E[1]+lerp(4,6,u),E[2]+lerp(14,18,u)],[0,95,GZ],50]};},{shs:200}],
        [49.45,'R',null,(t,u)=>{girlSit('sad','wobble','worried',.3+u*.6);return girlFace(lerp(250,205,u),0,20,38,0);},{shs:200,nolid:1}],
        // the plan
        [50.15,'R',null,(t,u)=>{girlSit('sad','wobble','worried',.8);onEdge(kid,0);kid.face('open','flat','firm');return cuCam(kid,lerp(2.2,1.9,u),0,.15,34,-.1);},{shs:10}],
        [51.05,'N',[[0,6,18],[0,5.5,17],[0,.8,9.5],[0,.8,9.5],44],(t,u)=>{huddle(t);put(kid,[0,0,9.5],0);kid.face('open',flap(t,TALK)?'open':'flat','firm');},{shs:10}],
        [52.45,'N',null,(t,u)=>{put(kid,[0,0,9.5],0);kid.armR.rotation.x=-3.0;kid.face('happy',flap(t,TALK)?'open':'grin','firm');return cuCam(kid,lerp(2.3,2.0,u),-.5,.1,34,-.2);},{shs:8}],
        [53.65,'G',null,(t,u)=>{put(baker,gp(-1.6,0,.6),-PI/2);baker.armL.rotation.x=baker.armR.rotation.x=-1.4+Math.sin(t*8)*.25;baker.torso.rotation.x=.2-Math.sin(t*8)*.1;baker.face('closed','flat','firm');return {cam:[gp(lerp(-.4,-.8,u),2.5,5.2),gp(-2.6,1.6,.6),40]};},{shs:10}],
        [54.85,'G',null,(t,u)=>{[F[6],F[7]].forEach((c,j)=>{put(c,gp(-6.3+j*1.8,0,4.3),PI);c.armL.rotation.x=c.armR.rotation.x=-1.3+Math.sin(t*7+j)*.2;c.torso.rotation.x=.3;c.face('open','flat','firm');});return {cam:[gp(lerp(-1.2,-1.6,u),2.3,6.2),gp(-5.4,1.2,3.6),40]};},{shs:10}],
        [55.55,'G',null,(t,u)=>{put(leo,gp(1.5,0,2.5),0);leo.face('closed','hum','n');const h=headPos(leo);notes([h[0],h[1],h[2]],t,12,1,1.8,.8,'#ffd36b',.18,false,1,3);return cuCam(leo,lerp(2.6,2.3,u),.3,.1,34,-.25);},{shs:8}],
        [57.15,'G',[gp(7,6.5,10),gp(6,6.2,9),gp(-2,2,0),gp(-2,2,0),44],(t,u)=>{put(baker,gp(-1.6,0,.6),-PI/2);baker.armL.rotation.x=baker.armR.rotation.x=-1.5+Math.sin(t*14)*.3;[F[6],F[7]].forEach((c,j)=>{put(c,gp(-6.3+j*1.8,0,4.3),PI);c.armL.rotation.x=c.armR.rotation.x=-1.3+Math.sin(t*14+j)*.3;});put(leo,gp(1.5,0,2.5),0);leo.face('closed','hum','n');put(kid,gp(3.5,0,1.5),-.5);walk(kid,t*12,.6);},{shs:14}],
        // the next morning
        [58.05,'M',[[330,170,440],[300,150,400],[0,20,-60],[0,20,-60],40],null,{shs:320,lid:-.62}],
        [58.85,'D',[[0,4,34],[0,4,30],[0,30,-40],[0,48,-55],52],null,{shs:60,lid:t=>lerp(-.62,LIDO,sm((t-58.9)/.8))}],
        [59.65,'M',null,(t,u)=>{girlSit('sad','flat','worried');momStand([330,FLOORY,-260],'open','smile','n',1);bigMom.g.rotation.y=ryTo([330,0,-260],[150,0,800]);return {cam:[[lerp(150,140,u),180,lerp(820,760,u)],[330,120,-260],44]};},{shs:600}],
        [61.15,'M',[[340,90,260],[320,85,240],[60,30,-80],[60,30,-80],42],(t,u)=>{girlSit('sad','frown','worried');},{shs:300,hand:1,wind:.6}],
        // the new song
        [62.85,'M',[[0,110,200],[0,150,260],[0,10,0],[0,20,0],42],(t,u)=>{notes([0,5,0],t,54,40,60,12,'#ffd36b',6,false,1);},{shs:120,gold:1,keyspin:2}],
        [64.15,'D',null,(t,u)=>{put(leo,[0,0,10],0);leo.face('closed','hum','n');[F[6],F[7]].forEach((c,j)=>{put(c,[(j?1:-1)*1.3,0,9.6],0);c.face('closed','hum','n');});const h=headPos(leo);notes(h,t,14,1.4,2,.9,'#ffd36b',.2,false,1,4);return cuCam(leo,lerp(3.4,3.0,u),0,.2,36,-.3);},{shs:8,keyspin:1.5}],
        [64.85,'M',null,(t,u)=>{girlSit(u<.5?'open':'wide','o','up');return girlFace(lerp(250,205,u),0,20,38,0);},{shs:200,nolid:1}],
        [66.45,'M',null,(t,u)=>{girlSit('wide','o','up');return eyeCam(lerp(190,165,u),30);},{shs:200,nolid:1}],
        [67.05,'M',null,(t,u)=>{momStand([330,FLOORY,-260],'wide','o','up',1);girlSit('wide','o','up');return cuCam(bigMom,lerp(360,320,u),-.3,0,34,-12);},{shs:500}],
        [68.15,'M',null,(t,u)=>{girlSit('happy','grin','up');edgeLine();CROWD().forEach(c=>c.face('happy','grin','up'));const E=EDGE(0);notes([0,110,GZ+60],t,30,70,40,10,'#ffd36b',5,false,1);return {cam:[[E[0],E[1]+lerp(5,8,u),E[2]+lerp(16,24,u)],[0,95,GZ],52]};},{shs:200,gold:1}],
        [70.3,'M',null,(t,u)=>{girlSit('happy',flap(t,TALK)?'open':'grin','up');return girlFace(lerp(250,205,u),0,20,38,0);},{shs:200,nolid:1}],
        [71.55,'D',[[0,7,27],[0,7.5,24.5],[0,1.4,11.5],[0,1.8,11.5],44],(t,u)=>{dance(t,10,1);notes([0,3,0],t,30,9,8,2.5,'#ffd36b',.8);},{shs:16}],
        // every morning
        [72.45,'M',[[280,70,250],[260,60,230],[75,-10,0],[75,-8,0],40],(t,u)=>{girlSit('happy','smile','n');notes([60,10,0],t,16,40,40,8,'#ffe9a8',4);},{shs:200,hand:1,wind:.8}],
        [74.25,'D',null,(t,u)=>{dance(t);put(kid,[0,Math.abs(Math.sin(t*5))*.3,15.2],0);kid.face('happy','grin','up');notes([0,3,0],t,30,10,8,2.5,['#ffd36b','#ff8fc7','#74c0fc'][((t*2)|0)%3],.8);return orbit([0,0,11.5],15,6,lerp(-.45,.45,u),44,1.5);},{shs:18,keyspin:1}],
        [75.95,'M',[[480,190,380],[440,170,340],[0,40,-90],[0,40,-90],40],(t,u)=>{girlSit('closed','smile','n');girl.head.rotation.z=.25;notes([0,30,0],t,20,40,50,8,'#ffd36b',4);},{shs:320}],
        // she dances with us
        [78.25,'M',[[380,230,520],[360,240,560],[0,80,-200],[0,90,-200],44],(t,u)=>{put(girl,[0,FLOORY,-380],0);const w=Math.sin(t*3.2);girl.torso.rotation.z=w*.15;girl.armL.rotation.x=-2.5+w*.5;girl.armR.rotation.x=-2.5-w*.5;girl.armL.rotation.z=-.3;girl.armR.rotation.z=.3;girl.body.position.y=Math.abs(Math.cos(t*3.2))*.15;girl.face('happy','grin','up');notes([0,40,0],t,40,60,70,9,'#ffd36b',5);},{shs:600}],
        [80.15,'M',null,(t,u)=>{put(girl,[0,FLOORY,-380],0);const w=Math.sin(t*3.2);girl.torso.rotation.z=w*.15;girl.armL.rotation.x=-2.5+w*.5;girl.armR.rotation.x=-2.5-w*.5;girl.armL.rotation.z=-.3;girl.armR.rotation.z=.3;girl.face('happy','grin','up');notes([0,40,0],t,40,60,70,9,'#ffd36b',5);
          const k=sm(u);return {cam:[[lerp(220,700,k),lerp(160,420,k),lerp(320,1100,k)],[0,lerp(60,80,k),-150],44]};},{shs:800}],
      ];
      SH.forEach((s,i)=>{s.end=i+1<SH.length?SH[i+1][0]:DUR+.1;});
      const LABELS=[[58.1,59.7,'THE NEXT MORNING']];
      const FLASH=[28.5];

      /* ---------- DRAW ---------- */
      function draw(t){
        let si=0;for(let i=0;i<SH.length;i++)if(t>=SH[i][0])si=i;
        const s=SH[si],t0=s[0],t1=s.end,o=s[4]||{};const u=clamp((t-t0)/(t1-t0));
        ALL.forEach(reset);ball.visible=false;glowMat.opacity=0;halo.material.opacity=0;ni=0;zi=0;gArms.visible=false;bigMom.acc.paper.visible=false;
        lidG.visible=!o.nolid;lidG.rotation.x=o.lid===undefined?LIDO:(typeof o.lid==='function'?o.lid(t):o.lid);
        mShadow.material.opacity=o.mshadow?(typeof o.mshadow==='function'?o.mshadow(t):o.mshadow)*.9:0;
        key.rotation.y=o.keyspin?(t-t0)*o.keyspin*2.2:0;key.userData.gem.material.emissiveIntensity=.8+.6*Math.sin(t*3);
        handG.visible=!!o.hand;const ws=o.wind?(t-t0)*o.wind*PI:0;sideKey.rotation.y=ws;handG.rotation.y=ws;
        GEARS.forEach(([g,sp])=>g.rotation.z=t*sp);pinCyl.rotation.x=t*.5;sprMat.emissiveIntensity=0;sprL.intensity=0;
        let res=null;if(s[3])res=s[3](t,u,t-t0);
        let P,L,fov;
        if(s[2]){const c=s[2];const k=sm(u)*.85+u*.15;P=[lerp(c[0][0],c[1][0],k),lerp(c[0][1],c[1][1],k),lerp(c[0][2],c[1][2],k)];L=[lerp(c[2][0],c[3][0],k),lerp(c[2][1],c[3][1],k),lerp(c[2][2],c[3][2],k)];fov=c[4];}
        else if(res&&res.cam){P=res.cam[0];L=res.cam[1];fov=res.cam[2];}
        else if(res&&res.p){const a=res.a+.32;P=[Math.cos(a)*14,res.p[1]+3.0,Math.sin(a)*14];L=[res.p[0],res.p[1]+.8,res.p[2]];fov=34;}
        else {P=[20,20,20];L=[0,0,0];fov=40;}
        env(s[1],L,o.shs);
        underGlow.material.color.set(o.gold?'#ffb347':'#8a6cff');
        updPrecip(o.precip,t*.08,L[0],L[1],L[2],o.shs>20?60:9);
        const fz=o.freeze===1?1:0;
        R.domElement.style.filter=fz>0?'saturate(0.15) brightness(0.85) contrast(1.1)':'none';
        const kick=Math.max(0,1-(t-t0)/.14);
        cam.position.set(P[0],P[1],P[2]);v3.set(L[0],L[1],L[2]);cam.lookAt(v3);cam.fov=fov-kick*2.5;cam.updateProjectionMatrix();
        const sh=o.shake||0;cam.position.x+=Math.sin(t*1.3)*.012+Math.sin(t*61)*sh;cam.position.y+=Math.cos(t*1.1)*.01+Math.cos(t*57)*sh;
        R.render(scene,cam);
        // captions
        let wi=-1;for(let i=0;i<WORDS.length;i++){if(WORDS[i][1]<=t)wi=i;else break;}
        let txt='',pk=0;if(wi>=0){const w=WORDS[wi],nx=WORDS[wi+1];const until=nx?Math.min(nx[1],w[2]+.9):w[2]+.9;if(t<until){txt=w[0];pk=1-clamp((t-w[1])/.09);}}
        if(capEl.textContent!==txt)capEl.textContent=txt;capEl.style.transform=`scale(${(1+.14*pk).toFixed(3)})`;
        let lb=null;for(const l of LABELS)if(t>=l[0]&&t<l[1])lb=l;
        if(lb){const a=S(lb[0],lb[0]+.2,t)*(1-S(lb[1]-.2,lb[1],t));lblEl.style.opacity=a;lblEl.style.transform=`scale(${(.8+.2*W.eout((t-lb[0])/.3)).toFixed(3)})`;if(lblT.textContent!==lb[2])lblT.textContent=lb[2];}else lblEl.style.opacity=0;
        let fl=0;for(const f of FLASH)if(t>=f&&t<f+.25)fl=Math.max(fl,.8*(1-(t-f)/.25));if(t>=62.85&&t<63.5)fl=Math.max(fl,1-(t-62.85)/.65);flashEl.style.opacity=fl.toFixed(3);
        fadeEl.style.opacity=S(81.7,82.5,t).toFixed(3);
      }
      const tl=gsap.timeline({paused:true});
      W.drive('story',0,DUR,tl,draw);
      window.__timelines["story"] = tl;
    })();
  </script>
</template>
