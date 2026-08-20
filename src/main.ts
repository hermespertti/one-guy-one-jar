// 1 GUY, 1 JAR — a floor-POV sit simulator.
// You stand over a glass jar. Your hips sway left and right (faster and faster).
// Press SPACE to sit. Land centered on the jar: it shatters, glass + blood everywhere.
import * as THREE from 'three';
import { ensureAudio, soundOn, toggleSound, sfx } from './audio';

// ---------------------------------------------------------------- three setup

const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x20242c);
scene.fog = new THREE.Fog(0x20242c, 3.2, 6.5);

// Low, floor-level POV. Slightly looking down at the jar — the meme's angle:
// shins at the frame edges, jar in the gap, desk/CRT behind.
const CAM_HOME = new THREE.Vector3(0, 0.26, -0.2);
const LOOK_HOME = new THREE.Vector3(0, 0.1, 0.95);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.05, 20);
camera.position.copy(CAM_HOME);
camera.lookAt(LOOK_HOME);

// warm indoor lighting
scene.add(new THREE.AmbientLight(0xbfc4d4, 0.55));
const key = new THREE.DirectionalLight(0xfff1de, 1.15);
key.position.set(1.4, 3.2, 1.6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -2.5; key.shadow.camera.right = 2.5;
key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -2.5;
key.shadow.camera.near = 0.5; key.shadow.camera.far = 8;
key.shadow.bias = -0.0004;
scene.add(key);
const fill = new THREE.PointLight(0xffd9a8, 0.6, 6);
fill.position.set(-1.2, 1.4, 0.8);
scene.add(fill);

// ---------------------------------------------------------------- floor (patterned tile)

function tileTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const tile = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 208 + Math.floor(Math.random() * 18);
    g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
    g.fillRect(x * tile, y * tile, tile, tile);
    // faint mottling
    for (let i = 0; i < 22; i++) {
      g.fillStyle = `rgba(150,150,165,${Math.random() * 0.05})`;
      g.beginPath();
      g.arc(x * tile + Math.random() * tile, y * tile + Math.random() * tile, Math.random() * 10 + 2, 0, 7);
      g.fill();
    }
  }
  // grout
  g.strokeStyle = 'rgba(120,120,132,0.9)';
  g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * tile, 0); g.lineTo(i * tile, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * tile); g.lineTo(512, i * tile); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 9),
  new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.62, metalness: 0.04 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ---------------------------------------------------------------- background (desk, CRT, chair, bags, wall)

const skin = new THREE.MeshStandardMaterial({ color: 0xd9a274, roughness: 0.68 });
const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 });
const woodDark = new THREE.MeshStandardMaterial({ color: 0x6e4526, roughness: 0.72 });

const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshStandardMaterial({ color: 0x9aa0ad, roughness: 0.95 }));
wall.position.set(0, 2, 3.4);
scene.add(wall);
const wallSide = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshStandardMaterial({ color: 0x8b909c, roughness: 0.95 }));
wallSide.position.set(-3.4, 2, 1.4);
wallSide.rotation.y = Math.PI / 2;
scene.add(wallSide);

// desk
const desk = new THREE.Group();
const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.75), wood);
deskTop.position.y = 0.72;
deskTop.castShadow = deskTop.receiveShadow = true;
desk.add(deskTop);
for (const [dx, dz] of [[-0.78, -0.32], [0.78, -0.32], [-0.78, 0.32], [0.78, 0.32]] as const) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), woodDark);
  leg.position.set(dx, 0.36, dz);
  leg.castShadow = true;
  desk.add(leg);
}
desk.position.set(-0.35, 0, 2.75);
scene.add(desk);

// CRT monitor on desk
const crt = new THREE.Group();
const crtBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.4), new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.8 }));
crtBody.castShadow = true;
crt.add(crtBody);
const screen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.4, 0.32),
  new THREE.MeshStandardMaterial({ color: 0x0b1a12, emissive: 0x1f6f43, emissiveIntensity: 0.85, roughness: 0.4 }),
);
screen.position.set(0, 0.02, 0.201);
crt.add(screen);
const crtBase = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.24), new THREE.MeshStandardMaterial({ color: 0xb5aea0, roughness: 0.8 }));
crtBase.position.set(0, -0.25, 0);
crt.add(crtBase);
crt.position.set(-0.5, 1.0, 2.72);
crt.rotation.y = 0.25;
scene.add(crt);

