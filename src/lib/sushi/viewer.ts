import { clamp, createRenderer } from "./renderer";

export async function startViewer(dialog: HTMLDialogElement, signal: AbortSignal) {
  const canvas = dialog.querySelector("canvas")!;
  const orbit = dialog.querySelector<HTMLButtonElement>("[data-orbit]")!;
  const reset = dialog.querySelector<HTMLButtonElement>("[data-reset]")!;
  const status = dialog.querySelector('[role="status"]')!;
  const renderer = createRenderer(canvas, signal);
  await renderer.load("base");

  const pointers = new Map<number, PointerEvent>();
  let angle = 0.105, zoom = 2.39, lift = 0;
  let rotating = false, phase = 0, lastTime = 0, frame = 0;

  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function draw(time: number) {
    frame = 0;
    if (rotating) {
      phase += Math.min(time - lastTime, 120) * Math.PI / 12500;
      angle = 0.5 - 0.5 * Math.cos(phase);
      lastTime = time;
      redraw();
    }
    renderer.draw(angle, lift, zoom, pointers.size > 0);
  }

  function setOrbit(on: boolean) {
    redraw();
    if (on === rotating) return;
    rotating = on;
    if (on) {
      phase = Math.acos(1 - 2 * angle);
      lastTime = performance.now();
    }
    orbit.setAttribute("aria-pressed", String(on));
    orbit.querySelector("span")!.textContent = on ? "Pause" : "Orbit";
  }

  function resetView() {
    angle = 0.105;
    zoom = 2.39;
    lift = 0;
    setOrbit(false);
  }

  function move(dx: number, dy: number, dz = 0) {
    angle = clamp(angle + dx, 0, 1);
    lift = clamp(lift + dy, -20, 37);
    zoom = clamp(zoom + dz, 1.55, 5.55);
    setOrbit(false);
  }

  function pinchDistance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }

  canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    setOrbit(false);
  };
  canvas.onpointermove = (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    const gap = pointers.size === 2 ? pinchDistance() : 0;
    pointers.set(event.pointerId, event);
    if (pointers.size === 2) {
      move(0, 0, (pinchDistance() - gap) * 5 / canvas.clientWidth);
    } else {
      move((event.clientX - prev.clientX) * 1.1 / canvas.clientWidth,
        (event.clientY - prev.clientY) * 65 / canvas.clientHeight);
    }
  };
  canvas.onlostpointercapture = (event) => {
    pointers.delete(event.pointerId);
    redraw();
  };
  canvas.onwheel = (event) => {
    event.preventDefault();
    move(0, 0, -event.deltaY * (event.deltaMode ? 0.085 : 0.0024));
  };
  canvas.onkeydown = (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowRight": move(0.018, 0); break;
      case "ArrowLeft": move(-0.018, 0); break;
      case "ArrowUp": move(0, 3); break;
      case "ArrowDown": move(0, -3); break;
      case "+": case "=": move(0, 0, 0.2); break;
      case "-": move(0, 0, -0.2); break;
      case "Home": resetView(); break;
      case " ": setOrbit(!rotating); break;
      default: return;
    }
    event.preventDefault();
  };
  canvas.ondblclick = resetView;
  reset.onclick = resetView;
  orbit.onclick = () => setOrbit(!rotating);
  window.addEventListener("resize", redraw, { signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    orbit.disabled = reset.disabled = true;
    status.textContent = "The 3D view was interrupted. Close and reopen to try again.";
  }, { signal });

  canvas.hidden = false;
  orbit.disabled = reset.disabled = false;
  status.textContent = "Drag to rotate · Scroll or pinch to zoom";
  redraw();
  try {
    await renderer.load("detail");
    redraw();
  } catch (error) {
    // The base portrait is still interactive if the second download fails.
    if (!signal.aborted) console.warn(error);
  }
}
