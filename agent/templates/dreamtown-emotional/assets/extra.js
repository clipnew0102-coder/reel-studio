
      /* ---------- THE ROOM OUTSIDE THE BOX ---------- */
      cam.far=6000;cam.updateProjectionMatrix();
      boxG.rotation.y=0;
      const TABY=-45.6,FLOORY=-345.6;
      const tableT=ctex(512,512,(g)=>{g.fillStyle='#c99a6b';g.fillRect(0,0,512,512);const r=W.rng(31);for(let i=0;i<90;i++){g.strokeStyle=`rgba(120,80,40,${.12+r()*.2})`;g.lineWidth=1+r()*3;g.beginPath();const y=r()*512;g.moveTo(0,y);g.bezierCurveTo(170,y+r()*20-10,340,y+r()*20-10,512,y);g.stroke();}});
      tableT.wrapS=tableT.wrapT=T.RepeatWrapping;tableT.repeat.set(3,3);
      const table=new T.Mesh(new T.BoxGeometry(1000,30,800),new T.MeshStandardMaterial({map:tableT,roughness:.6}));table.position.set(0,TABY-15,-60);table.receiveShadow=true;scene.add(table);
      const room=new T.Group();scene.add(room);
      [[-430,-430],[430,-430],[-430,300],[430,300]].forEach(([x,z])=>box(40,300,40,'#a87a4e',x,TABY-30-150,z-60,room));
      const wallT=ctex(512,512,(g)=>{g.fillStyle='#f4d6e4';g.fillRect(0,0,512,512);g.fillStyle='#f9e4ee';for(let i=0;i<8;i++)g.fillRect(i*64,0,30,512);g.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<40;i++){g.beginPath();g.arc((i*97)%512,(i*53)%512,6,0,7);g.fill();}});
      wallT.wrapS=wallT.wrapT=T.RepeatWrapping;wallT.repeat.set(6,3);
      const wallM=new T.MeshStandardMaterial({map:wallT,roughness:.9});
      box(3000,20,3000,'#b98b62',0,FLOORY-10,0,room);
      box(3000,1800,20,wallM,0,FLOORY+900,-1400,room);box(20,1800,3000,wallM,-1500,FLOORY+900,0,room);box(20,1800,3000,wallM,1500,FLOORY+900,0,room);box(3000,1800,20,wallM,0,FLOORY+900,1500,room);
      // window on back wall
      const winGlass=new T.MeshStandardMaterial({color:'#2b3c78',emissive:'#5a6fc8',emissiveIntensity:.6});
      box(560,480,8,'#ffffff',-450,FLOORY+800,-1386,room);const wg=box(500,420,6,winGlass,-450,FLOORY+800,-1380,room);wg.castShadow=false;box(500,14,10,'#ffffff',-450,FLOORY+800,-1376,room);box(14,420,10,'#ffffff',-450,FLOORY+800,-1376,room);
      // door on back wall (mom stands here)
      const doorM=new T.MeshStandardMaterial({color:'#fff3c4',emissive:'#ffcf7a',emissiveIntensity:.8});
      box(380,900,10,doorM,700,FLOORY+450,-1388,room).castShadow=false;box(420,30,20,'#ffffff',700,FLOORY+915,-1384,room);
      // bed + shelf + toys
      box(700,160,1000,'#fff',-1100,FLOORY+80,-700,room);box(700,60,1000,'#ff9ec7',-1100,FLOORY+190,-700,room);box(700,300,40,'#c98a5a',-1100,FLOORY+150,-1210,room);
      box(200,60,140,'#ffffff',-1100,FLOORY+240,-1100,room);
      box(500,40,120,'#c98a5a',1100,FLOORY+700,-1330,room);box(80,90,80,'#74c0fc',960,FLOORY+765,-1330,room);box(70,120,70,'#ffd43b',1080,FLOORY+780,-1330,room);box(90,70,90,'#8ce99a',1200,FLOORY+755,-1330,room);
      // desk lamp on the table
      box(60,8,60,'#e64980',-380,TABY+4,-300,room);box(10,140,10,'#e64980',-380,TABY+75,-300,room);const shade=new T.Mesh(new T.ConeGeometry(55,60,24,1,true),new T.MeshStandardMaterial({color:'#ffd8e8',emissive:'#ffcf8a',emissiveIntensity:.6,side:T.DoubleSide}));shade.position.set(-380,TABY+160,-300);room.add(shade);
      const roomL=new T.PointLight('#ffcf9a',0,0,0);roomL.position.set(-200,250,200);scene.add(roomL);
      // mirror shadow (something huge in front)
      const shadowT=ctex(512,512,(g)=>{const gr=g.createRadialGradient(256,300,40,256,300,260);gr.addColorStop(0,'rgba(10,6,20,1)');gr.addColorStop(.7,'rgba(10,6,20,.85)');gr.addColorStop(1,'rgba(10,6,20,0)');g.fillStyle=gr;g.fillRect(0,0,512,512);});
      const mShadow=new T.Mesh(new T.PlaneGeometry(122,122),new T.MeshBasicMaterial({map:shadowT,transparent:true,opacity:0,depthWrite:false,fog:false}));mShadow.rotation.x=PI/2;mShadow.position.set(0,-.25,62);lidG.add(mShadow);
      // the big winding key on the side of the box
      const skG=new T.Group();skG.position.set(62.4,-23,0);skG.rotation.z=-PI/2;scene.add(skG);
      const sideKey=makeKey();sideKey.scale.setScalar(11);skG.add(sideKey);
      // giant hand that turns it (rides with the key)
      const handG=new T.Group();skG.add(handG);
      {const sk='#f6d1b0';box(30,36,14,sk,0,23,-20,handG);box(30,36,14,sk,0,23,20,handG);box(34,14,54,sk,0,40,0,handG);box(40,40,60,sk,0,62,0,handG);box(46,200,46,'#ff8fc7',0,170,0,handG);}

      /* ---------- GIANT GIRL + MOM, TOWN EXTRAS ---------- */
      const girl=avatar({id:'gl',s:92,skin:'#f6d1b0',shirt:'#ff8fc7',sleeve:'#ff8fc7',pants:'#ff8fc7',shoes:'#e64980',lash:1,blush:1,brow:'#7a3b1a',
        extra:(c,mk)=>{const H='#7a3b1a';mk(1.3,.36,1.3,H,0,1.34,0,c.head);mk(1.3,1.1,.26,H,0,.8,-.56,c.head);mk(.26,.9,1.28,H,-.6,.85,0,c.head);mk(.26,.9,1.28,H,.6,.85,0,c.head);mk(1.0,.26,.3,H,-.1,1.24,.56,c.head);
          mk(.36,1.0,.36,H,-.85,.55,-.1,c.head);mk(.36,1.0,.36,H,.85,.55,-.1,c.head);mk(.5,.3,.3,'#f783ac',-.85,1.1,-.1,c.head);mk(.5,.3,.3,'#f783ac',.85,1.1,-.1,c.head);
          mk(2.3,.8,1.2,'#f783ac',0,-.1,0,c.torso);mk(2.08,.22,1.06,'#fff0f6',0,1.9,0,c.torso);}});
      const bigMom=avatar({id:'gm',s:118,skin:'#eab890',shirt:'#9775fa',sleeve:'#9775fa',pants:'#495057',shoes:'#343a40',lash:1,brow:'#3b2416',
        extra:(c,mk)=>{const H='#3b2416';mk(1.3,.36,1.3,H,0,1.34,0,c.head);mk(1.3,1.0,.26,H,0,.8,-.56,c.head);mk(.7,.7,.7,H,0,1.4,-.7,c.head);mk(.24,.7,1.24,H,-.6,.9,0,c.head);mk(.24,.7,1.24,H,.6,.9,0,c.head);
          const p=new T.Group();c.torso.add(p);c.acc.paper=p;mk(2.6,1.7,.12,'#ff8fc7',0,.9,.95,p);mk(.22,1.72,.14,'#ffd43b',0,.9,1.0,p);mk(2.62,.22,.14,'#ffd43b',0,.9,1.0,p);mk(.6,.4,.2,'#ffd43b',0,1.8,1.0,p);}});
      const grandpa=avatar({id:'gp',s:.38,skin:'#e0ac69',shirt:'#8d6e63',sleeve:'#8d6e63',pants:'#5d4037',shoes:'#212529',glasses:1,brow:'#dee2e6',stache:'#e9ecef',
        extra:(c,mk)=>{const H='#e9ecef';mk(1.28,.2,1.28,H,0,1.28,0,c.head);mk(.26,.6,1.2,H,-.6,.9,0,c.head);mk(.26,.6,1.2,H,.6,.9,0,c.head);mk(1.28,.6,.22,H,0,.9,-.56,c.head);}});
      const teacher=avatar({id:'tc',s:.37,skin:'#ffdbac',shirt:'#e03131',sleeve:'#e03131',pants:'#343a40',shoes:'#212529',glasses:1,lash:1,brow:'#2b1d14',
        extra:(c,mk)=>{const H='#2b1d14';mk(1.3,.36,1.3,H,0,1.34,0,c.head);mk(1.3,.8,.26,H,0,.95,-.56,c.head);mk(.6,.6,.6,H,0,1.5,-.6,c.head);mk(.24,.6,1.24,H,-.6,.95,0,c.head);mk(.24,.6,1.24,H,.6,.95,0,c.head);}});
      const leo=teen;
      const gArms=new T.Group();scene.add(gArms);box(250,72,90,'#ff8fc7',0,TABY+36,-290+40,gArms);box(60,50,70,'#f6d1b0',-150,TABY+30,-290+60,gArms);box(60,50,70,'#f6d1b0',150,TABY+30,-290+60,gArms);