// chair
const chair = new THREE.Group();
const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), wood);
seat.position.y = 0.46; seat.castShadow = true;
chair.add(seat);
const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.05), wood);
back.position.set(0, 0.75, -0.2); back.castShadow = true;
chair.add(back);
for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) {
  const cl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), woodDark);
  cl.position.set(dx, 0.23, dz);
  cl.castShadow = true;
  chair.add(cl);
}
chair.position.set(0.5, 0, 2.55);
chair.rotation.y = -0.5;
scene.add(chair);

// bags against the wall
function bag(x: number, color: number, w: number, h: number, z: number, label: string) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  body.position.y = h / 2; body.castShadow = true;
  grp.add(body);
  // handle
  const hnd = new THREE.Mesh(new THREE.TorusGeometry(w * 0.28, 0.015, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x333 }));
  hnd.position.y = h;
  grp.add(hnd);
  // green text-ish stripe on the white bag
  if (label) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, h * 0.16), new THREE.MeshStandardMaterial({ color: 0x2f8f3e, roughness: 0.8 }));
    stripe.position.set(0, h * 0.55, 0.082);
    grp.add(stripe);
  }
  grp.position.set(x, 0, z);
  scene.add(grp);
}
bag(1.7, 0xe8e6df, 0.5, 0.72, 3.18, 'ah'); // white bag, partial green text
bag(2.25, 0x1b1b1f, 0.44, 0.6, 3.2, '');   // black bag

// ---------------------------------------------------------------- the gray mat + glass jar

const mat = new THREE.Mesh(
  new THREE.CylinderGeometry(0.30, 0.30, 0.02, 36),
  new THREE.MeshStandardMaterial({ color: 0x8d8f95, roughness: 0.96 }),
);
mat.position.set(0, 0.011, 1.0);
mat.receiveShadow = true;
scene.add(mat);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xdfeeff,
  transmission: 0.92,
  roughness: 0.06,
  metalness: 0.0,
  ior: 1.5,
  thickness: 0.06,
  transparent: true,
  opacity: 0.55,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
});
const JAR_R = 0.075;
const JAR_H = 0.16;
const JAR_Z = 1.0;
const jar = new THREE.Group();
const jarBody = new THREE.Mesh(new THREE.CylinderGeometry(JAR_R, JAR_R * 0.86, JAR_H, 28, 1, true), glassMat);
jarBody.castShadow = true;
jar.add(jarBody);
const jarBottom = new THREE.Mesh(new THREE.CircleGeometry(JAR_R * 0.86, 28), glassMat);
jarBottom.rotation.x = -Math.PI / 2;
jarBottom.position.y = -JAR_H / 2;
jar.add(jarBottom);
const jarRim = new THREE.Mesh(new THREE.TorusGeometry(JAR_R, 0.008, 10, 28), glassMat);
jarRim.rotation.x = Math.PI / 2;
jarRim.position.y = JAR_H / 2;
jar.add(jarRim);
jar.position.set(0, JAR_H / 2 + 0.02, JAR_Z);
scene.add(jar);

// ---------------------------------------------------------------- the legs (first-person, bare)

const player = new THREE.Group(); // sways in X
scene.add(player);

function leg(x: number) {
  const grp = new THREE.Group();
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.66, 6, 14), skin);
  shin.position.set(0, 0.46, 0);
  shin.rotation.z = x > 0 ? -0.07 : 0.07; // outward lean at the knee
  shin.castShadow = true;
  grp.add(shin);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), skin);
  foot.scale.set(0.85, 0.45, 1.5);
  foot.position.set(0, 0.045, 0.15);
  foot.castShadow = true;
  grp.add(foot);
  grp.position.set(x, 0, 0.3);
  return grp;
}
player.add(leg(-0.24), leg(0.24));

// ---------------------------------------------------------------- particle pools

const shardMat = new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, transmission: 0.9, roughness: 0.05, transparent: true, opacity: 0.85, ior: 1.5 });
const SHARD_N = 26;
interface Shard { m: THREE.Mesh; v: THREE.Vector3; alive: boolean; spin: THREE.Vector3 }
const shards: Shard[] = [];
for (let i = 0; i < SHARD_N; i++) {
  const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.014 + Math.random() * 0.014), shardMat);
  m.visible = false;
  m.castShadow = true;
  scene.add(m);
  shards.push({ m, v: new THREE.Vector3(), alive: false, spin: new THREE.Vector3() });
}

