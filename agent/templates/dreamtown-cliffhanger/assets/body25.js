      /* ---------- NEW PROPS ---------- */
      const WX=-3.2,WZ=3.0;
      const walM=M('#6b3f22'),cashM=new T.MeshStandardMaterial({color:'#3fae5a',roughness:.6,emissive:'#1d6b30',emissiveIntensity:.25});
      const hw=new T.Group();hw.position.set(0,-1.95,.3);bilal.armL.add(hw);
      box(.75,.14,.55,walM,0,0,0,hw);for(let i=0;i<4;i++){const b=box(.62,.03,.5,cashM,(i-1.5)*.06,.09+i*.012,.06+i*.03,hw);b.rotation.y=(i-1.5)*.12;}
      const hid=new T.Group();hid.position.set(0,-1.95,.3);bilal.armR.add(hid);
      box(.6,.03,.4,'#f8f6ef',0,0,0,hid);box(.6,.032,.1,'#2e86de',0,.002,-.15,hid);box(.16,.034,.18,'#d9a066',-.17,.003,.05,hid);
      const bills=[];const br=W.rng(11);
      for(let i=0;i<34;i++){const m=new T.Mesh(new T.BoxGeometry(.13,.005,.065),cashM);m.visible=false;scene.add(m);const a=br()*PI*2;
        bills.push({m,vx:Math.cos(a)*(.4+br()*.8),vz:Math.sin(a)*(.3+br()*.5)-.1,vy:1.6+br()*1.6,d:br()*.25,sp:6+br()*8,ph:br()*6});}
      /* ---------- HELPERS ---------- */
      const blink=(t,o)=>((t+o)%3.3)<.13;
      function talking(t,a,b){if(t<a||t>b)return false;for(const w of SPEAK)if(t>=w[0]&&t<w[1]){const u=(t-w[0])/(w[1]-w[0]);return u<.72&&((t*9)|0)%3!==2;}return false;}
      function reset(c){c.g.rotation.set(0,0,0);c.body.position.set(0,0,0);c.body.rotation.set(0,0,0);[c.legL,c.legR,c.armL,c.armR,c.head,c.torso].forEach(p=>p.rotation.set(0,0,0));c.torso.position.y=2;}
      function walkPose(c,ph,amp){const s=Math.sin(ph)*amp;c.legL.rotation.x=s;c.legR.rotation.x=-s;c.armL.rotation.x=-s*.9;c.armR.rotation.x=s*.9;c.body.position.y=Math.abs(Math.cos(ph))*.05*amp;}
      function place(c,x,y,z,ry){c.g.position.set(x,y,z);c.g.rotation.y=ry;}
      const easeT=(t,a,b)=>sm((t-a)/(b-a));
      const SH=[
        [0,1.6,[WX,1.7,6.4],[WX,1.65,5.9],[WX,1.3,WZ],[WX,1.3,WZ],44],
        [1.6,3.0,[WX-.15,1.4,5.2],[WX-.17,1.38,4.95],[WX-.35,.95,WZ+.35],[WX-.35,.95,WZ+.35],42],
        [3.0,4.1,[WX,1.75,6.2],[WX,1.7,5.9],[WX,1.4,WZ],[WX,1.4,WZ],42],
        [4.1,5.45,[-.2,2.4,8.5],[-.8,2.2,8.0],[WX,1.0,WZ],[WX,1.0,WZ],46],
        [5.45,7.5,[WX+1.0,1.75,6.0],[WX+.8,1.7,5.7],[WX,1.4,WZ],[WX,1.4,WZ],42],
        [7.5,10.1,[WX-1.1,1.7,5.9],[WX-.9,1.68,5.6],[WX,1.4,WZ],[WX,1.4,WZ],42],
        [10.1,12.8,[WX,1.65,6.4],[WX,1.6,5.7],[WX,1.35,WZ],[WX,1.35,WZ],42],
        [12.8,14.6,[WX,1.65,5.2],[WX,1.62,4.8],[WX,1.5,WZ],[WX,1.5,WZ],42],
        [14.6,16.3,[.8,2.0,5.2],[.6,1.9,4.7],[.3,1.4,.3],[.3,1.4,.3],46],
        [16.3,18.4,[.35,2.25,3.0],[.35,2.2,2.7],[.3,2.0,.25],[.3,2.0,.25],42],
        [18.4,DUR+.1,[WX,1.85,6.9],[WX,1.7,6.4],[WX,1.35,WZ],[WX,1.3,WZ],44]];
      const v3=new T.Vector3();
      function camAt(t){let s=SH[0];for(const x of SH)if(t>=x[0])s=x;const u=sm((t-s[0])/(s[1]-s[0]));
        cam.position.set(lerp(s[2][0],s[3][0],u),lerp(s[2][1],s[3][1],u),lerp(s[2][2],s[3][2],u));v3.set(lerp(s[4][0],s[5][0],u),lerp(s[4][1],s[5][1],u),lerp(s[4][2],s[5][2],u));
        cam.lookAt(v3);cam.fov=s[6];cam.updateProjectionMatrix();}
      const $$=id=>document.getElementById(id);
      const hook=$$('lw-hook'),nob=$$('lw-nobody'),d1=$$('lw-d1'),d2=$$('lw-d2'),d3=$$('lw-d3'),idc=$$('lw-id'),nm=$$('lw-nm'),rent=$$('lw-rent'),abEl=$$('wc-ab'),dimEl=$$('wc-dim'),flashEl=$$('wc-flash'),redEl=$$('lw-red'),aEl=$$('wc-A'),bEl=$$('wc-B');
      sky.top.value.set('#4d9fff');sky.hor.value.set('#d4ecff');sky.bot.value.set('#bfe3c0');sky.sunAmt.value=.6;scene.fog.color.set('#cfe6ff');
      hemi.color.set('#dcefff');hemi.groundColor.set('#6f8f4a');hemi.intensity=1.25;sun.intensity=2.7;sun.color.set('#fff1d6');
      lamps.forEach(l=>{l.hm.emissiveIntensity=0;l.pl.intensity=0;});winMats.forEach(m=>m.emissiveIntensity=0);sign.material[4].emissiveIntensity=0;glassMat.emissiveIntensity=0;inLight.intensity=0;
      zara.g.visible=false;cat.g.visible=false;bilal.acc.fl.visible=false;spot.intensity=0;beam.visible=false;mplate.visible=false;morningSam.visible=false;hearts.forEach(h=>h.visible=false);nameTag.visible=false;star.visible=false;sil.visible=false;puff.forEach(p=>p.visible=false);
      const win=(t,a,b,fi=.12,fo=.15)=>t>=a&&t<b?Math.min(S(a,a+fi,t),1-S(b-fo,b,t)):0;
      const pop=(t,a)=>t<a?0:Math.min(1.12,W.eout((t-a)/.18)*1.12)-Math.max(0,(t-a-.18))*0+(t-a>.18?-.12*Math.min(1,(t-a-.18)/.1):0);

      function draw(t){
        // ---- Bilal ----
        reset(bilal);place(bilal,WX,GY,WZ,0);let be=blink(t,.4)?'blink':'open',bm='smile',bb='n';
        bilal.armL.rotation.x=-1.15;bilal.armL.rotation.z=.35;bilal.head.rotation.x=.28;hid.visible=false;
        if(t<1.6){be='wide';bm='o';bb='up';bilal.body.position.y=Math.abs(Math.sin(t*14))*.03;bilal.torso.rotation.x=-.06;}
        else if(t<4.1){be='happy';bm='laugh';bilal.body.position.y=Math.abs(Math.sin(t*11))*.05;bilal.head.rotation.x=.1;}
        else if(t<5.45){be='open';bm='flat';bb='firm';bilal.head.rotation.x=0;bilal.head.rotation.y=Math.sin((t-4.1)*4.6)*.6;}
        else if(t<10.1){be=blink(t,.3)?'blink':'happy';bm='grin';bilal.head.rotation.x=.05;bilal.body.position.y=Math.abs(Math.sin(t*7))*.03;bilal.head.rotation.z=Math.sin(t*3)*.08;}
        else if(t<12.8){hid.visible=t>=10.6;const k=easeT(t,10.4,10.9);bilal.armR.rotation.x=-1.15*k;bilal.armR.rotation.z=-.35*k;bilal.head.rotation.x=.25;bilal.head.rotation.y=-.15*k;be='open';bm='o';}
        else if(t<14.6){hid.visible=true;bilal.armR.rotation.x=-1.15;bilal.armR.rotation.z=-.35;be='wide';bm='o';bb='up';bilal.head.rotation.x=-.05;bilal.torso.rotation.x=-.12*easeT(t,12.8,13.1);bilal.body.position.x=t>13.6&&t<14.2?Math.sin(t*60)*.01:0;}
        else{be=blink(t,.7)?'blink':'open';bm='flat';bb='worried';bilal.head.rotation.x=.3;if(t>=20.4){bilal.head.rotation.x=.12;be=blink(t,.2)?'blink':'wide';}}
        bilal.face(be,bm,bb);
        // ---- Rafiq ----
        reset(rafiq);rafiq.g.visible=t>=14.4&&t<18.5;
        if(rafiq.g.visible){place(rafiq,.25,GY,.25,0);let re=blink(t,.5)?'blink':'open',rm='frown',rb='worried';
          rafiq.head.rotation.x=.3;rafiq.armL.rotation.x=-.9;rafiq.armR.rotation.x=-.9;
          if(t>=16.3){const k=easeT(t,16.3,16.6);rafiq.armL.rotation.x=lerp(-.9,-2.7,k);rafiq.armR.rotation.x=lerp(-.9,-2.7,k);rafiq.armL.rotation.z=.55*k;rafiq.armR.rotation.z=-.55*k;rafiq.head.rotation.x=lerp(.3,-.05,k);rafiq.head.rotation.z=Math.sin(t*2.5)*.1;re='wide';rm=((t*3)|0)%2?'frown':'o';}
          rafiq.face(re,rm,rb);}
        // ---- bills burst ----
        bills.forEach(o=>{const d=t-o.d;if(d<0||t>=1.6){o.m.visible=false;return;}o.m.visible=true;
          o.m.position.set(WX+.15+o.vx*d,.95+o.vy*d-3.2*d*d,WZ+.35+o.vz*d);o.m.rotation.set(o.ph+d*o.sp,o.ph,d*o.sp*.6);});
        // ---- overlays ----
        const hv=win(t,0,3.95,.01,.2);hook.style.opacity=hv;const hs=t<.3?1.25-.25*W.eout(t/.3):1;hook.style.transform=`scale(${hs}) rotate(${t<.4?Math.sin(t*80)*2*(1-t/.4):-2}deg)`;
        nob.style.opacity=win(t,4.15,5.45);nob.style.transform=`scale(${1+.06*(t-4.15)})`;
        [[d1,7.45],[d2,8.25],[d3,9.2]].forEach(([el,a],i)=>{const v=win(t,a,10.05,.05,.15);el.style.opacity=v;el.style.transform=`scale(${t<a?0:Math.min(1,W.eout((t-a)/.2))}) rotate(${[-6,5,-3][i]}deg)`;});
        const iv=win(t,11.55,13.45);idc.style.opacity=iv;idc.style.transform=`translateY(${(1-W.eout((t-11.55)/.35))*600}px) rotate(${-3+Math.sin(t*2)}deg) scale(${t>=12.9?1+.06*Math.max(0,1-(t-12.9)/.3):1})`;
        nm.style.color=t>=12.9?'#e63946':'#000';
        const rv=win(t,16.25,18.35);rent.style.opacity=rv;rent.style.transform=`scale(${t<16.25?2:2-1*W.eout((t-16.25)/.15)}) rotate(-6deg)`;
        const ab=S(18.4,18.7,t);abEl.style.opacity=ab;const pa=W.eout((t-20.35)/.25),pb=W.eout((t-21.7)/.25);
        aEl.style.transform=`scale(${t<20.35?0:pa*(1+.04*Math.sin(t*5))}) rotate(-3deg)`;bEl.style.transform=`scale(${t<21.7?0:pb*(1+.04*Math.sin(t*5+1.5))}) rotate(3deg)`;
        dimEl.style.opacity=Math.max(iv*.45,rv*.3,ab*.45);
        flashEl.style.opacity=t<.25?.9*(1-t/.25):0;redEl.style.opacity=t>=13.55&&t<14.0?.5*(1-(t-13.55)/.45):0;
        // cut punch: tiny zoom kick on every cut
        camAt(t);let kick=0;for(const x of SH){const d=t-x[0];if(d>=0&&d<.15)kick=Math.max(kick,1-d/.15);}cam.fov-=kick*3;cam.updateProjectionMatrix();
        if(t<.5){const k=1-t/.5;cam.position.x+=Math.sin(t*70)*.02*k;cam.position.y+=Math.cos(t*63)*.02*k;}
        if(t>=13.55&&t<14.1){const k=1-(t-13.55)/.55;cam.position.x+=Math.sin(t*70)*.015*k;}
        R.render(scene,cam);
      }
      const tl=gsap.timeline({paused:true});
      W.drive('story',0,DUR,tl,draw);
      window.__timelines["story"] = tl;
    })();
  </script>
</template>
