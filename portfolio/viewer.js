import { motion, reduced } from "./motion.js";

const canvas = document.createElement("canvas");
canvas.setAttribute("aria-hidden", "true");
let studio;
let active;
let pending;
let introPlayed = false;
let unavailable = false;
const visible = new Set();
const scenes = [...document.querySelectorAll(".viewer")];

function setup(viewer, scene) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const frame = viewer.querySelector(".frame");
  const controls = viewer.querySelector(".turn");
  const { pose, subjects, slice, draw } = scene;
  let sequence;
  let drag;

  function settle() {
    sequence?.progress(1).kill();
    sequence = null;
  }

  function resize() {
    const cap = innerWidth <= 760 ? 1.5 : 2;
    const ratio = Math.min(Math.max(1.25, devicePixelRatio), cap);
    scene.resize(frame.clientWidth, frame.clientHeight, ratio);
    draw();
  }

  function rotate(step) {
    settle();
    const target = step ? { angle: pose.angle + (step * Math.PI) / 5 } : { angle: 0, tilt: 0 };
    if (reduced.matches || !window.gsap) {
      Object.assign(pose, target);
      draw();
    } else {
      sequence = gsap
        .timeline({ onUpdate: draw })
        .to(pose, { ...target, duration: motion.layout, ease: "power2.out" });
    }
  }

  for (const button of controls.children) {
    button.addEventListener("click", () => rotate(Number(button.dataset.turn)), options);
  }
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      settle();
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY, angle: pose.angle, tilt: pose.tilt };
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || !event.isPrimary) return;
      pose.angle = drag.angle + ((event.clientX - drag.x) * 6) / frame.clientWidth;
      const dy = (event.clientY - drag.y) / frame.clientHeight;
      pose.tilt = Math.min(0.13, Math.max(-0.24, drag.tilt + dy));
      draw();
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      drag = null;
    },
    options,
  );
  reduced.addEventListener("change", settle, options);

  frame.append(canvas);
  resize();
  viewer.classList.add("interactive");
  controls.hidden = false;
  const observer = new ResizeObserver(resize);
  observer.observe(frame);
  if (!reduced.matches && window.gsap) {
    if (viewer.classList.contains("feature") && !introPlayed) {
      sequence = gsap.timeline({ onUpdate: draw, defaults: { ease: "power3.out" } });
      subjects.forEach((dish, index) => {
        sequence.from(
          dish.position,
          {
            y: dish.position.y + 0.24,
            x: dish.position.x + (index ? 0.3 : -0.16),
            duration: motion.hero,
          },
          index * 0.07,
        );
      });
      if (slice) {
        sequence
          .to(slice.position, { y: "+=.22", duration: 0.25 }, 0.19)
          .to(slice.position, { y: "-=.22", duration: 0.35, ease: "power2.inOut" }, 0.44);
      }
    } else if (viewer.closest("dialog")) {
      sequence = gsap
        .timeline({ onUpdate: draw })
        .from(pose, { zoom: 0.96, duration: motion.layout, ease: "power2.out" });
    }
  }
  if (viewer.classList.contains("feature")) introPlayed = true;

  return () => {
    sequence?.kill();
    observer.disconnect();
    events.abort();
    controls.hidden = true;
    viewer.classList.remove("interactive");
    canvas.remove();
  };
}

function select() {
  if (document.hidden || unavailable) return;
  if (document.querySelector("dialog[open]")) {
    return scenes.find((node) => node.closest("dialog") && visible.has(node));
  }
  return scenes.findLast((node) => !node.hidden && visible.has(node) && !node.closest("dialog"));
}

export async function refreshViewer() {
  const viewer = select();
  const view = viewer?.dataset.view;
  if (active?.viewer === viewer && active?.view === view && !pending) return;
  active?.dispose();
  active = null;
  pending = null;
  if (!viewer) return;
  const request = {};
  pending = request;
  try {
    if (!studio) {
      if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) {
        unavailable = true;
        return;
      }
      const { createStudio } = await import("./studio.js");
      studio ??= createStudio(canvas);
    }
    const scene = await studio.compose(view);
    if (request !== pending || viewer !== select()) return;
    active = { viewer, view, dispose: setup(viewer, scene) };
  } catch {
    // The local poster and all dish actions remain available.
    if (request === pending) canvas.remove();
  } finally {
    if (request === pending) pending = null;
  }
}

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  unavailable = true;
  refreshViewer();
});
canvas.addEventListener("webglcontextrestored", () => {
  unavailable = false;
  requestAnimationFrame(refreshViewer);
});
document.addEventListener("visibilitychange", refreshViewer);
if (window.IntersectionObserver && window.ResizeObserver) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    refreshViewer();
  });
  // Leave the first paint to the static page and matching poster.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const viewer of scenes) observer.observe(viewer);
    }),
  );
}