const BLOOD_N = 90;
interface Drop { m: THREE.Mesh; v: THREE.Vector3; alive: boolean; rest: boolean }
const drops: Drop[] = [];
const bloodMat = new THREE.MeshStandardMaterial({ color: 0xb3121e, roughness: 0.25, metalness: 0.1, emissive: 0x5a060c, emissiveIntensity: 0.25 });
for (let i = 0; i < BLOOD_N; i++) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.006 + Math.random() * 0.006, 6, 5), bloodMat);
  m.visible = false;
  scene.add(m);
  drops.push({ m, v: new THREE.Vector3(), alive: false, rest: false });
}

// persistent floor splats
const splats: THREE.Mesh[] = [];
const splatGeo = new THREE.CircleGeometry(0.05, 12);
const splatMat = new THREE.MeshStandardMaterial({ color: 0x8f0d16, roughness: 0.3, transparent: true, opacity: 0.92 });
function addSplat(x: number, z: number, r: number) {
  if (splats.length > 60) { const s = splats.shift()!; scene.remove(s); }
  const s = new THREE.Mesh(splatGeo, splatMat.clone());
  s.rotation.x = -Math.PI / 2;
  s.scale.set(r / 0.05, r / 0.05, 1);
  s.position.set(x, 0.006 + Math.random() * 0.003, z);
  scene.add(s);
  splats.push(s);
}

// ---------------------------------------------------------------- game state

type Phase = 'title' | 'play' | 'sit' | 'result' | 'over';
const G = {
  phase: 'title' as Phase,
  t: 0,
  timeLeft: 60,
  score: 0,
  blood: 0,
  playerX: 0,
  swayAmp: 0.30,
  swayPeriod: 1.5,
  sitY: 0, // 0..1 progress
  sitOffset: 0,
  standUp: false,
  result: '',
  stats: { perfect: 0, good: 0, rim: 0, miss: 0, maxShatter: 0 },
  camShake: 0,
  wince: 0,
  jarAlive: true,
  best: Number(localStorage.getItem('jar_best') || 0),
};

const PERFECT = 0.035, GOOD = 0.08, RIM = 0.14;
const SIT_DEPTH = 0.26;
const SIT_TIME = 0.42;

// place the sit-zone bands on the meter using the real hit windows
function positionMeterZones() {
  const half = G.swayAmp;
  const toPct = (x: number) => ((x + half) / (2 * half)) * 100;
  const set = (id: string, a: number, b: number) => { const e = $(id); e.style.left = Math.min(a, b) + '%'; e.style.width = Math.abs(b - a) + '%'; };
  set('zRimL', toPct(-RIM), toPct(-GOOD));
  set('zGoodL', toPct(-GOOD), toPct(-PERFECT));
  set('zPerfL', toPct(-PERFECT), toPct(0));
  set('zPerfR', toPct(0), toPct(PERFECT));
  set('zGoodR', toPct(PERFECT), toPct(GOOD));
  set('zRimR', toPct(GOOD), toPct(RIM));
}

// ---------------------------------------------------------------- DOM helpers

function el(tag: string, cls: string, html = ''): HTMLElement {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  d.innerHTML = html;
  return d;
}
const $ = (id: string) => document.getElementById(id)!;

function flash(text: string, cls: string) {
  const f = el('div', 'resultFlash ' + cls, text);
  $('flash').appendChild(f);
  setTimeout(() => f.remove(), 950);
}

// ---------------------------------------------------------------- game flow

function resetRun() {
  G.timeLeft = 60;
  G.score = 0;
  G.blood = 0;
  G.swayPeriod = 1.5;
  G.playerX = 0;
  G.stats = { perfect: 0, good: 0, rim: 0, miss: 0, maxShatter: 0 };
  G.jarAlive = true;
  jar.visible = true;
  jar.scale.setScalar(1);
  jar.rotation.set(0, 0, 0);
  for (const s of splats) scene.remove(s);
  splats.length = 0;
  for (const s of shards) { s.m.visible = false; s.alive = false; }
  for (const d of drops) { d.m.visible = false; d.alive = false; }
}

function startRun() {
  resetRun();
  G.phase = 'play';
  $('overlay').style.display = 'none';
  $('hud').style.display = 'block';
  renderHud();
}

