import { motion, reduced } from "./motion.js";

const canvas = document.createElement("canvas");
canvas.setAttribute("aria-hidden", "true");
const buffer = document.createElement("canvas");
let studio;
async function getStudio() {
  if (!studio) {
    if (!buffer.getContext("webgl2", { alpha: true, antialias: true })) {
      unavailable = true;
      throw new Error("WebGL unavailable");
    }
    const { createStudio } = await import("./studio.js");
    studio ??= createStudio(buffer);
  }
  return studio;
}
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

  for (const button of controls?.children ?? []) {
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
  if (viewer.classList.contains("feature")) {
    canvas.tabIndex = 0;
    canvas.removeAttribute("aria-hidden");
    canvas.setAttribute(
      "aria-label",
      "Обертання страви стрілками вліво та вправо. Home — скинути поворот.",
    );
    canvas.addEventListener(
      "keydown",
      (event) => {
        const turns = { ArrowLeft: -1, ArrowRight: 1, Home: 0 };
        if (!Object.hasOwn(turns, event.key)) return;
        event.preventDefault();
        rotate(turns[event.key]);
      },
      options,
    );
    const hero = viewer.closest(".hero");
    function followScroll() {
      const bounds = hero.getBoundingClientRect();
      pose.scroll = reduced.matches ? 0 : Math.min(1, Math.max(0, -bounds.top / bounds.height));
      draw();
    }
    window.addEventListener("scroll", followScroll, { passive: true, ...options });
    reduced.addEventListener("change", followScroll, options);
    followScroll();
  }
  viewer.classList.add("interactive");
  if (controls) controls.hidden = false;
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
    if (controls) controls.hidden = true;
    canvas.removeAttribute("tabindex");
    canvas.removeAttribute("aria-label");
    canvas.setAttribute("aria-hidden", "true");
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
  scheduleCards();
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
    const engine = await getStudio();
    const scene = await engine.compose(view, canvas);
    if (request !== pending || viewer !== select()) return;
    active = { viewer, view, dispose: setup(viewer, scene) };
  } catch {
    // The local poster and all dish actions remain available.
    if (request === pending) canvas.remove();
  } finally {
    if (request === pending) pending = null;
  }
}

buffer.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  unavailable = true;
  refreshViewer();
});
buffer.addEventListener("webglcontextrestored", () => {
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

const spin = document.querySelector("#spin");
const cards = new Map();
let paused = false;
let frameId;
let lastFrame = 0;

function canRotate() {
  return (
    !paused &&
    !reduced.matches &&
    !unavailable &&
    !document.hidden &&
    !document.querySelector("dialog[open]")
  );
}

function scheduleCards() {
  if (unavailable || reduced.matches) {
    for (const card of cards.values()) card.canvas.remove();
  }
  spin.hidden =
    unavailable || reduced.matches || !Array.from(cards.values()).some((card) => card.scene);
  if (!canRotate() || !Array.from(cards.values()).some((card) => card.visible && card.scene)) {
    cancelAnimationFrame(frameId);
    frameId = null;
    lastFrame = 0;
    return;
  }
  frameId ??= requestAnimationFrame(rotateCards);
}

function rotateCards(time) {
  frameId = null;
  if (!canRotate()) {
    scheduleCards();
    return;
  }
  // Limit GPU work, and never catch up the time a dish spent offscreen.
  const elapsed = time - lastFrame;
  if (elapsed >= 32) {
    const delta = lastFrame ? Math.min(elapsed, 80) / 1000 : 0;
    lastFrame = time;
    for (const [photo, card] of cards) {
      if (!card.visible || !card.scene) continue;
      card.scene.pose.angle += (delta * Math.PI) / 20;
      card.scene.draw();
      if (!card.canvas.isConnected) photo.prepend(card.canvas);
    }
  }
  frameId = requestAnimationFrame(rotateCards);
}

function sizeCard(photo) {
  const { scene } = cards.get(photo);
  if (!scene || !photo.clientWidth) return;
  const width = Math.min(photo.clientWidth, photo.clientHeight * 1.25);
  const ratio = Math.min(512 / width, Math.max(1.2, devicePixelRatio));
  scene.resize(width, width * 0.8, ratio);
  if (paused && !unavailable) scene.draw();
}

async function loadCard(photo) {
  const card = cards.get(photo);
  if (card.scene || card.loading || !canRotate()) return;
  card.loading = true;
  try {
    const engine = await getStudio();
    card.scene = await engine.compose(photo.closest("article").dataset.dish, card.canvas);
    sizeCard(photo);
  } catch {
    card.canvas.remove();
  } finally {
    card.loading = false;
    scheduleCards();
  }
}

function resumeCards() {
  for (const [photo, card] of cards) {
    if (card.visible) loadCard(photo);
  }
  scheduleCards();
}

spin.addEventListener("click", () => {
  paused = !paused;
  const label = paused ? "Відновити обертання страв" : "Призупинити обертання страв";
  spin.setAttribute("aria-label", label);
  spin.title = label;
  spin.classList.toggle("paused", paused);
  resumeCards();
});
if (window.IntersectionObserver && window.ResizeObserver) {
  const sizes = new ResizeObserver((entries) => {
    for (const entry of entries) sizeCard(entry.target);
  });
  const visibility = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      cards.get(target).visible = isIntersecting;
      if (isIntersecting) loadCard(target);
    }
    scheduleCards();
  });
  for (const photo of document.querySelectorAll(".photo")) {
    const surface = document.createElement("canvas");
    surface.setAttribute("aria-hidden", "true");
    cards.set(photo, { canvas: surface, visible: false });
    sizes.observe(photo);
    visibility.observe(photo);
  }
  document.querySelector("dialog").addEventListener("close", resumeCards);
  document.addEventListener("visibilitychange", resumeCards);
  reduced.addEventListener("change", resumeCards);
  buffer.addEventListener("webglcontextrestored", resumeCards);
}
