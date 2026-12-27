// Löschfahrzeug. Ursprung = Mitte der Hinterachse, Fahrtrichtung = +Z, links = +X.
const WHEELBASE = 5, MIDDLE = 2.3;      // Radstand, Abstand der Fahrzeugmitte von der Hinterachse
const TOP_SPEED = 60 / 3.6;             // Meter pro Sekunde

function buildTruck(scene, city) {
  const RED = "#dc2a20", WHITE = "#f2f0ea", DARK = "#23262c", STEEL = "#b9bec6", GLASS = "#1c2a3d";
  const root = new THREE.Group();
  scene.add(root);

  root.add(solid([
    box(2.2, 0.4, 8.4, DARK, 0, 0.75, 2.2),
    // Aufbau mit Rollläden und Leiter auf dem Dach
    box(2.5, 1.15, 5.9, RED, 0, 1.45, 1),
    box(2.56, 0.7, 1.5, STEEL, 0, 1.55, -0.8), box(2.56, 0.7, 1.5, STEEL, 0, 1.55, 2.9),
    box(2.57, 0.16, 5.96, "#f4d03a", 0, 1.02, 1),
    box(0.08, 0.1, 4, STEEL, 0.9, 2.2, -0.2), box(0.08, 0.1, 4, STEEL, 0.4, 2.2, -0.2),
    ...[-1.8, -1, -0.2, 0.6, 1.4].map((z) => box(0.5, 0.06, 0.08, STEEL, 0.65, 2.2, z)),
    // Kabine
    box(2.5, 1.35, 2.4, RED, 0, 1.6, 5.35),
    box(2.4, 0.85, 2.15, RED, 0, 2.6, 5.25),
    box(2.2, 0.72, 0.1, GLASS, 0, 2.55, 6.32),
    box(2.46, 0.6, 0.85, GLASS, 0, 2.58, 5.7), box(2.46, 0.6, 0.7, GLASS, 0, 2.58, 4.75),
    // Stoßstangen, Scheinwerfer, Rücklichter
    box(2.56, 0.4, 0.4, WHITE, 0, 0.8, 6.5), box(2.5, 0.25, 0.3, WHITE, 0, 0.7, -2.05),
    box(0.4, 0.28, 0.1, "#fff6d0", 0.95, 1.3, 6.57), box(0.4, 0.28, 0.1, "#fff6d0", -0.95, 1.3, 6.57),
    box(0.3, 0.3, 0.08, "#ff3b30", 1.05, 1.1, -1.98), box(0.3, 0.3, 0.08, "#ff3b30", -1.05, 1.1, -1.98),
  ]));
  for (const side of [1, -1]) {
    const sign = label("FEUERWEHR", 1.9, 0.4);
    sign.position.set(side * 1.27, 1.5, 1.05);
    sign.rotation.y = (side * Math.PI) / 2;
    root.add(sign);
  }

  // Räder: Die vorderen lenken
  const wheels = [];
  for (const z of [0, WHEELBASE]) for (const side of [1, -1]) {
    const pivot = new THREE.Group();
    const wheel = solid([
      cyl(0.52, 0.52, 0.42, "#17181b", 0, 0, 0, 0, 0, Math.PI / 2),
      box(0.48, 0.12, 0.5, STEEL), box(0.48, 0.5, 0.12, STEEL),
    ]);
    pivot.position.set(side * 1.12, 0.52, z);
    pivot.add(wheel);
    root.add(pivot);
    wheels.push({ pivot, wheel, front: z > 0 });
  }

  // Wasserwerfer auf dem Dach: turret dreht sich, cannon neigt sich
  const turret = new THREE.Group(), cannon = new THREE.Group(), nozzle = new THREE.Object3D();
  turret.position.set(0, 2.05, MIDDLE);
  turret.add(solid([cyl(0.5, 0.6, 0.2, STEEL, 0, 0.1, 0), cyl(0.16, 0.2, 1.4, DARK, 0, 0.8, 0)]));
  cannon.position.y = 1.55;
  cannon.add(solid([box(0.4, 0.36, 0.5, DARK), cyl(0.1, 0.16, 1.4, RED, 0, 0, 0.8, Math.PI / 2)]));
  nozzle.position.z = 1.55;
  cannon.add(nozzle);
  turret.add(cannon);
  root.add(turret);

  // Blaulicht
  const beacons = [0.88, -0.88].map((x) => {
    const material = new THREE.MeshStandardMaterial({ color: "#1b48d8", emissive: "#2b6bff" });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 10), material);
    const light = new THREE.PointLight("#2f62ff", 0, 40, 1.6);
    lamp.position.set(x, 3.17, 5.1);
    light.position.y = 0.8;
    lamp.add(light);
    root.add(lamp);
    return { material, light };
  });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; // dann nicht blinken

  // speed in m/s, steer = Lenkwinkel, yaw und pitch = Richtung des Wasserwerfers in der Welt
  const state = { x: 0, z: PARK_Z, heading: 0, speed: 0, steer: 0, spin: 0, yaw: 0, pitch: 0 };

  // Einspurmodell: Die Hinterachse rollt, die Vorderräder geben die Kurve vor.
  function drive(dt, input) {
    const s = state, slowDown = (rate) => { s.speed = Math.sign(s.speed) * Math.max(0, Math.abs(s.speed) - rate * dt); };
    if (input.y > 0) s.speed += (s.speed < 0 ? 16 : 8 * (1 - s.speed / TOP_SPEED)) * input.y * dt;
    else if (input.y < 0) s.speed = Math.max(-6, s.speed + (s.speed > 0 ? 17 : 5) * input.y * dt);
    else slowDown(input.brake ? 26 : 3);

    const limit = 0.68 / (1 + s.speed ** 2 / 150); // schnell = weniger Einschlag
    s.steer += THREE.MathUtils.clamp(-input.x * limit - s.steer, -3.8 * dt, 3.8 * dt);
    s.heading += (s.speed / WHEELBASE) * Math.tan(s.steer) * dt;
    s.x += Math.sin(s.heading) * s.speed * dt;
    s.z += Math.cos(s.heading) * s.speed * dt;
    s.spin += (s.speed / 0.52) * dt;
    collide();
  }

  // Das Auto besteht für Zusammenstöße aus vier Kreisen hintereinander.
  // Berührt einer ein Hindernis, wird das Auto hinausgeschoben, gedreht und gebremst.
  function collide() {
    const s = state, R = 1.35, { clamp } = THREE.MathUtils;
    for (const offset of [-0.8, 1.4, 3.6, 5.4]) {
      const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
      const cx = s.x + fx * offset, cz = s.z + fz * offset;
      for (const b of city.boxes) {
        let nx = cx - clamp(cx, b.x0, b.x1), nz = cz - clamp(cz, b.z0, b.z1);
        const distance = Math.hypot(nx, nz);
        if (distance >= R || distance === 0) continue;
        nx /= distance; nz /= distance;
        const push = R - distance, lever = offset - MIDDLE;
        s.x += nx * push;
        s.z += nz * push;
        s.heading += (push * (nx * fz - nz * fx) * lever) / (lever * lever + 6);
        const impact = -(nx * fx + nz * fz) * Math.sign(s.speed);
        if (impact > 0) s.speed *= 1 - impact * impact * 0.9;
        break;
      }
    }
  }

  // Überträgt den Zustand auf das 3D-Modell
  function pose(time) {
    const s = state;
    root.position.set(s.x, 0, s.z);
    root.rotation.y = s.heading;
    for (const w of wheels) {
      if (w.front) w.pivot.rotation.y = s.steer;
      w.wheel.rotation.x = s.spin;
    }
    turret.rotation.y = s.yaw - s.heading;
    cannon.rotation.x = -s.pitch;
    beacons.forEach(({ material, light }, i) => {
      const on = calm ? 0.4 : (time * 1.25 + i * 0.5) % 1 < 0.3 ? 1 : 0.04;
      material.emissiveIntensity = on * 5;
      light.intensity = on * 120;
    });
    root.updateMatrixWorld(true);
  }

  return {
    state, drive, pose,
    center: () => ({ x: state.x + Math.sin(state.heading) * MIDDLE, z: state.z + Math.cos(state.heading) * MIDDLE }),
    nozzlePosition: () => nozzle.getWorldPosition(new THREE.Vector3()),
    aimDirection: () => new THREE.Vector3(
      Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), Math.cos(state.yaw) * Math.cos(state.pitch)),
  };
}