function endRun() {
  G.phase = 'over';
  if (G.score > G.best) { G.best = G.score; localStorage.setItem('jar_best', String(G.best)); }
  $('hud').style.display = 'none';
  const grade =
    G.score >= 900 ? ['S', 'THE JAR IS NO MORE. NEITHER IS YOUR DIGNITY.'] :
    G.score >= 650 ? ['A', 'A clean shatter. The neighbors heard it.'] :
    G.score >= 400 ? ['B', 'You made a mess of a glass jar. Respect.'] :
    G.score >= 180 ? ['C', 'The jar survived mostly. You bled a little.'] :
    G.score >= 60 ? ['D', 'You mostly sat on the MAT. The jar is fine. You are not.'] :
    ['F', '1 guy, 1 jar, 0 damage. The jar is now your enemy.'];
  $('overlay').innerHTML = `
    <div class="ovInner">
      <div class="ovKicker">SESSION COMPLETE</div>
      <div class="grade">${grade[0]}</div>
      <div class="ovTitle">${grade[1]}</div>
      <div class="ovStats">
        <div class="ovStat"><b>${G.score}</b><span>CHAOS</span></div>
        <div class="ovStat"><b>${G.blood}</b><span>BLOOD (mL)</span></div>
        <div class="ovStat"><b>${G.stats.perfect + G.stats.good}</b><span>SHATTERS</span></div>
        <div class="ovStat"><b>${G.stats.miss}</b><span>MAT SITS</span></div>
      </div>
      <div class="bestLbl">personal best: ${G.best}</div>
      <button class="bigBtn" id="againBtn">SIT AGAIN (R)</button>
    </div>`;
  $('overlay').style.display = 'flex';
  document.getElementById('againBtn')!.onclick = () => startRun();
}

function title() {
  G.phase = 'title';
  $('hud').style.display = 'none';
  $('overlay').innerHTML = `
    <div class="reddit">
      <div class="reKicker">a very short sit game</div>
      <div class="reTitle">1 GUY, 1 JAR</div>
      <div class="reBody">You are standing over a glass jar on a gray mat. Your hips sway — and they get faster.<br/><br/>
      Press <b>SPACE</b> to sit. Land centered on the jar and it <i>shatters</i>: glass in your future, blood on the tile.<br/><br/>
      Miss and you sit on the mat. The jar lives. Your pride does not.<br/><br/>
      60 seconds. How much can you break?</div>
      <div class="reFoot">SPACE / click = sit · M = sound ${soundOn() ? '🔊' : '🔇'} · best: <b>${G.best}</b></div>
      <button class="bigBtn" id="playBtn">STEP OVER THE JAR (ENTER)</button>
      <div class="reHint">ENTER to start</div>
    </div>`;
  $('overlay').style.display = 'flex';
  document.getElementById('playBtn')!.onclick = () => startRun();
}

function doSit() {
  if (G.phase !== 'play') return;
  G.phase = 'sit';
  G.sitY = 0;
  G.sitOffset = G.playerX; // freeze the sway — your timing is locked
  sfx.sitStart();
}

function impact() {
  const off = Math.abs(G.sitOffset);
  let res: 'perfect' | 'good' | 'rim' | 'miss';
  if (off < PERFECT) res = 'perfect';
  else if (off < GOOD) res = 'good';
  else if (off < RIM) res = 'rim';
  else res = 'miss';
  G.result = res;

  if (res === 'miss') {
    // sat on the mat — jar survives
    G.score += 5;
    G.stats.miss++;
    jar.visible = true;
    G.jarAlive = true;
    jar.rotation.z = (G.sitOffset > 0 ? -1 : 1) * 0.12;
    G.camShake = 0.03;
    flash('SIT ON THE MAT', 'miss');
    log('The jar is still alive. You are sitting on the MAT.');
    sfx.plop();
  } else {
    // shatter
    const perfect = res === 'perfect';
    G.jarAlive = false;
    jar.visible = false;
    const nShard = perfect ? 26 : res === 'good' ? 18 : 11;
    const nBlood = perfect ? 70 : res === 'good' ? 45 : 24;
    const bloodMl = perfect ? 140 : res === 'good' ? 80 : 35;
    G.blood += bloodMl;
    G.score += perfect ? 100 : res === 'good' ? 60 : 30;
    if (res === 'perfect') G.stats.perfect++;
    else if (res === 'good') G.stats.good++;
    else G.stats.rim++;
    G.stats.maxShatter = Math.max(G.stats.maxShatter, nBlood);
    spawnShatter(nShard, perfect);
    spawnBlood(nBlood, perfect);
    G.camShake = perfect ? 0.16 : 0.09;
    G.wince = 1;
    const label = perfect ? 'PERFECT SIT' : res === 'good' ? 'SHATTERED' : 'HIT THE RIM';
    flash(label, res);
    log(perfect ? 'OH GOD. The jar is GONE. Glass and blood everywhere.' :
        res === 'good' ? 'The jar shatters. Your future is a little glassier.' :
        'You clip the rim. The jar cracks. It felt bad.');
    if (perfect) sfx.shatter(), sfx.perfect();
    else sfx.shatter();
    setTimeout(() => sfx.groan(), 90);
    // reposition jar for next sit (visible again after stand-up)
  }
  G.phase = 'result';
  renderHud();
  // stand back up after a beat, then next jar
  setTimeout(() => {
    if (G.phase !== 'result') return;
    G.phase = 'sit';
    G.sitY = 1; // start from seated and animate up
    G.standUp = true;
  }, 900);
}

