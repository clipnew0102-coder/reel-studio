      /* ---------- NEW PROPS ---------- */
      const RX=.25,RZ=.3,ZX=1.5,ZZ=1.35,WLX=-2.6,WLZ=10.5,BWX=-1.65,ZWX=-3.55;
      const rsam=samosa();rsam.scale.setScalar(1/.42*1.2);rsam.rotation.x=PI/2;rsam.position.set(0,-1.95,.35);rafiq.armR.add(rsam);
      const paper=new T.Group();paper.position.set(0,-1.95,.35);rafiq.armL.add(paper);const pp=cyl(.08,.08,.7,10,'#f3e6c0',0,0,0,paper);pp.rotation.z=PI/2;
      const zmap=new T.Group();zmap.position.set(0,-1.95,.5);zara.armL.add(zmap);const zm=box(2.0,1.4,.05,'#ead9a8',0,0,0,zmap);zm.rotation.x=-.3;
      const coil=new T.Mesh(new T.TorusGeometry(.5,.16,8,20),M('#a0763a'));coil.position.set(0,-1.95,.2);coil.rotation.y=PI/2;zara.armR.add(coil);
      // well
      const well=new T.Group();well.position.set(WLX,GY,WLZ);scene.add(well);
      for(let i=0;i<14;i++){const a=i/14*PI*2;const b=box(.36,.8,.24,i%2?'#9a9a9a':'#858585',Math.cos(a)*.72,.4,Math.sin(a)*.72,well);b.rotation.y=-a+PI/2;}
      const holeT=ctex(256,256,(g)=>{const r=g.createRadialGradient(128,128,4,128,128,128);r.addColorStop(0,'#ffe9a0');r.addColorStop(.08,'#ffb52e');r.addColorStop(.22,'#3a2400');r.addColorStop(.5,'#050505');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,256,256);});
      const holeM=new T.MeshBasicMaterial({map:holeT,toneMapped:false});const hole=new T.Mesh(new T.CircleGeometry(.62,32),holeM);hole.rotation.x=-PI/2;hole.position.y=.84;well.add(hole);
      const up1=box(.12,1.9,.12,'#7b4a26',.78,1.0,0,well),up2=box(.12,1.9,.12,'#7b4a26',-.78,1.0,0,well);const ax=cyl(.06,.06,1.7,8,'#7b4a26',0,1.75,0,well);ax.rotation.z=PI/2;
      const rf1=box(2.0,.08,.75,'#c0392b',0,2.05,.3,well);rf1.rotation.x=-.55;const rf2=box(2.0,.08,.75,'#c0392b',0,2.05,-.3,well);rf2.rotation.x=.55;
      const up3=box(.02,.5,.02,'#d9c79b',0,1.48,0,well),up4=cyl(.14,.11,.2,10,'#7b4a26',0,1.15,0,well);
      const gold=new T.PointLight('#ffb52e',0,6,1.6);gold.position.set(WLX,.6,WLZ);scene.add(gold);
      const stone=box(.07,.06,.07,'#777',0,0,0,null);stone.visible=false;const v4=new T.Vector3();
      /* ---------- HELPERS ---------- */
      const blink=(t,o)=>((t+o)%3.3)<.13;
      function talking(t,a,b){if(t<a||t>b)return false;for(const w of SPEAK)if(t>=w[0]&&t<w[1]){const u=(t-w[0])/(w[1]-w[0]);return u<.72&&((t*9)|0)%3!==2;}return false;}
      function reset(c){c.g.rotation.set(0,0,0);c.body.position.set(0,0,0);c.body.rotation.set(0,0,0);[c.legL,c.legR,c.armL,c.armR,c.head,c.torso].forEach(p=>p.rotation.set(0,0,0));c.torso.position.y=2;}
      function walkPose(c,ph,amp){const s=Math.sin(ph)*amp;c.legL.rotation.x=s;c.legR.rotation.x=-s;c.armL.rotation.x=-s*.9;c.armR.rotation.x=s*.9;c.body.position.y=Math.abs(Math.cos(ph))*.05*amp;}
      function place(c,x,y,z,ry){c.g.position.set(x,y,z);c.g.rotation.y=ry;}
      const easeT=(t,a,b)=>sm((t-a)/(b-a));
      const fa=(x0,z0,x,z)=>Math.atan2(x-x0,z-z0);
      const win=(t,a,b,fi=.12,fo=.15)=>t>=a&&t<b?Math.min(S(a,a+fi,t),1-S(b-fo,b,t)):0;
      const SH=[
        [0,4.4,[1.1,2.0,5.8],[1.0,1.95,5.2],[.3,1.45,.4],[.3,1.45,.4],44],
        [4.4,11.0,[2.6,1.8,6.4],[2.4,1.7,5.8],[1.4,1.0,1.3],[1.4,1.0,1.3],44],
        [11.0,13.3,[2.1,1.5,4.6],[2.0,1.45,4.2],[1.45,1.3,1.35],[1.45,1.3,1.35],42],
        [13.3,16.9,[1.4,2.6,11.6],[1.0,2.4,11.6],[-.4,.8,6.0],[-1.8,.8,9.0],46],
        [16.9,19.3,[.8,1.3,11.8],[.6,1.2,11.8],[-.4,.3,7.2],[-.9,.3,9.4],44],
        [19.3,22.3,[-2.6,6.2,10.25],[-2.6,5.4,10.3],[-2.6,0,10.5],[-2.6,0,10.5],30],
        [22.3,23.2,[-3.4,2.0,5.4],[-3.5,1.95,5.7],[-2.2,.9,10.3],[-2.2,.9,10.3],44],
        [23.2,25.6,[-2.6,5.6,10.3],[-2.6,5.0,10.32],[-2.6,0,10.5],[-2.6,0,10.5],30],
        [25.6,31.0,[-3.0,2.0,5.0],[-3.4,1.9,5.7],[-2.5,.9,10.4],[-2.5,.9,10.4],44],
        [31.0,32.8,[-3.0,1.8,6.0],[-3.1,1.75,6.3],[-2.2,1.0,10.1],[-2.2,1.0,10.1],42],
        [32.8,DUR+.1,[-3.2,2.9,4.4],[-3.5,2.6,5.0],[-2.5,.8,10.3],[-2.5,.8,10.3],46]];
      const v3=new T.Vector3();
      function camAt(t){let s=SH[0];for(const x of SH)if(t>=x[0])s=x;const u=sm((t-s[0])/(s[1]-s[0]));
        cam.position.set(lerp(s[2][0],s[3][0],u),lerp(s[2][1],s[3][1],u),lerp(s[2][2],s[3][2],u));v3.set(lerp(s[4][0],s[5][0],u),lerp(s[4][1],s[5][1],u),lerp(s[4][2],s[5][2],u));
        cam.lookAt(v3);cam.fov=s[6];cam.updateProjectionMatrix();}
      const $$=id=>document.getElementById(id);
      const what=$$('tm-what'),map=$$('tm-map'),mx=$$('tm-x'),mlb=$$('tm-lb'),treas=$$('tm-treas'),night=$$('tm-night'),nos=$$('tm-nos'),who=$$('tm-who'),turn=$$('tm-turn'),abEl=$$('wc-ab'),dimEl=$$('wc-dim'),flashEl=$$('wc-flash'),aEl=$$('wc-A'),bEl=$$('wc-B');
      spot.intensity=0;beam.visible=false;mplate.visible=false;morningSam.visible=false;hearts.forEach(h=>h.visible=false);nameTag.visible=false;star.visible=false;sil.visible=false;puff.forEach(p=>p.visible=false);
      const NT=13.3;
      function look(n){if(n){sky.top.value.set('#070b22');sky.hor.value.set('#1d2a55');sky.bot.value.set('#0d1424');sky.sunAmt.value=0;scene.fog.color.set('#141c38');hemi.color.set('#6f86d0');hemi.groundColor.set('#1a1a2a');hemi.intensity=.5;sun.intensity=.45;sun.color.set('#9fb4ff');
          lamps.forEach(l=>{l.hm.emissiveIntensity=2.2;l.pl.intensity=7;});winMats.forEach(m=>m.emissiveIntensity=1.3);sign.material[4].emissiveIntensity=.8;glassMat.emissiveIntensity=.6;inLight.intensity=2;}
        else{sky.top.value.set('#4d9fff');sky.hor.value.set('#d4ecff');sky.bot.value.set('#bfe3c0');sky.sunAmt.value=.6;scene.fog.color.set('#cfe6ff');hemi.color.set('#dcefff');hemi.groundColor.set('#6f8f4a');hemi.intensity=1.25;sun.intensity=2.7;sun.color.set('#fff1d6');
          lamps.forEach(l=>{l.hm.emissiveIntensity=0;l.pl.intensity=0;});winMats.forEach(m=>m.emissiveIntensity=0);sign.material[4].emissiveIntensity=0;glassMat.emissiveIntensity=0;inLight.intensity=0;}}

      function draw(t){
        look(t>=NT);const td=(t>=19.3&&t<22.3)||(t>=23.2&&t<25.6);[rf1,rf2,up1,up2,up3,up4,ax].forEach(o=>o.visible=!td);
        // ---- Rafiq ----
        reset(rafiq);rafiq.g.visible=t<NT;rsam.visible=false;paper.visible=false;let re=blink(t,.5)?'blink':'open',rm='smile',rb='n';
        if(rafiq.g.visible){place(rafiq,RX,GY,RZ,.25);
          if(t<4.4){rsam.visible=t<2.3;const up=easeT(t,.4,1.0);rafiq.armR.rotation.x=-2.3*up;rafiq.armR.rotation.z=-.35*up;rm=t>1.0&&t<2.3?(((t*6)|0)%2?'open':'flat'):'smile';re=t<1.0?'happy':(t<2.3?'blink':'wide');
            if(t>=2.3){paper.visible=true;rafiq.armR.rotation.x=-.3;const k=easeT(t,2.3,2.8);rafiq.armL.rotation.x=-1.6*k;rafiq.armL.rotation.z=.3*k;rm='o';rb='up';rafiq.head.rotation.x=.25;}}
          else{rafiq.g.rotation.y=fa(RX,RZ,ZX,ZZ);re='open';rm='o';rb='up';rafiq.head.rotation.x=.15;}}
        rafiq.face(re,rm,rb);
        // ---- Zara ----
        reset(zara);zmap.visible=false;coil.visible=false;let ze=blink(t,.6)?'blink':'open',zmo='smile',zb='n';
        if(t<NT){place(zara,ZX,GY,ZZ,-.35);zara.g.visible=t>=4.0;
          if(t>=4.4&&t<11.0){zmap.visible=true;zara.armL.rotation.x=-1.2;zara.armR.rotation.x=-1.2;zara.armL.rotation.z=.2;zara.armR.rotation.z=-.2;zara.head.rotation.x=.35;ze=t<8.4?'open':'wide';zmo=t<8.4?'smile':'o';zb=t<8.4?'n':'up';}
          else if(t>=11.0){zara.g.rotation.y=.25;ze='wide';zmo=talking(t,11.0,12.4)?'o':'grin';zb='up';zara.armL.rotation.x=-2.2;zara.armL.rotation.z=.5;zara.head.rotation.x=.05;}}
        else{zara.g.visible=true;coil.visible=t<19.3;
          if(t<16.9){const k=clamp((t-NT-.1)/3.2);const x=lerp(.4,ZWX,k),z=lerp(3.2,WLZ,k);place(zara,x,GY,z,fa(.4,3.2,ZWX,WLZ));walkPose(zara,t*14,1.0);zara.torso.rotation.x=.15;ze='open';zmo='grin';zb='firm';zara.armR.rotation.x=-.8;}
          else if(t<31.0){place(zara,ZWX,GY,WLZ,fa(ZWX,WLZ,WLX,WLZ));zara.torso.rotation.x=t>=19.3&&t<25.6?.45:0;zara.head.rotation.x=t>=19.3&&t<25.6?.4:0;
            if(t>=26.2){zara.g.rotation.y=fa(ZWX,WLZ,-1.2,6.8);ze='wide';zmo='o';zb='up';zara.torso.rotation.x=-.12;zara.body.position.z=-.05;}else{ze='open';zmo='flat';zb='n';}}
          else{const k=easeT(t,31.0,31.5);place(zara,lerp(ZWX,BWX-.55,k),GY,lerp(WLZ,WLZ-.45,k),fa(ZWX,WLZ,BWX,WLZ));zara.armR.rotation.x=-1.4*k;zara.armR.rotation.z=-.4*k;ze='wide';zmo='o';zb='worried';if(t>=32.8){zara.g.rotation.y=fa(BWX-.55,WLZ-.45,-.8,6.2);zara.head.rotation.y=Math.sin(t*1.3)*.3;}}}
        zara.face(ze,zmo,zb);
        // ---- Bilal ----
        reset(bilal);bilal.acc.fl.visible=false;let be=blink(t,.4)?'blink':'open',bm='smile',bb='n';
        bilal.g.visible=t>=NT;
        if(bilal.g.visible){bilal.acc.fl.visible=t<19.3||t>=25.6;bilal.armR.rotation.x=-1.25;
          if(t<16.9){const k=clamp((t-NT)/3.2);const x=lerp(-.6,BWX,k),z=lerp(3.4,WLZ,k);place(bilal,x,GY,z,fa(-.6,3.4,BWX,WLZ));walkPose(bilal,t*14+1,1.0);bilal.armR.rotation.x=-1.25;bilal.torso.rotation.x=.15;be='open';bm='grin';bb='firm';}
          else if(t<31.0){place(bilal,BWX,GY,WLZ,fa(BWX,WLZ,WLX,WLZ));const lean=t>=19.3&&t<25.6;bilal.torso.rotation.x=lean?.45:0;bilal.head.rotation.x=lean?.4:0;
            if(t>=22.3&&t<23.3){bilal.torso.rotation.x=.2;const k=easeT(t,22.4,22.9);bilal.armL.rotation.x=lerp(-2.6,-.9,k);}
            if(t>=26.2){bilal.g.rotation.y=fa(BWX,WLZ,-1.2,6.8);be='wide';bm='o';bb='up';bilal.torso.rotation.x=-.12;}else{be=lean?'wide':'open';bm=lean?'o':'flat';bb=lean?'up':'n';}}
          else{place(bilal,BWX,GY,WLZ,fa(BWX,WLZ,-.8,6.2));be='wide';bm='o';bb='worried';bilal.head.rotation.y=Math.sin(t*1.1+1)*.3;}}
        bilal.face(be,bm,bb);
        if(bilal.acc.lens)bilal.acc.lens.material.emissiveIntensity=bilal.acc.fl.visible&&t>=NT?2.5:0;
        // ---- cat ----
        cat.g.visible=t>=16.9&&t<32.8;if(cat.g.visible){let x,z,ry;if(t<19.3){const k=clamp((t-16.9)/2.3);x=lerp(-.4,-.85,k);z=lerp(6.0,10.0,k);ry=fa(-.4,6.0,-.85,10.0);cat.b.position.y=Math.abs(Math.sin(t*10))*.03;cat.paw.rotation.x=Math.sin(t*10)*.5;}
          else{x=-.85;z=10.0;ry=fa(x,z,WLX,WLZ);cat.paw.rotation.x=0;cat.b.position.y=0;if(t>=26.2)ry=fa(x,z,-1.2,6.8);}
          cat.g.position.set(x,GY,z);cat.g.rotation.y=ry;cat.tail.rotation.x=t>=26.2?-1.5:-.8+Math.sin(t*3)*.2;cat.face(t>=26.2?'wide':'open');}
        // ---- well glow & stone ----
        const pulse=t>=26.2&&t<31?1+.8*Math.max(0,Math.sin((t-26.2)*5)):1;gold.intensity=t>=NT?(t>=19.3?3*pulse:1.2):0;holeM.color.setScalar(t>=26.2?Math.min(1.6,pulse):1);
        stone.visible=t>=22.75&&t<25.3;if(stone.visible){const d=t-22.75;if(d<.4){bilal.g.updateMatrixWorld(true);bilal.armL.getWorldPosition(v4);const u=d/.4;stone.position.set(lerp(v4.x-.15,WLX,u),lerp(1.3,1.1,u)+Math.sin(u*PI)*.25,lerp(v4.z,WLZ,u));stone.scale.setScalar(1);}
          else{const u=clamp((d-.4)/2.1);stone.position.set(WLX,lerp(1.1,GY+.86,Math.min(1,u*3)),WLZ);stone.scale.setScalar(Math.max(.02,1-Math.pow(u,.6)));}}
        // ---- overlays ----
        what.style.opacity=win(t,2.45,4.4,.05,.2);what.style.transform=`scale(${t<2.45?1.4:1.4-.4*W.eout((t-2.45)/.2)}) rotate(-3deg)`;
        const mv=win(t,5.0,11.0,.1,.2);map.style.opacity=mv;map.style.transform=`translateY(${(1-W.eout((t-5.0)/.4))*600}px) rotate(${-2+Math.sin(t*1.5)}deg)`;
        mx.style.opacity=t<8.4?0:1;mx.style.transform=`scale(${t<8.4?0:Math.min(1,W.eout((t-8.4)/.25))*(1+.08*Math.sin(t*6))}) rotate(-8deg)`;mlb.style.opacity=S(10.2,10.5,t);
        treas.style.opacity=win(t,11.1,13.25,.05);treas.style.transform=`scale(${t<11.1?0:Math.min(1,W.eout((t-11.1)/.25))*(1+.03*Math.sin(t*5))}) rotate(2deg)`;
        night.style.opacity=win(t,13.35,15.0,.1,.3);
        nos.style.opacity=win(t,24.6,25.9,.1);
        who.style.opacity=win(t,28.15,29.1,.05,.1);who.style.transform=`scale(${1+.05*Math.sin(t*20)}) translateX(${Math.sin(t*31)*5}px)`;
        turn.style.opacity=win(t,29.1,31.0,.05);turn.style.transform=`scale(${1+.04*Math.sin(t*18)}) translateX(${Math.sin(t*29)*5}px)`;
        const ab=S(32.8,33.1,t);abEl.style.opacity=ab;const TA=36.5,TB=37.85;const pa=W.eout((t-TA)/.25),pb=W.eout((t-TB)/.25);
        aEl.style.transform=`scale(${t<TA?0:pa*(1+.04*Math.sin(t*5))}) rotate(-3deg)`;bEl.style.transform=`scale(${t<TB?0:pb*(1+.04*Math.sin(t*5+1.5))}) rotate(3deg)`;
        dimEl.style.opacity=Math.max(ab*.45,mv*.35);
        flashEl.style.opacity=t>=26.2&&t<26.5?.45*(1-(t-26.2)/.3):0;
        camAt(t);let kick=0;for(const x of SH){const d=t-x[0];if(d>=0&&d<.15)kick=Math.max(kick,1-d/.15);}cam.fov-=kick*3;cam.updateProjectionMatrix();
        if(t>=26.2&&t<27.0){const k=1-(t-26.2)/.8;cam.position.x+=Math.sin(t*60)*.03*k;}
        R.render(scene,cam);
      }
      function faceTo(c,x,z){const p=c.g.position;return Math.atan2(x-p.x,z-p.z);}
      const tl=gsap.timeline({paused:true});
      W.drive('story',0,DUR,tl,draw);
      window.__timelines["story"] = tl;
    })();
  </script>
</template>
