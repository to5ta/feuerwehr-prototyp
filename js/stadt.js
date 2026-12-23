// Stadt: 3x3 Blöcke im Raster. In der Mitte die Feuerwache, in einer Ecke ein Park, sonst Häuser.
// Alle Maße in Metern. Y zeigt nach oben.
const BLOCK = 60, ROAD = 16, BLOCKS = 3;   // Rastermaß, Straßenbreite, Blöcke je Seite
const CITY = (BLOCKS * BLOCK) / 2;         // Abstand der äußersten Straße von der Mitte
const FLOOR = 3.2, HOUSE = 8.5;            // Stockwerkshöhe, halbe Hausbreite
// Fahrzeughalle: halbe Breite, Rückwand, Vorderkante, Torhöhe. Das Tor öffnet nach +Z.
const HALL = { w: 3.3, back: -12.5, front: 2, top: 4.9 };
const PARK_Z = -8.8, YARD_Z = 14;          // Standplatz in der Halle, Vorplatz

// Mitte eines Fensters auf der Hauswand mit der Richtung (nx, nz)
function windowPos(house, nx, nz, offset, floor) {
  return {
    x: house.x + nx * (HOUSE + 0.05) + nz * offset,
    y: 2 + floor * FLOOR,
    z: house.z + nz * (HOUSE + 0.05) + nx * offset,
    nx, nz,
  };
}

