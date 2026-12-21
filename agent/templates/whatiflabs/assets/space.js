/* Shared space helpers (deterministic). Exposes window.SP. */
(function () {
const T = window.THREE, SP = {};
function vnoise(seed) {
  const P = new Uint8Array(512), r = W3D.rng(seed);
  for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const G = new Float32Array(256); for (let i = 0; i < 256; i++) G[i] = r();
  const f = t => t * t * (3 - 2 * t);
  function n3(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const a = X & 255, b = Y & 255, c = Z & 255, u = f(x), v = f(y), w = f(z);
    const h = (i, j, k) => G[P[P[P[a + i] + b + j] + c + k]];
    const l = (p, q, t) => p + (q - p) * t;
    return l(l(l(h(0,0,0), h(1,0,0), u), l(h(0,1,0), h(1,1,0), u), v), l(l(h(0,0,1), h(1,0,1), u), l(h(0,1,1), h(1,1,1), u), v), w);
  }
  return function fbm(x, y, z, oct) { let s = 0, a = .5, fr = 1; for (let i = 0; i < oct; i++) { s += a * n3(x * fr, y * fr, z * fr); fr *= 2; a *= .5; } return s; };
}
function tex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const im = g.createImageData(w, h); fn(im.data, w, h); g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function sph(u, v) { const lo = u * Math.PI * 2, la = (v - .5) * Math.PI; return [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)]; }
const mix = (a, b, t) => a + (b - a) * t;
function col(d, i, r, g, b, a) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a === undefined ? 255 : a; }

SP.earth = function (scene, opt) {
  opt = opt || {};
  const fb = vnoise(7), fc = vnoise(11), W = 1024, H = 512;
  const map = tex(W, H, (d) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [px, py, pz] = sph(x / W, 1 - y / H), lat = Math.abs(py);
      let e = fb(px * 1.6 + 3, py * 1.6, pz * 1.6, 6) - .52 + .04 * Math.sin(px * 3);
      const i = (y * W + x) * 4;
      if (lat > .93 || (lat > .86 && e > -.08)) { const k = fb(px * 8, py * 8, pz * 8, 3); col(d, i, 232 + k * 20, 240 + k * 12, 248); continue; }
      if (e < 0) { const dp = Math.min(1, -e * 5); col(d, i, mix(30, 8, dp), mix(92, 34, dp), mix(140, 82, dp)); continue; }
      const dry = Math.max(0, 1 - Math.abs(lat - .4) * 5) * (fb(px * 4, py * 4, pz * 4, 3) > .45 ? 1 : .35);
      const k = fb(px * 9, py * 9, pz * 9, 4), hi = Math.min(1, e * 3);
      let r = mix(52, 96, k), g = mix(92, 118, k), b = mix(40, 58, k);
      r = mix(r, 196, dry); g = mix(g, 160, dry); b = mix(b, 104, dry);
      r = mix(r, 120, hi * .4); g = mix(g, 104, hi * .4); b = mix(b, 86, hi * .4);
      col(d, i, r, g, b);
    }
  });
  const clouds = tex(W, H, (d) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [px, py, pz] = sph(x / W, 1 - y / H);
      const c = fc(px * 2.4 + 9, py * 4.5, pz * 2.4, 6), a = Math.max(0, Math.min(1, (c - .5) * 4));
      col(d, (y * W + x) * 4, 255, 255, 255, a * 235);
    }
  });
  const g = new T.Group(); scene.add(g);
  const geo = new T.SphereGeometry(1, 128, 96);
  const body = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: .82, metalness: 0 })); g.add(body);
  const cl = new T.Mesh(new T.SphereGeometry(1.012, 128, 96), new T.MeshStandardMaterial({ map: clouds, transparent: true, depthWrite: false, roughness: 1 })); g.add(cl);
  const iceMat = new T.MeshStandardMaterial({ color: '#eef6ff', transparent: true, opacity: 0, roughness: .6, depthWrite: false });
  const ice = new T.Mesh(new T.SphereGeometry(1.006, 96, 64), iceMat); g.add(ice);
  const heatMat = new T.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  const heat = new T.Mesh(new T.SphereGeometry(1.008, 96, 64), heatMat); g.add(heat);
  const atm = W3D.atmo(1.075, opt.atmo || '#5aa8ff'); g.add(atm);
  return { g, body, clouds: cl, iceMat, heatMat, atm };
};

SP.moon = function (scene, r) {
  const fb = vnoise(21), W = 512, H = 256, rr = W3D.rng(5);
  const cr = []; for (let i = 0; i < 70; i++) cr.push([rr(), rr() * .8 + .1, .01 + Math.pow(rr(), 3) * .06]);
  const map = tex(W, H, (d) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = 1 - y / H, [px, py, pz] = sph(u, v);
      let k = fb(px * 3, py * 3, pz * 3, 5), m = fb(px * 1.3 + 5, py * 1.3, pz * 1.3, 3) > .55 ? -.22 : 0;
      for (const c of cr) { const du = Math.min(Math.abs(u - c[0]), 1 - Math.abs(u - c[0])) * 2, dv = v - c[1], dd = Math.sqrt(du * du + dv * dv) / c[2]; if (dd < 1.15) m += dd < .85 ? -.1 : .16; }
      const L = Math.max(30, Math.min(235, 150 + (k - .5) * 90 + m * 160));
      col(d, (y * W + x) * 4, L, L * .98, L * .95);
    }
  });
  const m = new T.Mesh(new T.SphereGeometry(r || .27, 96, 64), new T.MeshStandardMaterial({ map, roughness: 1 }));
  scene.add(m); return m;
};

