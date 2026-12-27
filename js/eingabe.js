// Eingabe: Pfeiltasten oder WASD und Leertaste.
// Mit dem Finger: ein Joystick zum Fahren und Zielen, dazu ein großer Knopf für Tor und Wasser.
const Input = (() => {
  const KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space"];
  const down = new Set();

  addEventListener("keydown", (e) => {
    if (!KEYS.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // sonst würde die Seite scrollen
    down.add(e.code);
  });
  addEventListener("keyup", (e) => down.delete(e.code));

  // --- Finger ------------------------------------------------------------------
  const stick = document.getElementById("stick"), knob = document.getElementById("knob");
  const button = document.getElementById("action");
  const SIDE = 52, UP = 78, DOWN = 58; // Wege des Knaufs beim Fahren in Pixeln
  const RADIUS = 54;                   // Weg des Knaufs beim Zielen
  const touch = { x: 0, y: 0, action: false };
  const fingers = new Map();           // pointerId -> Funktion, die beim Loslassen aufräumt
  let mode = "", stickFinger = null, centerX = 0, centerY = 0;

  function release(id) {
    fingers.get(id)?.();
    fingers.delete(id);
  }
  const releaseAll = () => [...fingers.keys()].forEach(release);

  // Kleine Ausschläge zählen nicht, danach steigt der Wert sanft bis 1
  function curve(value, dead) {
    const a = Math.min(1, Math.abs(value));
    return a < dead ? 0 : Math.sign(value) * ((a - dead) / (1 - dead)) ** 1.3;
  }

  function moveStick(e) {
    let dx = e.clientX - centerX, dy = e.clientY - centerY;
    if (mode === "drive") {
      // Längliches Feld: hoch = Gas, runter = Bremse und rückwärts, seitlich = lenken
      dx = Math.max(-SIDE, Math.min(SIDE, dx));
      dy = Math.max(-UP, Math.min(DOWN, dy));
      touch.x = curve(dx / SIDE, 0.12);
      // Gebremst wird erst, wenn der Daumen klar nach unten zieht
      const slack = 14 + Math.abs(dx) * 0.2;
      if (dy < -8) touch.y = Math.min(1, (-dy - 8) / (UP - 26));
      else if (dy > slack) touch.y = -Math.min(1, (dy - slack) / (DOWN - slack - 6));
      else touch.y = 0;
    } else {
      const distance = Math.hypot(dx, dy);
      if (distance > RADIUS) { dx *= RADIUS / distance; dy *= RADIUS / distance; }
      touch.x = curve(dx / RADIUS, 0.1);
      touch.y = curve(-dy / RADIUS, 0.1);
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  stick.addEventListener("pointerdown", (e) => {
    if (stickFinger !== null) return; // nur ein Finger am Joystick
    const r = knob.getBoundingClientRect();
    centerX = (r.left + r.right) / 2;
    centerY = (r.top + r.bottom) / 2;
    stickFinger = e.pointerId;
    fingers.set(e.pointerId, () => {
      stickFinger = null;
      touch.x = touch.y = 0;
      knob.style.transform = "";
    });
    moveStick(e);
  });
  button.addEventListener("pointerdown", (e) => {
    touch.action = true;
    button.classList.add("on");
    fingers.set(e.pointerId, () => {
      touch.action = false;
      button.classList.remove("on");
    });
  });
  addEventListener("pointermove", (e) => { if (e.pointerId === stickFinger) moveStick(e); });
  addEventListener("pointerup", (e) => release(e.pointerId));
  addEventListener("pointercancel", (e) => release(e.pointerId));
  addEventListener("resize", releaseAll); // Handy gedreht: Der Joystick steht jetzt woanders
  addEventListener("blur", () => { down.clear(); releaseAll(); });
  document.getElementById("touch").addEventListener("contextmenu", (e) => e.preventDefault());

  // Auf Handy und Tablet sofort zeigen, sonst bei der ersten Berührung
  const enable = () => document.body.classList.add("touch");
  if (matchMedia("(pointer: coarse)").matches) enable();
  addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") enable(); }, true);

  const pressed = (...codes) => (codes.some((code) => down.has(code)) ? 1 : 0);
  return {
    // x: rechts = 1, links = -1; y: vor/hoch = 1, zurück/runter = -1. Tasten gehen vor.
    read: () => ({
      x: pressed("ArrowRight", "KeyD") - pressed("ArrowLeft", "KeyA") || touch.x,
      y: pressed("ArrowUp", "KeyW") - pressed("ArrowDown", "KeyS") || touch.y,
      action: down.has("Space") || touch.action,
    }),
    // Bedienelemente wechseln. nextMode: "drive", "aim" oder "" (kein Joystick); text: Knopf oder ""
    show(nextMode, text) {
      if (nextMode === mode && text === button.textContent) return;
      releaseAll(); // nichts bleibt hängen
      mode = nextMode;
      stick.className = mode;
      stick.hidden = !mode;
      button.textContent = text;
      button.hidden = !text;
    },
    get touch() { return document.body.classList.contains("touch"); },
  };
})();
