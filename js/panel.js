// Interactive 3D control panel: PLC rack, power, network, HMI and field devices,
// running a real start/stop seal-in program you can operate.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const ACCENT = 0x3d91ff;
const M = {
  enclosure: () => new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.55, metalness: 0.25 }),
  backplate: () => new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.7, metalness: 0.05 }),
  module: () => new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.55, metalness: 0.2 }),
  moduleLight: () => new THREE.MeshStandardMaterial({ color: 0x8c949c, roughness: 0.5, metalness: 0.2 }),
  rail: () => new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.3, metalness: 0.8 }),
  duct: () => new THREE.MeshStandardMaterial({ color: 0x80878e, roughness: 0.85 }),
  term: () => new THREE.MeshStandardMaterial({ color: 0x7d858d, roughness: 0.6 }),
  termBlue: () => new THREE.MeshStandardMaterial({ color: 0x3f6fb0, roughness: 0.6 }),
  cable: () => new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.7 }),
  eth: () => new THREE.MeshStandardMaterial({ color: 0x2f7de0, roughness: 0.5 }),
  motor: () => new THREE.MeshStandardMaterial({ color: 0x3d6b9a, roughness: 0.45, metalness: 0.4 }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0xb9bec3, roughness: 0.3, metalness: 0.8 }),
  yellow: () => new THREE.MeshStandardMaterial({ color: 0xe8c33a, roughness: 0.5 }),
  screen: tex => new THREE.MeshBasicMaterial({ map: tex }),
  led: c => new THREE.MeshStandardMaterial({ color: 0x1a1d20, emissive: c, emissiveIntensity: 0, roughness: 0.4 })
};

function makeXray() {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(ACCENT) }, opacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
      vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 color; uniform float opacity; varying vec3 vN; varying vec3 vV;
      void main(){ float f = 1.0-abs(dot(normalize(vN),normalize(vV))); gl_FragColor = vec4(color*(0.8+0.6*f), (0.22+0.7*pow(f,1.5))*opacity); }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide
  });
}

