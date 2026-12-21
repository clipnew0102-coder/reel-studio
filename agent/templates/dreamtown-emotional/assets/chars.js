
      /* ---------- CHARACTERS ---------- */
      const faceCache={};
      function faceTex(ch,eyes,mouth,brow,tears){const k=ch.id+eyes+'|'+mouth+'|'+brow+'|'+(tears||0);if(faceCache[k])return faceCache[k];
        const t=ctex(256,256,(g)=>{g.fillStyle=ch.skin;g.fillRect(0,0,256,256);g.lineCap='round';g.lineJoin='round';
          const ey=112,ex=[84,172];
          function eye(x,k){g.fillStyle='#1b1b1f';g.strokeStyle='#1b1b1f';
            if(k==='open'||k==='sad'||k==='wide'){const rw=k==='wide'?24:18,rh=k==='wide'?30:26;
              g.fillStyle='#fff';g.beginPath();g.ellipse(x,ey,rw+5,rh+5,0,0,7);g.fill();
              g.fillStyle='#1b1b1f';g.beginPath();g.ellipse(x,ey+3,rw-2,rh-2,0,0,7);g.fill();
              g.fillStyle='#fff';g.beginPath();g.arc(x-6,ey-8,7,0,7);g.fill();g.beginPath();g.arc(x+7,ey+9,3.5,0,7);g.fill();
              if(k==='sad'){g.fillStyle=ch.skin;g.beginPath();const s=x<128?1:-1;g.moveTo(x-34,ey-40);g.lineTo(x+34,ey-40);g.lineTo(x+34,ey-12+s*8);g.lineTo(x-34,ey-12-s*8);g.fill();
                g.strokeStyle='#1b1b1f';g.lineWidth=5;g.beginPath();g.moveTo(x-24,ey-12-s*7);g.lineTo(x+24,ey-12+s*7);g.stroke();}}
            else if(k==='happy'){g.lineWidth=11;g.beginPath();g.arc(x,ey+12,18,PI*1.12,PI*1.88);g.stroke();}
            else if(k==='closed'){g.lineWidth=9;g.beginPath();g.arc(x,ey-4,17,PI*.15,PI*.85);g.stroke();}
            else {g.lineWidth=9;g.beginPath();g.moveTo(x-17,ey+4);g.lineTo(x+17,ey+4);g.stroke();}}
          eye(ex[0],eyes);eye(ex[1],eyes);
          if(ch.lash){g.lineWidth=5;g.strokeStyle='#1b1b1f';[[ex[0],-1],[ex[1],1]].forEach(([x,s])=>{g.beginPath();g.moveTo(x+s*18,ey-20);g.lineTo(x+s*30,ey-30);g.stroke();});}
          if(ch.glasses){g.lineWidth=7;g.strokeStyle='#3a3a3a';ex.forEach(x=>{g.beginPath();g.roundRect(x-36,ey-34,72,66,16);g.stroke();});g.beginPath();g.moveTo(ex[0]+36,ey-8);g.lineTo(ex[1]-36,ey-8);g.stroke();}
          g.lineWidth=10;g.strokeStyle=ch.brow||'#2a2018';g.beginPath();const by=ey-46;
          if(brow==='worried'||brow==='sad'){g.moveTo(58,by+6);g.lineTo(104,by-10);g.moveTo(152,by-10);g.lineTo(198,by+6);}
          else if(brow==='up'){g.moveTo(60,by-6);g.quadraticCurveTo(84,by-22,108,by-6);g.moveTo(148,by-6);g.quadraticCurveTo(172,by-22,196,by-6);}
          else if(brow==='firm'){g.moveTo(58,by-8);g.lineTo(106,by+6);g.moveTo(150,by+6);g.lineTo(198,by-8);}
          else{g.moveTo(62,by-2);g.lineTo(106,by-4);g.moveTo(150,by-4);g.lineTo(194,by-2);}
          g.stroke();
          if(ch.blush||tears){g.fillStyle='rgba(255,110,130,.38)';g.beginPath();g.ellipse(52,160,18,11,0,0,7);g.ellipse(204,160,18,11,0,0,7);g.fill();}
          g.fillStyle='#1b1b1f';g.strokeStyle='#1b1b1f';g.lineWidth=9;const my=182;
          if(mouth==='smile'){g.beginPath();g.arc(128,my-22,28,PI*.2,PI*.8);g.stroke();}
          else if(mouth==='grin'){g.beginPath();g.moveTo(90,my-14);g.quadraticCurveTo(128,my+30,166,my-14);g.closePath();g.fill();g.fillStyle='#fff';g.fillRect(104,my-12,48,9);}
          else if(mouth==='open'){g.beginPath();g.ellipse(128,my,20,16,0,0,7);g.fill();g.fillStyle='#e8656f';g.beginPath();g.ellipse(128,my+7,12,6,0,0,7);g.fill();}
          else if(mouth==='shout'){g.beginPath();g.ellipse(128,my,26,24,0,0,7);g.fill();g.fillStyle='#e8656f';g.beginPath();g.ellipse(128,my+11,15,8,0,0,7);g.fill();}
          else if(mouth==='hum'){g.beginPath();g.ellipse(128,my-4,11,8,0,0,7);g.fill();}
          else if(mouth==='o'){g.beginPath();g.ellipse(128,my+2,15,20,0,0,7);g.fill();}
          else if(mouth==='frown'){g.beginPath();g.arc(128,my+22,24,PI*1.2,PI*1.8);g.stroke();}
          else if(mouth==='wobble'){g.beginPath();g.moveTo(100,my+6);g.quadraticCurveTo(114,my-8,128,my+4);g.quadraticCurveTo(142,my-8,156,my+6);g.stroke();}
          else {g.beginPath();g.moveTo(106,my);g.lineTo(150,my);g.stroke();}
          if(ch.stache){g.fillStyle=ch.stache;g.beginPath();g.moveTo(78,my-8);g.quadraticCurveTo(100,my-40,128,my-24);g.quadraticCurveTo(156,my-40,178,my-8);g.quadraticCurveTo(154,my-20,128,my-12);g.quadraticCurveTo(102,my-20,78,my-8);g.fill();}
          if(tears){g.fillStyle='rgba(120,200,255,.95)';ex.forEach(x=>{g.beginPath();g.moveTo(x-4,ey+30);g.lineTo(x+4,ey+30);g.lineTo(x+7,ey+30+tears*70);g.lineTo(x-7,ey+30+tears*70);g.fill();
            g.beginPath();g.arc(x,ey+34+tears*70,10,0,7);g.fill();});}
        });faceCache[k]=t;return t;}
      function avatar(o){const g=new T.Group();scene.add(g);const body=new T.Group();body.scale.setScalar(o.s);g.add(body);
        const mk=(w,h,d,c,x,y,z,p)=>box(w,h,d,c,x,y,z,p);
        const legL=new T.Group(),legR=new T.Group();legL.position.set(-.5,2,0);legR.position.set(.5,2,0);body.add(legL,legR);
        [legL,legR].forEach(l=>{mk(.98,2,.98,o.pants,0,-1,0,l);mk(1.0,.4,1.06,o.shoes,0,-1.8,.03,l);});
        const torso=new T.Group();torso.position.set(0,2,0);body.add(torso);mk(2,2,1,o.shirt,0,1,0,torso);
        const arms=[-1,1].map(sd=>{const a=new T.Group();a.position.set(sd*1.5,1.8,0);torso.add(a);mk(.96,1.3,.96,o.sleeve||o.shirt,0,-.45,0,a);mk(.92,.72,.92,o.skin,0,-1.45,0,a);return a;});
        const head=new T.Group();head.position.set(0,2,0);torso.add(head);
        const sk=M(o.skin);const fm=new T.MeshStandardMaterial({roughness:.7});
        const hm=new T.Mesh(new T.BoxGeometry(1.2,1.2,1.2),[sk,sk,sk,sk,fm,sk]);hm.position.y=.62;hm.castShadow=true;head.add(hm);
        const ch={id:o.id,skin:o.skin,stache:o.stache,lash:o.lash,blush:o.blush,brow:o.brow,glasses:o.glasses,g,body,legL,legR,torso,armL:arms[0],armR:arms[1],head,fm,s:o.s,acc:{}};
        o.extra&&o.extra(ch,mk);ch.face=(e,m,b,tr)=>{fm.map=faceTex(ch,e,m,b||'n',tr||0);};ch.face('open','smile');return ch;}

      // narrator, young (10)
      const kid=avatar({id:'k',s:.3,skin:'#e2b07f',shirt:'#ffd43b',sleeve:'#ffd43b',pants:'#3d4a5c',shoes:'#f8f9fa',
        extra:(c,mk)=>{mk(1.28,.34,1.28,'#5a3a22',0,1.34,0,c.head);mk(1.28,.7,.22,'#5a3a22',0,.95,-.56,c.head);mk(.3,.4,1.28,'#5a3a22',-.56,1.05,0,c.head);mk(.3,.4,1.28,'#5a3a22',.56,1.05,0,c.head);
          mk(.5,.24,.3,'#5a3a22',.3,1.28,.55,c.head);mk(2.04,.5,1.04,'#f2b705',0,1.85,0,c.torso);mk(.5,.8,.06,'#e09f00',0,.55,.52,c.torso);}});
      // narrator, 7 years later
      const teen=avatar({id:'t',s:.37,skin:'#e2b07f',shirt:'#3b5bdb',sleeve:'#ffd43b',pants:'#2b2d42',shoes:'#343a40',
        extra:(c,mk)=>{mk(1.28,.36,1.28,'#4a3020',0,1.34,0,c.head);mk(1.28,.6,.22,'#4a3020',0,.98,-.56,c.head);mk(.3,.36,1.28,'#4a3020',-.56,1.08,0,c.head);mk(.3,.36,1.28,'#4a3020',.56,1.08,0,c.head);
          mk(.7,.26,.3,'#4a3020',.25,1.28,.55,c.head);mk(2.1,.5,1.12,'#ffd43b',0,1.82,0,c.torso);}});
      // Mia, big sister
      const miaO={id:'mi',s:.36,skin:'#f1c9a5',shirt:'#9775fa',sleeve:'#9775fa',pants:'#7048e8',shoes:'#5f3dc4',lash:1,blush:1,brow:'#5a2d14',
        extra:(c,mk)=>{const H='#6b3419';mk(1.3,.36,1.3,H,0,1.34,0,c.head);mk(1.3,1.9,.26,H,0,.35,-.56,c.head);mk(.26,1.5,1.28,H,-.6,.55,0,c.head);mk(.26,1.5,1.28,H,.6,.55,0,c.head);
          mk(.9,.28,.3,H,-.22,1.25,.56,c.head);mk(.5,.32,.32,'#ffd43b',.52,1.45,.2,c.head);mk(.3,.3,.3,'#ffd43b',.52,1.45,-.2,c.head);
          mk(2.5,.9,1.3,'#845ef7',0,-.15,0,c.torso);mk(2.08,.24,1.06,'#e5dbff',0,1.9,0,c.torso);}};
      const mia=avatar(miaO);
      const miaG=avatar(Object.assign({},miaO,{id:'mg'}));
      const glowMat=new T.MeshBasicMaterial({color:'#ffe2a0',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false});
      miaG.g.traverse(m=>{if(m.isMesh){m.material=glowMat;m.castShadow=false;m.receiveShadow=false;}});miaG.face=()=>{};
      const halo=new T.Sprite(new T.SpriteMaterial({map:W.dotTex(),color:'#ffd27a',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false}));scene.add(halo);
      // mom
      const mom=avatar({id:'mo',s:.39,skin:'#e8b88f',shirt:'#20c997',sleeve:'#20c997',pants:'#495057',shoes:'#212529',lash:1,
        extra:(c,mk)=>{const H='#3b2416';mk(1.3,.36,1.3,H,0,1.34,0,c.head);mk(1.3,1.0,.26,H,0,.8,-.56,c.head);mk(.7,.7,.7,H,0,1.4,-.7,c.head);mk(.24,.7,1.24,H,-.6,.9,0,c.head);mk(.24,.7,1.24,H,.6,.9,0,c.head);
          mk(1.6,1.6,.08,'#fff4e6',0,.9,.52,c.torso);}});
      // baker
      const baker=avatar({id:'bk',s:.42,skin:'#c68642',shirt:'#f8f9fa',sleeve:'#f8f9fa',pants:'#495057',shoes:'#212529',stache:'#2b1d14',
        extra:(c,mk)=>{mk(1.3,.5,1.3,'#ffffff',0,1.4,0,c.head);mk(1.5,.8,1.5,'#ffffff',0,1.95,0,c.head);mk(1.7,1.7,.08,'#ffe8cc',0,.9,.52,c.torso);}});
      // townsfolk
      const hairs=['#2b1d14','#6b3e1f','#120c08','#c99a3c','#3b2a20','#8d5524'];const skins=['#f1c27d','#e0ac69','#c68642','#8d5524','#ffdbac','#d9a066'];
      function folk(i,kidS){const [wall,roof]=COLS[i%8];const hc=hairs[i%6];
        return avatar({id:'f'+i,s:kidS?.26:.37,skin:skins[(i*3+1)%6],shirt:i%2?wall:roof,sleeve:i%2?wall:roof,pants:i%3?'#343a40':'#495057',shoes:'#212529',lash:i%2,blush:kidS?1:0,
          extra:(c,mk)=>{mk(1.28,.34,1.28,hc,0,1.34,0,c.head);mk(1.28,i%2?1.1:.5,.22,hc,0,i%2?.7:.98,-.56,c.head);if(i%2){mk(.24,.9,1.2,hc,-.6,.85,0,c.head);mk(.24,.9,1.2,hc,.6,.85,0,c.head);}}});}
      const F=[folk(0),folk(1),folk(2),folk(3),folk(4),folk(5),folk(6,1),folk(7,1),folk(8,1)];
      // music notes
      const noteTex=['\u266A','\u266B'].map(ch=>ctex(128,128,(g)=>{g.fillStyle='#fff';g.font='bold 110px serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=6;g.fillText(ch,64,70);}));
      const NOTES=[];for(let i=0;i<54;i++){const s=new T.Sprite(new T.SpriteMaterial({map:noteTex[i%2],color:'#ffe9a8',transparent:true,opacity:0,depthWrite:false,fog:false}));s.visible=false;scene.add(s);NOTES.push(s);}
      const zTex=ctex(128,128,(g)=>{g.fillStyle='#fff';g.strokeStyle='#1d1d3a';g.lineWidth=12;g.font='bold 110px Oswald, Arial Black, sans-serif';g.textAlign='center';g.textBaseline='middle';g.strokeText('Z',64,68);g.fillText('Z',64,68);});
      const ZS=[];for(let i=0;i<12;i++){const s=new T.Sprite(new T.SpriteMaterial({map:zTex,transparent:true,opacity:0,depthWrite:false,fog:false}));s.visible=false;scene.add(s);ZS.push(s);}
      // snow / rain
      const NSN=1600;const snG=new T.BufferGeometry();const snP=new Float32Array(NSN*3);snG.setAttribute('position',new T.BufferAttribute(snP,3));
      const snowM=new T.PointsMaterial({color:'#ffffff',size:.12,transparent:true,opacity:.95,depthWrite:false,map:W.dotTex(),fog:true});
      const snow=new T.Points(snG,snowM);snow.frustumCulled=false;scene.add(snow);
      const snR=W.rng(19);const snD=[];for(let i=0;i<NSN;i++)snD.push([snR(),snR(),snR(),snR()]);
      function updPrecip(kind,tt,cx,cy,cz,sz){snow.visible=!!kind;if(!kind)return;const H=sz*1.2;const rain=kind==='rain';snowM.size=rain?.1:.12;snowM.color.set(rain?'#c8d4f0':'#ffffff');snowM.opacity=rain?.85:.95;
        const vy=rain?22:1.1,vx=rain?7:0;for(let i=0;i<NSN;i++){const d=snD[i];const fall=tt*(vy*(1+d[3]*.5));
        snP[i*3]=cx+((((d[0]*sz*2+fall*vx/vy)%(sz*2))+sz*2)%(sz*2))-sz+(rain?0:Math.sin(tt*.8+d[3]*9)*.4);snP[i*3+1]=cy-H/2+(((d[1]*H-fall)%H)+H)%H;snP[i*3+2]=cz+(d[2]-.5)*sz*2;}snG.attributes.position.needsUpdate=true;}
