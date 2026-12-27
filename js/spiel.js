// Spielablauf. Die Phasen:
//   gate (Tor öffnen) -> rollout (Ausrücken) -> drive (Fahren) -> aim (Löschen) -> done -> drive -> ...
const $ = (id) => document.getElementById(id);
const { clamp } = THREE.MathUtils;
const ARRIVE = 7;          // Radius des gelben Zielkreises
const ROLLOUT_TIME = 3.5;  // Sekunden

// --- Szene -------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c4a3a6");
scene.fog = new THREE.Fog("#c4a3a6", 90, 330);
scene.add(new THREE.HemisphereLight("#b7c3ee", "#6e5c56", 2.4));
const sun = new THREE.DirectionalLight("#ffc795", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 });
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 700);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const city = buildCity(scene);
const truck = buildTruck(scene, city);
const fire = buildFire(scene, city, truck);

// Zielkreis am Einsatzort
const zone = new THREE.Mesh(new THREE.CylinderGeometry(ARRIVE, ARRIVE, 6, 48, 1, true),
  new THREE.MeshBasicMaterial({ color: "#ffd23a", transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
zone.position.y = 3;
scene.add(zone);

// Ring dort, wo das Wasser auftrifft. Grün = trifft einen Brandherd.
const marker = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 32),
  new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
marker.renderOrder = 10;
scene.add(marker);

// --- Spielzustand --------------------------------------------------------------
const game = { phase: "gate", phaseTime: 0, clock: 0, gate: 0, solved: 0, target: { x: 0, z: 0 }, aimBase: 0 };
// Bedienelemente für den Finger je Phase: Joystick und Beschriftung des Knopfs
const CONTROLS = { gate: ["", "Tor öffnen"], rollout: ["drive", ""], drive: ["drive", ""], aim: ["aim", "Wasser"], done: ["", ""] };
function enter(phase) {
  game.phase = phase;
  game.phaseTime = 0;
  Input.show(...CONTROLS[phase]);
}
function distanceToTarget() {
  const c = truck.center();
  return Math.hypot(game.target.x - c.x, game.target.z - c.z);
}

// Neuer Brand: eine zufällige Hauswand, nicht zu nah und nicht zu weit weg
function nextFire() {
  const c = truck.center();
  const choices = city.walls.map((wall) => ({
    wall,
    // Zielkreis auf der Straßenmitte vor der Wand
    target: { x: wall.house.x + wall.nx * (HOUSE + 12), z: wall.house.z + wall.nz * (HOUSE + 12) },
  })).filter(({ target }) => {
    const d = Math.hypot(target.x - c.x, target.z - c.z);
    return d > 45 && d < 120;
  });
  const { wall, target } = choices[Math.floor(Math.random() * choices.length)];
  fire.ignite(wall);
  game.target = target;
}

// Wasserwerfer grob auf die Mitte der Brandherde richten, den Rest macht der Spieler
function pointCannon() {
  const spots = fire.spots(), c = truck.center();
  const mean = (axis) => spots.reduce((sum, f) => sum + f[axis], 0) / spots.length;
  const dx = mean("x") - c.x, dz = mean("z") - c.z;
  game.aimBase = truck.state.yaw = Math.atan2(dx, dz);
  truck.state.pitch = Math.atan2(mean("y") - 3.6, Math.hypot(dx, dz)) + 0.08;
}

function step(dt) {
  const input = Input.read(), s = truck.state;
  game.clock += dt;
  game.phaseTime += dt;

  if (game.phase === "gate") {
    if (input.action) game.gate = Math.min(1, game.gate + dt / 1.8);
    if (game.gate === 1) enter("rollout");
  } else if (game.phase === "rollout") {
    // Das Auto fährt von selbst aus der Halle, danach schließt das Tor
    const before = s.z;
    s.z = PARK_Z + (YARD_Z - PARK_Z) * THREE.MathUtils.smoothstep(game.phaseTime, 0, ROLLOUT_TIME);
    s.spin += (s.z - before) / 0.52;
    if (game.phaseTime >= ROLLOUT_TIME) enter("drive");
  } else if (game.phase === "drive") {
    game.gate = Math.max(0, game.gate - dt / 2.5);
    truck.drive(dt, input);
    s.yaw = s.heading;
    s.pitch = 0;
    if (distanceToTarget() < ARRIVE) enter("aim");
  } else if (game.phase === "aim") {
    if (s.speed !== 0) { // erst anhalten
      truck.drive(dt, { x: 0, y: 0, brake: true });
      pointCannon();
    } else {
      s.yaw = clamp(s.yaw - input.x * 0.6 * dt, game.aimBase - 1.2, game.aimBase + 1.2);
      s.pitch = clamp(s.pitch + input.y * 0.5 * dt, -0.2, 1.1);
    }
  } else if (game.phase === "done" && game.phaseTime > 3) {
    nextFire();
    enter("drive");
  }

  city.setGate(game.gate);
  truck.pose(game.clock);
  if (game.phase === "aim" && s.speed === 0 && input.action) fire.spray(dt);
  fire.update(dt);
  if (game.phase === "aim" && fire.burning().length === 0) {
    game.solved++;
    enter("done");
  }

  zone.visible = game.phase === "drive";
  zone.position.set(game.target.x, 3, game.target.z);
  marker.visible = game.phase === "aim" && s.speed === 0;
  if (marker.visible) {
    const { point, onFire } = fire.predict();
    marker.position.copy(point);
    marker.lookAt(camera.position);
    marker.material.color.set(onFire ? "#5dff8a" : "#ffffff");
  }

  const c = truck.center();
  sun.target.position.set(c.x, 0, c.z);
  sun.position.set(c.x - 70, 85, c.z + 55);
  updateCamera(dt);
  updateHud();
}

// --- Kamera ----------------------------------------------------------------------
const cameraLook = new THREE.Vector3(0, 2.5, 0);
let cameraYaw = 0;
camera.position.set(7, 4.5, 19);

function updateCamera(dt) {
  const c = truck.center(), want = new THREE.Vector3(), look = new THREE.Vector3();
  let speed = 5;
  // Größter Abstand hinter dem Punkt (x, z), bei dem die Kamera nicht in einem Haus steckt
  const place = (x, y, z, yaw, distance) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let back = 3;
    while (back < distance && !city.isInside(x - fx * (back + 1), y, z - fz * (back + 1))) back += 0.5;
    want.set(x - fx * back, y, z - fz * back);
  };
  if (game.phase === "gate" || game.phase === "rollout") {
    want.set(7, 4.5, 19);
    look.set(c.x, 2.5, c.z + 4);
  } else if (game.phase === "aim" || game.phase === "done") {
    const n = truck.nozzlePosition();
    place(n.x, 6.5, n.z, truck.state.yaw, 9);
    look.copy(n).addScaledVector(truck.aimDirection(), 12);
    if (game.phaseTime < 2) speed = 2.5;
  } else {
    cameraYaw += wrapAngle(truck.state.heading - cameraYaw) * (1 - Math.exp(-3.2 * dt));
    place(c.x, 6.5, c.z, cameraYaw, 13);
    look.set(c.x + Math.sin(cameraYaw) * 7, 2.4, c.z + Math.cos(cameraYaw) * 7);
    if (game.phaseTime < 1.5) speed = 2.5;
  }
  const k = 1 - Math.exp(-speed * dt);
  camera.position.lerp(want, k);
  cameraLook.lerp(look, k);
  camera.lookAt(cameraLook);
}

// --- Anzeige -----------------------------------------------------------------------
function hintText() {
  const count = fire.burning().length, left = `Noch ${count} ${count === 1 ? "Brandherd" : "Brandherde"}`;
  switch (game.phase) {
    case "gate": return Input.touch ? "Alarm! Knopf halten: Tor öffnen" : "Alarm! Leertaste halten: Tor öffnen";
    case "rollout": return "Ausrücken!";
    case "drive": return `Folge dem gelben Pfeil zum Brand. ${Input.touch ? "Joystick hoch: Gas, runter: Bremse" : "Fahren: Pfeiltasten oder WASD"}`;
    case "aim": return `${Input.touch ? "Zielen: Joystick. Wasser: Knopf halten" : "Zielen: Pfeiltasten oder WASD. Wasser: Leertaste"}. ${left}`;
    default: return "Feuer gelöscht! Gleich kommt der nächste Einsatz.";
  }
}
function updateHud() {
  const c = truck.center(), driving = game.phase === "drive";
  $("hint").textContent = hintText();
  $("solved").textContent = `Gelöschte Brände: ${game.solved}`;
  $("speed").textContent = driving ? `${Math.round(Math.abs(truck.state.speed) * 3.6)} km/h` : "";
  $("distance").textContent = driving ? `noch ${Math.round(distanceToTarget() / 5) * 5} m` : "";
  $("arrow").hidden = !driving;
  // Links ist +X, deshalb läuft der Winkel andersherum als in CSS
  const angle = Math.atan2(game.target.x - c.x, game.target.z - c.z) - cameraYaw;
  $("arrow").style.transform = `rotate(${-angle}rad)`;
}

// --- Start ---------------------------------------------------------------------------
enter("gate");
nextFire();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = clamp((now - last) / 1000, 0, 0.05); // nach einer Pause nicht springen
  last = now;
  step(dt);
  renderer.render(scene, camera);
});
