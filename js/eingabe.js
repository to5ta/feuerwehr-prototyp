// Eingabe: Pfeiltasten oder WASD und Leertaste.
// Die Touch-Knöpfe aus index.html (data-key) wirken wie gedrückte Tasten.
const Input = (() => {
  const KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space"];
  const down = new Set();

  addEventListener("keydown", (e) => {
    if (!KEYS.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // sonst würde die Seite scrollen
    down.add(e.code);
  });
  addEventListener("keyup", (e) => down.delete(e.code));
  addEventListener("blur", () => down.clear());

  for (const button of document.querySelectorAll("[data-key]")) {
    const release = () => down.delete(button.dataset.key);
    button.addEventListener("pointerdown", () => down.add(button.dataset.key));
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  const pressed = (...codes) => (codes.some((code) => down.has(code)) ? 1 : 0);
  return {
    // x: rechts = 1, links = -1; y: vor/hoch = 1, zurück/runter = -1
    read: () => ({
      x: pressed("ArrowRight", "KeyD") - pressed("ArrowLeft", "KeyA"),
      y: pressed("ArrowUp", "KeyW") - pressed("ArrowDown", "KeyS"),
      action: pressed("Space") === 1,
    }),
  };
})();
