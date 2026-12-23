// Kleine Helfer, um Modelle aus einfachen Grundkörpern zu bauen.

// Ein Teil: Geometrie, Farbe und Lage (Position x, y, z und Drehung rx, ry, rz)
function part(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  return { geometry, color, matrix };
}
const box = (w, h, d, color, ...pose) => part(new THREE.BoxGeometry(w, h, d), color, ...pose);
const cyl = (rTop, rBottom, h, color, ...pose) => part(new THREE.CylinderGeometry(rTop, rBottom, h, 12), color, ...pose);

// Verschmilzt viele Teile zu einem einzigen Mesh. Das zeichnet der Browser viel schneller.
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
function solid(parts, material = PAINT) {
  const positions = [], normals = [], colors = [], color = new THREE.Color();
  for (const p of parts) {
    const g = (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(p.matrix);
    for (const v of g.attributes.position.array) positions.push(v);
    for (const v of g.attributes.normal.array) normals.push(v);
    color.set(p.color);
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Beschriftete Fläche, zum Beispiel für Schilder
function label(text, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.font = `bold ${canvas.height * 0.8}px Arial, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, canvas.width / 2, canvas.height * 0.54, canvas.width * 0.96);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true }));
}

// Zufallszahlen: rand für das Spiel, seeded für eine Stadt, die immer gleich aussieht
const rand = (min, max) => min + Math.random() * (max - min);
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// Winkel auf den Bereich -PI bis PI bringen
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