function buildCity(scene) {
  const random = seeded(112);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const parts = [];    // alle unbeweglichen Bauteile, am Ende ein Mesh
  const windows = [];
  const walls = [];    // Hauswände an der Straße: Hier kann es brennen
  const boxes = [];    // Hindernisse {x0, x1, z0, z1, h}
  const addObstacle = (x0, x1, z0, z1, h) => boxes.push({ x0, x1, z0, z1, h });
  const block = (x0, x1, y0, y1, z0, z1, color) =>
    parts.push(box(x1 - x0, y1 - y0, z1 - z0, color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));

  function addTree(x, z, size) {
    parts.push(cyl(0.18 * size, 0.28 * size, 1.6 * size, "#6b4a35", x, 0.8 * size, z));
    parts.push(part(new THREE.IcosahedronGeometry(1.5 * size), "#5f8a45", x, 2.7 * size, z));
    parts.push(part(new THREE.IcosahedronGeometry(1.05 * size), "#749c50", x + 0.35, 3.8 * size, z));
  }

  // (sx, sz) = Ecke des Blocks: Diese beiden Seiten liegen an der Straße
  function addHouse(x, z, sx, sz) {
    const floors = 3 + Math.floor(random() * 4), h = floors * FLOOR + 0.8, house = { x, z };
    addObstacle(x - HOUSE, x + HOUSE, z - HOUSE, z + HOUSE, h);
    parts.push(box(HOUSE * 2, h, HOUSE * 2, pick(["#d9b48f", "#c98f78", "#e2d3b5", "#a9b7c4", "#b9c0a4", "#e6c178"]), x, h / 2, z));
    if (random() < 0.55) {
      parts.push(part(new THREE.ConeGeometry(HOUSE * 1.5, 3.5, 4), pick(["#8a4438", "#6d4a45", "#55586a"]), x, h + 1.75, z, 0, Math.PI / 4));
    } else {
      parts.push(box(HOUSE * 2 + 0.6, 0.5, HOUSE * 2 + 0.6, "#dcd6cc", x, h, z));
    }
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let floor = 0; floor < floors; floor++) {
        for (const offset of [-6, -2, 2, 6]) windows.push(windowPos(house, nx, nz, offset, floor));
      }
    }
    walls.push({ house, nx: sx, nz: 0 }, { house, nx: 0, nz: sz });
  }

  function addStation() {
    const { w, back, front, top } = HALL, side = 18, h = 7.6, red = "#b8322a", inside = "#cfd2d4";
    block(-side, -w, 0, h, -side, front, red);   // links
    block(w, side, 0, h, -side, front, red);     // rechts
    block(-w, w, 0, h, -side, back, red);        // hinten
    block(-w, w, top, h, back, front, red);      // über dem Tor
    block(-side - 0.3, side + 0.3, h, h + 0.4, -side - 0.3, front + 0.3, "#e4dfd6");
    // Innenwände, Decke und Boden der Halle
    block(-w, -w + 0.05, 0, top, back, front, inside);
    block(w - 0.05, w, 0, top, back, front, inside);
    block(-w, w, 0, top, back, back + 0.05, inside);
    block(-w, w, 0.05, 0.08, back, front, "#9a9c9e");
    // Torrahmen, Schlauchturm und gelbe Fahrgasse
    for (const s of [-1, 1]) {
      block(s * w - 0.15, s * w + 0.15, 0, top, front, front + 0.15, "#f1efe9");
      block(s * 2.4 - 0.1, s * 2.4 + 0.1, 0.05, 0.08, front + 0.5, 21.5, "#e8c33a");
    }
    block(11, 16, h, 17, -17, -12, "#a52c25");
    for (const x of [-14, -9, 9, 14]) for (const y of [2.2, 5.6]) windows.push({ x, y, z: front + 0.05, nx: 0, nz: 1 });

    block(-4.7, 4.7, 5.5, 7.1, front, front + 0.1, "#8f1f1a");
    const sign = label("FEUERWACHE", 9, 1.4);
    sign.position.set(0, 6.3, front + 0.15);
    scene.add(sign);

    // Ein einziges Hindernis: Nach dem Ausrücken bleibt das Tor zu
    addObstacle(-side, side, -side, front, h);
    const light = new THREE.PointLight("#ffe6c0", 60, 24, 1.4);
    light.position.set(0, 4.3, -3);
    scene.add(light);
  }

  // Rolltor: hängt an der Oberkante und wird beim Öffnen nach oben zusammengeschoben
  const gate = new THREE.Group();
  gate.position.set(0, HALL.top, HALL.front - 0.15);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(HALL.w * 2, HALL.top, 0.05),
    new THREE.MeshStandardMaterial({ color: "#dfe9f2", transparent: true, opacity: 0.35, depthWrite: false }));
  pane.position.y = -HALL.top / 2;
  const bars = [];
  for (let y = 0.25; y < HALL.top; y += 0.5) bars.push(box(HALL.w * 2, 0.08, 0.09, "#c4c8cc", 0, -y, 0));
  gate.add(pane, solid(bars));
  scene.add(gate);

  // Blöcke mit Gehweg
  const half = (BLOCK - ROAD) / 2;
  for (let i = 0; i < BLOCKS; i++) for (let j = 0; j < BLOCKS; j++) {
    const cx = (i - 1) * BLOCK, cz = (j - 1) * BLOCK, park = i === 0 && j === 2;
    block(cx - half, cx + half, 0, 0.05, cz - half, cz + half, park ? "#6d9150" : "#a39d98");
    if (i === 1 && j === 1) {
      addStation();
    } else if (park) {
      for (let n = 0; n < 14; n++) {
        const x = cx + (random() - 0.5) * 34, z = cz + (random() - 0.5) * 34;
        addTree(x, z, 1 + random() * 0.6);
        addObstacle(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 2);
      }
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addHouse(cx + sx * 9.5, cz + sz * 9.5, sx, sz);
    }
  }

  // Hecke als Stadtgrenze, dahinter Bäume
  const edge = CITY + ROAD / 2 + 1;
  for (const s of [-1, 1]) {
    block(s * (edge + 1) - 1, s * (edge + 1) + 1, 0, 1.6, -edge - 2, edge + 2, "#4c7038");
    block(-edge - 2, edge + 2, 0, 1.6, s * (edge + 1) - 1, s * (edge + 1) + 1, "#4c7038");
    addObstacle(Math.min(s * edge, s * (edge + 20)), Math.max(s * edge, s * (edge + 20)), -edge - 20, edge + 20, 2);
    addObstacle(-edge - 20, edge + 20, Math.min(s * edge, s * (edge + 20)), Math.max(s * edge, s * (edge + 20)), 2);
    for (let n = 0; n < 40; n++) {
      const along = (random() - 0.5) * 2 * (edge + 20), out = s * (edge + 6 + random() * 25);
      if (n % 2) addTree(along, out, 1.6 + random()); else addTree(out, along, 1.6 + random());
    }
  }

  // Mittelstreifen
  for (let i = 0; i <= BLOCKS; i++) {
    const road = -CITY + i * BLOCK;
    for (let j = 0; j < BLOCKS; j++) for (let o = -18; o <= 18; o += 6) {
      const along = -CITY + (j + 0.5) * BLOCK + o;
      parts.push(box(0.2, 0.02, 2.6, "#d9d7d0", road, 0.02, along), box(2.6, 0.02, 0.2, "#d9d7d0", along, 0.02, road));
    }
  }
  scene.add(solid(parts));

  // Wiese und Asphalt
  for (const [size, color, y] of [[1200, "#4d6b45", -0.1], [CITY * 2 + ROAD, "#4a4d57", 0]]) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = y;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  // Fenster: ein Mesh mit vielen Kopien, manche sind beleuchtet
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 1.9), new THREE.MeshBasicMaterial(), windows.length);
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  windows.forEach((w, n) => {
    dummy.position.set(w.x, w.y, w.z);
    dummy.rotation.y = Math.atan2(w.nx, w.nz);
    dummy.updateMatrix();
    panes.setMatrixAt(n, dummy.matrix);
    panes.setColorAt(n, color.set(random() < 0.3 ? "#ffd98a" : "#33415c"));
  });
  panes.frustumCulled = false;
  scene.add(panes);

  return {
    walls, boxes,
    // Liegt der Punkt in einem Haus oder einem anderen Hindernis?
    isInside: (x, y, z) => boxes.some((b) => y < b.h && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1),
    // 0 = zu, 1 = offen
    setGate: (open) => { gate.scale.y = Math.max(0.04, 1 - open); },
  };
}
