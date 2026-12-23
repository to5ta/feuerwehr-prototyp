// Feuer, Rauch und Wasser. Alles besteht aus kleinen Kugeln (Partikeln).
const GRAVITY = 9.81, JET_SPEED = 27;   // m/s², m/s
const HIT_RADIUS = 2.4;                 // so nah am Brandherd zählt ein Treffer
const FIRES_PER_HOUSE = 4;

class Particles {
  constructor(scene, max, material) {
    this.max = max;
    this.list = [];
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, max);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  // p: Position x, y, z, Geschwindigkeit vx, vy, vz, Lebensdauer life, Größe size
  add(p) { if (this.list.length < this.max) this.list.push({ age: 0, ...p }); }
  // look(p, t, color) färbt das Partikel und gibt seine Größe zurück, t läuft von 0 bis 1.
  // alive(p) darf ein Partikel vorzeitig beenden.
  update(dt, look, alive = () => true) {
    const dummy = new THREE.Object3D(), color = new THREE.Color();
    this.list = this.list.filter((p) => {
      p.age += dt;
      p.vy -= (p.gravity || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      return p.age < p.life && alive(p);
    });
    this.list.forEach((p, n) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(look(p, p.age / p.life, color));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(n, dummy.matrix);
      this.mesh.setColorAt(n, color);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

function buildFire(scene, city, truck) {
  const flames = new Particles(scene, 500, new THREE.MeshBasicMaterial({ toneMapped: false }));
  const smoke = new Particles(scene, 300, new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.3, depthWrite: false }));
  const water = new Particles(scene, 400, new THREE.MeshStandardMaterial({ emissive: "#3f86b8", emissiveIntensity: 0.5 }));
  const HOT = ["#fff1a0", "#ffc23a", "#ff7a1c", "#e03512", "#4a2320"].map((c) => new THREE.Color(c));
  const glow = new THREE.PointLight("#ff7a2a", 0, 60, 1.5);
  scene.add(glow);

  let spots = []; // Brandherde {x, y, z, nx, nz, hp}, hp = 1 brennt voll, 0 ist gelöscht
  let drops = 0;
  const burning = () => spots.filter((f) => f.hp > 0);
  const near = (p, f) => Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z) < HIT_RADIUS;

  // Zündet einige Fenster einer Hauswand an
  function ignite({ house, nx, nz }) {
    const windows = [];
    for (let floor = 0; floor < 3; floor++) for (const offset of [-6, -2, 2, 6]) windows.push(windowPos(house, nx, nz, offset, floor));
    spots = [];
    while (spots.length < FIRES_PER_HOUSE) {
      const [w] = windows.splice(Math.floor(Math.random() * windows.length), 1);
      spots.push({ ...w, hp: 1 });
    }
    glow.position.set(house.x + nx * (HOUSE + 3.5), 7, house.z + nz * (HOUSE + 3.5));
  }

  function spray(dt) {
    const from = truck.nozzlePosition(), dir = truck.aimDirection().multiplyScalar(JET_SPEED);
    for (drops += dt * 150; drops >= 1; drops--) {
      const t = Math.random() * dt, j = 0.4;
      water.add({ x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t, gravity: GRAVITY,
        vx: dir.x + rand(-j, j), vy: dir.y + rand(-j, j), vz: dir.z + rand(-j, j), life: 4, size: rand(0.1, 0.17) });
    }
  }

  // Ein Tropfen trifft Wand oder Boden: Brandherde in der Nähe werden schwächer
  function splash(p) {
    for (const f of burning()) {
      if (!near(p, f)) continue;
      f.hp = Math.max(0, f.hp - 1 / 180); // gut eine Sekunde Volltreffer
      if (Math.random() < 0.1 || f.hp === 0) {
        smoke.add({ x: f.x, y: f.y, z: f.z, vx: f.nx * 1.5 + rand(-1, 1), vy: rand(1, 4), vz: f.nz * 1.5 + rand(-1, 1),
          life: rand(1, 2), size: rand(0.5, 1), steam: true });
      }
    }
  }
  const landed = (p) => p.y < 0.1 || city.isInside(p.x, p.y, p.z);

  // Berechnet voraus, wo der Strahl auftrifft
  function predict() {
    const p = truck.nozzlePosition(), v = truck.aimDirection().multiplyScalar(JET_SPEED), dt = 0.015;
    for (let i = 0; i < 300 && !landed(p); i++) {
      v.y -= GRAVITY * dt;
      p.addScaledVector(v, dt);
    }
    return { point: p, onFire: burning().some((f) => near(p, f)) };
  }

  function update(dt) {
    let strength = 0;
    for (const f of burning()) {
      strength += f.hp;
      const size = 0.4 + 0.6 * f.hp;
      if (Math.random() < dt * 34) {
        flames.add({ x: f.x + f.nz * rand(-0.8, 0.8), y: f.y + rand(-0.8, -0.2), z: f.z + f.nx * rand(-0.8, 0.8),
          vx: f.nx * rand(0.3, 1), vy: rand(1.8, 3.6) * size, vz: f.nz * rand(0.3, 1), life: rand(0.6, 1.15), size: rand(0.35, 0.75) * size });
      }
      if (Math.random() < dt * 3) {
        smoke.add({ x: f.x + f.nx * 0.8, y: f.y + 1.5, z: f.z + f.nz * 0.8,
          vx: rand(-0.4, 0.8), vy: rand(4, 6), vz: rand(-0.4, 0.4), life: rand(6, 10), size: rand(1.2, 2.2) });
      }
    }
    glow.intensity = strength * 50 * rand(0.85, 1);

    flames.update(dt, (p, t, color) => {
      const step = t * (HOT.length - 1), i = Math.floor(step);
      color.copy(HOT[i]).lerp(HOT[Math.min(i + 1, HOT.length - 1)], step - i);
      return p.size * (1.1 - t);
    });
    smoke.update(dt, (p, t, color) => {
      if (p.steam) color.set("#e6edf2"); else color.setScalar(0.06 + t * 0.16);
      return p.size * (1 + t * 2) * Math.min(1, (1 - t) * 3);
    });
    water.update(dt, (p, t, color) => { color.set("#cfeeff"); return p.size * (1 + p.age); }, (p) => {
      if (!landed(p)) return true;
      splash(p);
      return false;
    });
  }

  return { ignite, spray, predict, update, burning, spots: () => spots };
}