(G as any).standUp = false;

function spawnShatter(n: number, big: boolean) {
  const origin = new THREE.Vector3(0, JAR_H / 2 + 0.02, JAR_Z);
  for (let i = 0; i < n; i++) {
    const s = shards.find((x) => !x.alive);
    if (!s) break;
    s.alive = true;
    s.m.visible = true;
    s.m.position.copy(origin);
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const sp = (0.5 + Math.random() * (big ? 1.7 : 1.1));
    s.v.set(Math.cos(a) * sp * 0.6, 0.8 + Math.random() * (big ? 1.8 : 1.1), Math.sin(a) * sp * 0.4 + 0.4);
    s.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
    const sc = 0.6 + Math.random() * (big ? 1.6 : 1.0);
    s.m.scale.setScalar(sc);
  }
}

function spawnBlood(n: number, big: boolean) {
  const origin = new THREE.Vector3(0, 0.1, JAR_Z);
  for (let i = 0; i < n; i++) {
    const d = drops.find((x) => !x.alive);
    if (!d) break;
    d.alive = true; d.rest = false;
    d.m.visible = true;
    d.m.position.copy(origin);
    const a = Math.random() * Math.PI * 2;
    const sp = 0.4 + Math.random() * (big ? 1.5 : 0.9);
    d.v.set(Math.cos(a) * sp * 0.7, 0.9 + Math.random() * (big ? 1.6 : 1.0), Math.sin(a) * sp * 0.5 + 0.3);
  }
}

function log(msg: string) {
  const box = $('logLine');
  box.textContent = msg;
}

// ---------------------------------------------------------------- HUD

function renderHud() {
  $('score').textContent = String(G.score);
  $('time').textContent = String(Math.max(0, Math.ceil(G.timeLeft)));
  $('bloodHud').textContent = G.blood + ' mL';
}

function updateMeter() {
  const half = G.swayAmp;
  const pos = ((G.playerX + half) / (2 * half)) * 100; // 0..100
  $('meterMarker').style.left = Math.max(0, Math.min(100, pos)) + '%';
}

// ---------------------------------------------------------------- input