SP.stars = function (scene, n, R, seed) {
  const r = W3D.rng(seed || 3), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    p[i * 3] = R * s * Math.cos(a); p[i * 3 + 1] = R * u; p[i * 3 + 2] = R * s * Math.sin(a);
    const w = r(), b = .45 + r() * .55; c[i * 3] = b * (w < .15 ? 1 : .85); c[i * 3 + 1] = b * .9; c[i * 3 + 2] = b * (w > .8 ? 1 : .95);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
  const grp = new T.Group();
  [[2.2, 1], [3.6, .55]].forEach(([s, o], k) => {
    const pts = new T.Points(g, new T.PointsMaterial({ size: s, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: o, depthWrite: false }));
    if (k) pts.rotation.y = 1.3; grp.add(pts);
  });
  scene.add(grp); return grp;
};

SP.glow = function (scene, color, size) {
  const t = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const tx = new T.CanvasTexture(c); return tx; })();
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  s.scale.setScalar(size || 1); scene.add(s); return s;
};

SP.astronaut = function (scene) {
  const g = new T.Group(), suit = new T.MeshStandardMaterial({ color: '#f2f2ee', roughness: .55 }), dark = new T.MeshStandardMaterial({ color: '#3a3f48', roughness: .6 });
  const visor = new T.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: .12 });
  const add = (geo, m, x, y, z, p) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (p || g).add(o); return o; };
  const torso = add(new T.CapsuleGeometry(.32, .45, 8, 24), suit, 0, 0, 0);
  add(new T.BoxGeometry(.5, .62, .28), dark, 0, .05, -.3);
  add(new T.BoxGeometry(.3, .18, .06), dark, 0, .12, .3);
  const head = new T.Group(); head.position.set(0, .66, 0); g.add(head);
  add(new T.SphereGeometry(.3, 32, 24), suit, 0, 0, 0, head);
  const v = add(new T.SphereGeometry(.24, 32, 24), visor, 0, -.01, .1, head); v.scale.set(1, .8, .75);
  const limb = (x, y, z, len, rz) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.z = rz; g.add(p); add(new T.CapsuleGeometry(.11, len, 6, 16), suit, 0, -len / 2, 0, p); add(new T.SphereGeometry(.12, 16, 12), dark, 0, -len - .08, 0, p); return p; };
  const armL = limb(-.42, .3, 0, .48, -.5), armR = limb(.42, .3, 0, .48, .5), legL = limb(-.17, -.45, 0, .55, -.12), legR = limb(.17, -.45, 0, .55, .12);
  scene.add(g); return { g, head, armL, armR, legL, legR };
};

SP.blackHole = function (scene) {
  const g = new T.Group(); scene.add(g);
  const hole = new T.Mesh(new T.SphereGeometry(1, 64, 48), new T.MeshBasicMaterial({ color: '#000' })); g.add(hole);
  const U = { t: { value: 0 }, bright: { value: 1 } };
  const frag = 'uniform float t,bright;varying vec2 vU;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}' +
    'void main(){vec2 c=vU-.5;float r=length(c)*2.;float a=atan(c.y,c.x);float rr=(r-.36)/.64;if(rr<0.||rr>1.)discard;float sw=a*3.+t*(1.6/(rr+.25));float b=n(vec2(sw,rr*14.))*.6+n(vec2(sw*2.,rr*30.))*.4;float fall=pow(1.-rr,1.6)*smoothstep(0.,.06,rr);vec3 col=mix(vec3(1.,.42,.1),vec3(1.,.93,.75),pow(1.-rr,3.));float side=.65+.55*cos(a);gl_FragColor=vec4(col*(.35+b*.9)*fall*bright*side*1.6,1.);}';
  const vert = 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const mk = () => new T.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const disk = new T.Mesh(new T.PlaneGeometry(9, 9), mk()); disk.rotation.x = -Math.PI / 2; g.add(disk);
  const halo = new T.Mesh(new T.PlaneGeometry(4.6, 4.6), mk()); g.add(halo);
  const ringMat = new T.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const ring = new T.Mesh(new T.RingGeometry(1.02, 1.09, 128), ringMat); g.add(ring);
  const glow = SP.glow(g, '#ff9a4a', 9); glow.material.opacity = .35;
  return { g, hole, disk, halo, ring, glow, U, face(cam) { halo.lookAt(cam.position); ring.lookAt(cam.position); } };
};

/* HTML pop text helper */
SP.pop = function (el, t, t0, t1, opt) {
  opt = opt || {}; const S = W3D.sstep;
  if (t < t0 - .01 || t > t1 + .01) { el.style.opacity = 0; return; }
  const k = (t - t0) / .28, kk = W3D.eout(k), out = S(t1 - .18, t1, t);
  el.style.opacity = Math.min(1, k * 3) * (1 - out);
  const sc = (opt.from || .55) + (1 - (opt.from || .55)) * kk + .12 * Math.sin(Math.min(1, k) * Math.PI);
  el.style.transform = `translateY(${(1 - kk) * (opt.dy || 30)}px) scale(${sc}) rotate(${opt.rot || 0}deg)`;
};
window.SP = SP;
})();