function labelTexture(lines, w = 128, h = 256, bg = "#2e343a") {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = "#e8ecef"; g.font = "bold 22px Segoe UI, Arial"; g.textAlign = "center";
  lines.forEach((t, i) => g.fillText(t, w / 2, 34 + i * 26));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ControlPanel {
  constructor(container, cb = {}) {
    this.container = container;
    this.cb = cb;
    this.parts = {};
    this.meshes = [];
    this.leds = {};
    this.hovered = null;
    this.selected = null;
    this.clock = new THREE.Clock();
    this.state = { start: false, stopPressed: false, prox: false, motor: false, temp: 22, scans: 0 };

    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    this.renderer = r;

    const s = new THREE.Scene();
    s.background = new THREE.Color(0x0f1113);
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene = s;
    s.add(new THREE.HemisphereLight(0xe6eef8, 0x1a1d21, 0.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-150, 300, 260);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -250, right: 250, top: 250, bottom: -100, near: 50, far: 900 });
    s.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const grid = new THREE.GridHelper(900, 45, 0x2a2f35, 0x1d2126);
    grid.material.transparent = true; grid.material.opacity = 0.5; s.add(grid);

    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 3000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 60;
    this.controls.maxDistance = 900;
    this.controls.enableZoom = false;
    this.controls.addEventListener("start", () => { this.camAnim = null; });
    this.xray = makeXray();

    this._build();
    this._bindPointer();
    this.home(true);
    this.resize();
    window.addEventListener("resize", () => this.resize());
    r.setAnimationLoop(() => this._tick());
  }

  // ---------- registry ----------
  _part(id) {
    if (!this.parts[id]) { const g = new THREE.Group(); g.userData.part = id; this.scene.add(g); this.parts[id] = { id, group: g, meshes: [] }; }
    return this.parts[id];
  }
  _m(id, geo, mat, { shadow = true, action = null } = {}) {
    const p = this._part(id);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow; m.receiveShadow = true;
    m.userData.part = id;
    if (action) m.userData.action = action;
    const ov = new THREE.Mesh(geo, this.xray);
    ov.renderOrder = 999; ov.visible = false; ov.raycast = () => {};
    m.add(ov); m.userData.ov = ov;
    p.group.add(m); p.meshes.push(m);
    if (id !== "_static") this.meshes.push(m);
    return m;
  }
  _led(id, key, color, x, y, z, size = 1.4) {
    const mat = M.led(color);
    const m = this._m(id, new THREE.BoxGeometry(size, size, 0.6).translate(x, y, z), mat, { shadow: false });
    this.leds[key] = mat;
    return m;
  }
  _cable(id, pts, r = 0.9, mat = M.cable()) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, "catmullrom", 0.2);
    return this._m(id, new THREE.TubeGeometry(curve, 80, r, 8), mat, { shadow: false });
  }

  // ---------- model ----------
  _build() {
    const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

    // Enclosure (floor standing on a plinth) with the door swung open to the left
    const encl = mergeGeometries([
      B(128, 172, 3, 0, 96, -2.5), B(3, 172, 44, -62.5, 96, 19), B(3, 172, 44, 62.5, 96, 19),
      B(128, 3, 44, 0, 180.5, 19), B(128, 3, 44, 0, 11.5, 19), B(128, 10, 40, 0, 5, 18)
    ]);
    this._m("enclosure", encl, M.enclosure());
    this._m("enclosure", B(118, 162, 1, 0, 96, -0.5), M.backplate());
    const door = new THREE.Group();
    door.position.set(-64, 0, 41);
    door.rotation.y = -1.75;
    this.scene.add(door);
    this.door = door;
    const doorMesh = this._m("enclosure", B(128, 172, 2.5, 64, 96, 0), M.enclosure());
    door.add(doorMesh);
    // HMI on the outside of the door
    this.hmiCanvas = document.createElement("canvas");
    this.hmiCanvas.width = 640; this.hmiCanvas.height = 420;
    this.hmiTex = new THREE.CanvasTexture(this.hmiCanvas);
    this.hmiTex.colorSpace = THREE.SRGBColorSpace;
    const bezel = this._m("hmi", B(44, 32, 4, 64, 118, 3), M.module());
    const screen = this._m("hmi", new THREE.PlaneGeometry(38, 25).translate(64, 118, 5.1), M.screen(this.hmiTex), { shadow: false });
    door.add(bezel); door.add(screen);
    this._drawHMI();

    // Wire ducts
    const duct = [B(112, 6, 8, 0, 150, 4), B(112, 6, 8, 0, 112, 4), B(112, 6, 8, 0, 80, 4), B(112, 6, 8, 0, 44, 4),
      B(5, 150, 8, -56, 96, 4), B(5, 150, 8, 56, 96, 4)];
    this._m("terminals", mergeGeometries(duct), M.duct());
    // DIN rails
    const rails = [164, 128, 96, 62].map(y => B(104, 3.5, 1, 0, y, 0.6));
    this._m("_static", mergeGeometries(rails), M.rail());

    // Row 1: disconnect + breakers, power supply, managed switch
    this._m("breakers", B(13, 16, 11, -45, 164, 6.5), M.moduleLight());
    this._m("breakers", new THREE.CylinderGeometry(3.4, 3.4, 3, 20).rotateX(Math.PI / 2).translate(-45, 165, 13.5), M.yellow());
    this._m("breakers", B(2, 7, 2, -45, 165, 15.2), new THREE.MeshStandardMaterial({ color: 0xd23a2f }));
    for (let i = 0; i < 4; i++) {
      this._m("breakers", B(4.2, 11, 9, -32 + i * 4.6, 164, 5.5), M.moduleLight());
      this._m("breakers", B(1.6, 3, 2, -32 + i * 4.6, 166, 10.8), M.module());
    }
    this._m("psu", B(18, 14, 11, 0, 164, 6.5), M.moduleLight());
    this._m("psu", new THREE.PlaneGeometry(14, 8).translate(0, 164, 12.05), new THREE.MeshBasicMaterial({ map: labelTexture(["24 VDC", "10 A"], 128, 72, "#5c656e") }), { shadow: false });
    this._led("psu", "psu", 0x39d98a, 6.5, 169, 12.1, 1.2);
    this._m("switch", B(20, 14, 10, 26, 164, 6), M.module());
    for (let i = 0; i < 6; i++) {
      const x = 19.5 + (i % 3) * 4.4, y = 166 - Math.floor(i / 3) * 5.2;
      this._m("switch", B(3.4, 3, 0.8, x, y, 11.2), new THREE.MeshStandardMaterial({ color: 0x0d0f12 }));
      this._led("switch", "sw" + i, 0xffb02e, x + 1.2, y + 2, 11.3, 0.7);
    }

    // Row 2: PLC rack (CPU + DI + DO + AI)
    this._m("cpu", B(16, 24, 13, -42, 128, 7.5), M.module());
    this._m("cpu", new THREE.PlaneGeometry(11, 6).translate(-42, 133, 14.05), new THREE.MeshBasicMaterial({ map: labelTexture(["PLC CPU"], 128, 64, "#3b4148") }), { shadow: false });
    this._led("cpu", "run", 0x39d98a, -46, 126, 14.1);
    this._led("cpu", "err", 0xff3b3b, -42, 126, 14.1);
    this._led("cpu", "net", 0xffb02e, -38, 126, 14.1);
    this._m("cpu", B(3.6, 3, 0.8, -42, 120.5, 14.1), new THREE.MeshStandardMaterial({ color: 0x0d0f12 }));
    const card = (id, x, label, n, color, key) => {
      this._m(id, B(8.4, 24, 12, x, 128, 7), M.module());
      this._m(id, new THREE.PlaneGeometry(7, 4).translate(x, 137.5, 13.05), new THREE.MeshBasicMaterial({ map: labelTexture([label], 128, 64, "#3b4148") }), { shadow: false });
      for (let i = 0; i < n; i++) this._led(id, key + i, color, x - 1.8, 133.5 - i * 2.2, 13.1, 1.1);
      for (let i = 0; i < n; i++) this._m(id, B(2.2, 1.4, 0.6, x + 2, 133.5 - i * 2.2, 13.1), M.moduleLight(), { shadow: false });
    };
    card("di", -29.5, "DI", 8, 0x39d98a, "di");
    card("do", -20.5, "DO", 8, 0xffb02e, "do");
    card("ai", -11.5, "AI", 4, 0x3d91ff, "ai");
    this._m("cpu", B(3, 24, 12, -5.8, 128, 7), M.moduleLight());

    // Row 3: contactor + overload, interposing relays
    this._m("contactor", B(11, 13, 11, -42, 99, 6.5), M.moduleLight());
    this._m("contactor", B(11, 7, 10, -42, 89, 6), M.module());
    this.contactorFlag = this._m("contactor", B(4, 2, 1, -42, 101, 12.4), new THREE.MeshStandardMaterial({ color: 0x555b62 }), { shadow: false });
    for (let i = 0; i < 4; i++) {
      this._m("terminals", B(4, 10, 8, -28 + i * 5, 96, 5), M.moduleLight());
      this._led("terminals", "rly" + i, 0xffb02e, -28 + i * 5, 99.5, 9.1, 0.9);
    }

    // Row 4: terminal strip for field wiring
    const tb = [], tbB = [];
    for (let i = 0; i < 36; i++) (i % 6 === 5 ? tbB : tb).push(B(2.4, 10, 8, -46 + i * 2.65, 62, 5));
    this._m("terminals", mergeGeometries(tb), M.term());
    this._m("terminals", mergeGeometries(tbB), M.termBlue());

    // Stack light on top of the enclosure
    this._m("stack", new THREE.CylinderGeometry(2.4, 2.4, 6, 16).translate(42, 185, 20), M.module());
    const lamp = (key, color, y) => {
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.22), emissive: color, emissiveIntensity: 0.05, transparent: true, opacity: 0.9, roughness: 0.2 });
      this._m("stack", new THREE.CylinderGeometry(4, 4, 6.5, 24).translate(42, y, 20), mat);
      this.leds[key] = mat;
    };
    lamp("red", 0xff3b3b, 191.5); lamp("amber", 0xffb02e, 198.2); lamp("green", 0x39d98a, 204.9);
    this._m("stack", new THREE.CylinderGeometry(4, 4, 1.5, 24).translate(42, 209, 20), M.module());

    // Field devices to the right of the panel
    // Pushbutton station on a post
    this._m("pushbuttons", new THREE.CylinderGeometry(1.6, 1.6, 100, 10).translate(96, 50, 60), M.steel());
    this._m("pushbuttons", B(16, 26, 9, 96, 108, 60), M.yellow());
    this.btnStart = this._m("pushbuttons", new THREE.CylinderGeometry(3.4, 3.4, 3, 24).rotateX(Math.PI / 2).translate(96, 114, 65.5), new THREE.MeshStandardMaterial({ color: 0x2fae63, roughness: 0.35 }), { action: "start" });
    this.btnStop = this._m("pushbuttons", new THREE.CylinderGeometry(3.4, 3.4, 3, 24).rotateX(Math.PI / 2).translate(96, 102, 65.5), new THREE.MeshStandardMaterial({ color: 0xd23a2f, roughness: 0.35 }), { action: "stop" });
    // Motor with coupling and a proximity sensor watching the shaft
    const mot = [new THREE.CylinderGeometry(13, 13, 34, 32).rotateZ(Math.PI / 2).translate(150, 18, 0),
      B(26, 4, 22, 150, 2, 0), new THREE.CylinderGeometry(13.5, 13.5, 3, 32).rotateZ(Math.PI / 2).translate(132, 18, 0),
      B(10, 9, 9, 150, 34, 0)];
    this._m("motor", mergeGeometries(mot), M.motor());
    const fins = [];
    for (let i = 0; i < 12; i++) fins.push(B(30, 1, 1.2, 150, 18, 0).rotateX(0).applyMatrix4(new THREE.Matrix4().makeRotationX(i * Math.PI / 6).setPosition(0, 0, 0)));
    this.shaft = new THREE.Group();
    this.shaft.position.set(125, 18, 0);
    this.scene.add(this.shaft);
    const shaftMesh = this._m("motor", new THREE.CylinderGeometry(2.2, 2.2, 14, 16).rotateZ(Math.PI / 2), M.steel());
    const flag = this._m("motor", B(1.5, 7, 2, -4, 4, 0), M.steel());
    this.shaft.add(shaftMesh); this.shaft.add(flag);
    this._m("prox", new THREE.CylinderGeometry(1.8, 1.8, 10, 16).translate(121, 32, 0), M.steel());
    this._m("prox", B(5, 2, 6, 121, 38, 0), M.module());
    this._led("prox", "proxled", 0xffb02e, 121, 30, 1.9, 1);
    // Temperature transmitter on a pipe to the left
    this._m("temp", new THREE.CylinderGeometry(6, 6, 80, 24).rotateZ(Math.PI / 2).translate(-110, 26, 60), M.steel());
    this._m("temp", new THREE.CylinderGeometry(1.4, 1.4, 10, 12).translate(-110, 36, 60), M.steel());
    this._m("temp", new THREE.CylinderGeometry(5, 5, 8, 24).rotateX(Math.PI / 2).translate(-110, 45, 60), M.moduleLight());

    // Field cables into the bottom of the panel, Ethernet out the top
    this._cable("pushbuttons", [[96, 95, 60], [96, 60, 62], [70, 20, 50], [30, 10, 30], [20, 14, 20]]);
    this._cable("motor", [[150, 39, 0], [140, 50, 10], [80, 30, 25], [35, 10, 25], [-40, 14, 20]], 1.3);
    this._cable("prox", [[121, 39, 0], [110, 46, 15], [70, 24, 30], [10, 10, 25], [0, 14, 20]], 0.7);
    this._cable("temp", [[-110, 49, 60], [-100, 40, 50], [-80, 14, 40], [-30, 9, 30], [-20, 14, 20]], 0.7);
    this._cable("switch", [[22, 159, 11.5], [22, 151, 6], [-48, 151, 6], [-52.5, 140, 10], [-52.5, 119, 13], [-44, 118, 14.5]], 0.6, M.eth());
    this._cable("switch", [[26, 162, 11.5], [26, 176, 10], [-55, 176, 20], [-64, 140, 40], [-60, 128, 46]], 0.6, M.eth());
    this._cable("switch", [[30, 162, 11.5], [30, 172, 10], [30, 188, 15], [30, 240, 5]], 0.6, M.eth());
  }

  // ---------- HMI screen ----------
  _drawHMI() {
    const g = this.hmiCanvas.getContext("2d"), s = this.state, W = 640, H = 420;
    g.fillStyle = "#11161c"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#1d2630"; g.fillRect(0, 0, W, 52);
    g.fillStyle = "#e8ecef"; g.font = "bold 28px Segoe UI, Arial"; g.fillText("Conveyor 1", 20, 36);
    g.font = "20px Segoe UI, Arial"; g.fillStyle = "#8b949e"; g.fillText("PLC 192.168.1.10  online", 360, 34);
    g.fillStyle = s.motor ? "#39d98a" : "#ff5a5a";
    g.beginPath(); g.arc(90, 150, 52, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#0b0d10"; g.font = "bold 30px Segoe UI, Arial"; g.textAlign = "center";
    g.fillText(s.motor ? "RUN" : "STOP", 90, 161); g.textAlign = "left";
    g.fillStyle = "#e8ecef"; g.font = "24px Segoe UI, Arial"; g.fillText("Motor", 52, 236);
    g.fillText("Bearing temp", 200, 100);
    g.fillStyle = "#262b31"; g.fillRect(200, 116, 400, 34);
    const t = Math.min(1, s.temp / 100);
    g.fillStyle = s.temp > 60 ? "#ffb02e" : "#3d91ff"; g.fillRect(200, 116, 400 * t, 34);
    g.fillStyle = "#e8ecef"; g.fillText(`${s.temp.toFixed(1)} °C  (${(4 + 16 * t).toFixed(1)} mA)`, 200, 182);
    g.fillText("Inputs", 200, 236); g.fillText("Outputs", 420, 236);
    const dot = (x, y, on, c, label) => { g.fillStyle = on ? c : "#2a2f35"; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = "#c9cdd1"; g.font = "19px Segoe UI, Arial"; g.fillText(label, x + 20, y + 7); };
    dot(212, 270, s.start || s.startTap, "#39d98a", "DI0 Start");
    dot(212, 304, !s.stopPressed, "#39d98a", "DI1 Stop (NC)");
    dot(212, 338, s.prox, "#39d98a", "DI2 Prox");
    dot(432, 270, s.motor, "#ffb02e", "DO0 Contactor");
    dot(432, 304, s.motor, "#ffb02e", "DO1 Green");
    dot(432, 338, !s.motor, "#ffb02e", "DO3 Red");
    g.fillStyle = "#8b949e"; g.font = "18px Segoe UI, Arial"; g.fillText(`Scans: ${s.scans.toLocaleString()}`, 20, 396);
    this.hmiTex.needsUpdate = true;
  }

  // ---------- PLC program (runs every frame like a scan) ----------
  _scan(dt) {
    const s = this.state;
    s.scans += 1;
    // 1. read inputs
    const DI0 = s.start || s.startTap, DI1 = !(s.stopPressed || s.stopTap), DI2 = s.prox;
    s.startTap = false; s.stopTap = false;   // a quick tap is still seen by at least one scan
    // 2. execute logic: classic 3 wire start/stop seal-in
    const motor = (DI0 || s.motor) && DI1;
    // 3. write outputs
    s.motor = motor;
    s.temp += ((s.motor ? 68 : 22) - s.temp) * dt * 0.08;
    const L = this.leds;
    const set = (k, on, i = 2.2) => { if (L[k]) L[k].emissiveIntensity = on ? i : 0; };
    set("di0", DI0); set("di1", DI1); set("di2", DI2);
    set("do0", motor); set("do1", motor); set("do2", s.temp > 60); set("do3", !motor);
    set("ai0", true, 0.6 + 1.6 * Math.min(1, s.temp / 100));
    set("rly0", motor); set("rly1", motor);
    set("green", motor, 2.6); set("red", !motor, 2.6); set("amber", s.temp > 60, 2.6);
    set("proxled", DI2);
    set("psu", true, 2);
    set("err", false);
    this.contactorFlag.material.color.set(motor ? 0x39d98a : 0x555b62);
  }

  press(which, down) {
    if (which === "start") { this.state.start = down; if (down) this.state.startTap = true; }
    if (which === "stop") { this.state.stopPressed = down; if (down) this.state.stopTap = true; }
    const btn = which === "start" ? this.btnStart : this.btnStop;
    btn.position.z = down ? -1.2 : 0;
  }

  // ---------- interaction ----------
  _bindPointer() {
    const el = this.renderer.domElement;
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let down = null, pressing = null;
    const pick = e => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const hit = ray.intersectObjects(this.meshes, false)[0];
      return hit ? hit.object : null;
    };
    el.addEventListener("pointermove", e => {
      if (!this.interactive) return;
      const o = pick(e);
      const id = o ? o.userData.part : null;
      el.style.cursor = o && o.userData.action ? "pointer" : id ? "pointer" : "grab";
      if (id !== this.hovered) { this.hovered = id; this.cb.onHover && this.cb.onHover(id, e, o && o.userData.action); }
      else if (id && this.cb.onHoverMove) this.cb.onHoverMove(e);
    });
    el.addEventListener("pointerleave", () => { this.hovered = null; this.cb.onHover && this.cb.onHover(null); });
    el.addEventListener("pointerdown", e => {
      if (!this.interactive) return;
      down = [e.clientX, e.clientY];
      const o = pick(e);
      if (o && o.userData.action) { pressing = o.userData.action; this.press(pressing, true); }
    });
    window.addEventListener("pointerup", e => {
      if (pressing) { this.press(pressing, false); pressing = null; down = null; return; }
      if (!down || !this.interactive) return;
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (moved < 6) { const o = pick(e); if (o) this.cb.onSelect && this.cb.onSelect(o.userData.part); }
    });
    el.addEventListener("wheel", e => {
      if (!this.interactive) return;
      e.preventDefault();
      this.camAnim = null;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 400;
      const off = this.camera.position.clone().sub(this.controls.target);
      const len = THREE.MathUtils.clamp(off.length() * Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0022)), this.controls.minDistance, this.controls.maxDistance);
      this.camera.position.copy(this.controls.target).add(off.setLength(len));
    }, { passive: false });
  }

  setInteractive(on) { this.interactive = on; this.controls.enabled = on; }

  select(id) {
    this.selected = id;
    if (!id) return this.home();
    const p = this.parts[id];
    if (!p) return;
    const box = new THREE.Box3();
    p.meshes.forEach(m => { m.updateMatrixWorld(true); box.expandByObject(m); });
    const c = box.getCenter(new THREE.Vector3());
    const rad = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 14);
    const dir = new THREE.Vector3(-0.35, 0.25, 1).normalize();
    if (id === "hmi") dir.set(-1, 0.2, 0.25).normalize();
    if (id === "temp") dir.set(-0.3, 0.4, 1).normalize();
    const dist = rad / Math.sin((this.camera.fov * Math.PI / 180) / 2) * 1.15;
    this._fly(c.clone().add(dir.multiplyScalar(dist)), c);
  }

  home(instant = false) {
    const t = new THREE.Vector3(25, 92, 20), p = new THREE.Vector3(-190, 190, 410);
    if (instant) { this.camera.position.copy(p); this.controls.target.copy(t); this.controls.update(); }
    else this._fly(p, t);
  }

  _fly(pos, target) { this.camAnim = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: target, t: 0 }; }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    const shift = w > 900 ? 0.14 : 0;
    if (shift) this.camera.setViewOffset(w, h, -w * shift, 0, w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  pause() { this.renderer.setAnimationLoop(null); }
  resume() { this.clock.getDelta(); this.renderer.setAnimationLoop(() => this._tick()); }

  _tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    this._scan(dt);
    if (this.state.motor) this.shaft.rotation.x += dt * 9;
    const ang = ((this.shaft.rotation.x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    this.state.prox = this.state.motor ? ang < 0.9 : this.state.prox && ang < 0.9;
    const L = this.leds;
    if (L.run) L.run.emissiveIntensity = 1.2 + Math.sin(t * 6) * 0.8;
    if (L.net) L.net.emissiveIntensity = Math.random() < 0.3 ? 2 : 0.2;
    for (let i = 0; i < 6; i++) if (L["sw" + i]) L["sw" + i].emissiveIntensity = i < 3 && Math.random() < 0.35 ? 2.2 : (i < 3 ? 0.4 : 0);
    if ((this._hmiT = (this._hmiT || 0) + dt) > 0.2) { this._hmiT = 0; this._drawHMI(); }
    const hl = new Set([this.selected, this.hovered]);
    for (const m of this.meshes) m.userData.ov.visible = hl.has(m.userData.part) && !m.userData.action;
    this.xray.uniforms.opacity.value = 0.85 + 0.15 * Math.sin(t * 4);
    if (this.camAnim) {
      const a = this.camAnim; a.t = Math.min(1, a.t + dt / 1.1);
      const e = a.t < 0.5 ? 2 * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 2) / 2;
      this.camera.position.lerpVectors(a.p0, a.p1, e); this.controls.target.lerpVectors(a.t0, a.t1, e);
      if (a.t >= 1) this.camAnim = null;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