addEventListener('keydown', (ev) => {
  ensureAudio();
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleSound(); if (G.phase === 'title') title(); else renderHud(); return; }
  if (k === ' ' || k === 'enter') {
    ev.preventDefault();
    if (G.phase === 'title') startRun();
    else if (G.phase === 'over') startRun();
    else if (k === ' ') doSit();
  }
  if (k === 'r' && (G.phase === 'over' || G.phase === 'play')) startRun();
});
addEventListener('pointerdown', (ev) => {
  ensureAudio();
  if (G.phase === 'play') doSit();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- loop

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  G.t += dt;

  // timer
  if (G.phase === 'play' || G.phase === 'sit') {
    G.timeLeft -= dt;
    if (G.timeLeft <= 0) { G.timeLeft = 0; renderHud(); endRun(); }
  }

  // sway (only during play; frozen while sitting)
  if (G.phase === 'play') {
    G.swayPeriod = Math.max(0.62, G.swayPeriod - dt * 0.02); // speeds up
    const w = (Math.PI * 2) / G.swayPeriod;
    G.playerX = G.swayAmp * Math.sin(G.t * w);
  }

  // sit / stand-up animation
  if (G.phase === 'sit') {
    const up = (G as any).standUp;
    const target = up ? 0 : 1;
    G.sitY += (target - G.sitY) * Math.min(1, dt * 9);
    if (up && G.sitY < 0.02) {
      // fully stood — next jar
      (G as any).standUp = false;
      G.phase = 'play';
      jar.visible = true;
      jar.scale.setScalar(1);
      jar.rotation.set(0, 0, 0);
    }
    if (!up && G.sitY > 0.985 && G.phase === 'sit') {
      G.sitY = 1;
      impact();
    }
    if (Math.random() < 0.3) sfx.sitCreak();
  }

  // apply player X + sit Y
  const yOff = G.sitY * SIT_DEPTH;
  player.position.x = G.playerX;
  player.position.y = -yOff;
  // wince twitch
  if (G.wince > 0.01) {
    G.wince *= 1 - dt * 3;
    player.position.x += Math.sin(G.t * 40) * G.wince * 0.01;
  }

  // camera follows player X, drops on sit, idle breathe + shake
  const cx = G.playerX * 0.9;
  const cy = CAM_HOME.y - yOff + Math.sin(G.t * 1.3) * 0.004;
  const cxj = (Math.random() - 0.5) * G.camShake;
  const cyj = (Math.random() - 0.5) * G.camShake;
  camera.position.set(CAM_HOME.x + cx + cxj, cy + cyj, CAM_HOME.z);
  camera.lookAt(LOOK_HOME.x + cx * 0.8, LOOK_HOME.y - yOff * 0.7 + cyj, LOOK_HOME.z);
  G.camShake *= 1 - dt * 4;

  // shards physics
  for (const s of shards) {
    if (!s.alive) continue;
    s.v.y -= 9.8 * dt * 0.55;
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.spin.x * dt;
    s.m.rotation.y += s.spin.y * dt;
    s.m.rotation.z += s.spin.z * dt;
    if (s.m.position.y < 0.02) {
      s.m.position.y = 0.02;
      s.v.y *= -0.35;
      s.v.x *= 0.7; s.v.z *= 0.7;
      s.spin.multiplyScalar(0.7);
      if (Math.abs(s.v.y) < 0.15) {
        // rest on the floor a while, then fade
        s.v.set(0, 0, 0);
        s.m.scale.multiplyScalar(1 - dt * 0.5);
        if (s.m.scale.x < 0.05) { s.alive = false; s.m.visible = false; s.m.scale.setScalar(1); }
      }
    }
  }

  // blood physics
  for (const d of drops) {
    if (!d.alive) continue;
    if (d.rest) {
      d.m.scale.multiplyScalar(1 - dt * 0.8);
      if (d.m.scale.x < 0.1) { d.alive = false; d.m.visible = false; d.m.scale.setScalar(1); }
      continue;
    }
    d.v.y -= 9.8 * dt * 0.55;
    d.m.position.addScaledVector(d.v, dt);
    if (d.m.position.y < 0.012) {
      d.m.position.y = 0.012;
      // leave a splat
      if (Math.random() < 0.5) addSplat(d.m.position.x, d.m.position.z, 0.02 + Math.random() * 0.05);
      d.v.y *= -0.3;
      d.v.x *= 0.6; d.v.z *= 0.6;
      if (Math.abs(d.v.y) < 0.12) d.rest = true;
    }
  }

  // jar gentle idle wobble if alive
  if (G.jarAlive && jar.visible) {
    jar.rotation.z += (0 - jar.rotation.z) * dt * 4;
  }

  if (G.phase === 'play') updateMeter();
  renderHud();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- debug + boot

(window as any).__game = {
  get phase() { return G.phase; },
  get playerX() { return G.playerX; },
  get score() { return G.score; },
  get time() { return G.timeLeft; },
  get blood() { return G.blood; },
  get stats() { return G.stats; },
  get result() { return G.result; },
  get jarAlive() { return G.jarAlive; },
  sit: () => doSit(),
  start: () => startRun(),
  setX: (x: number) => { G.playerX = x; },
  jump: (s: number) => { G.score += s; },
  forceCenter: () => { G.playerX = 0; G.swayAmp = 0.02; },
  end: () => { if (G.phase !== 'over' && G.phase !== 'title') G.timeLeft = Math.min(G.timeLeft, 0.01); },
};

title();
positionMeterZones();
frame();
