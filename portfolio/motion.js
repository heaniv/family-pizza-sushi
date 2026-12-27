export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const tokens = getComputedStyle(document.documentElement);
function seconds(name) {
  return parseFloat(tokens.getPropertyValue("--" + name)) / 1000;
}

export const motion = {
  feedback: seconds("feedback"),
  layout: seconds("layout"),
  entrance: seconds("entrance"),
  hero: seconds("hero"),
};

export function revealHeading() {
  const media = gsap.matchMedia();
  media.add(
    "(prefers-reduced-motion: no-preference)",
    () => {
      gsap
        .timeline({ defaults: { duration: motion.entrance, ease: "power2.out" } })
        .from(".intro h1", { opacity: 0.3, y: 12 })
        .from(".intro .primary", { opacity: 0.78, y: 6 }, 0.04);
    },
    document.querySelector(".hero"),
  );
}

export function animate(element, keyframes, duration = motion.feedback, delay = 0) {
  if (reduced.matches) return;
  for (const previous of element.getAnimations()) {
    if (previous instanceof CSSAnimation || previous instanceof CSSTransition) continue;
    previous.cancel();
  }
  return element.animate(keyframes, {
    duration: duration * 1000,
    delay,
    easing: "ease-out",
    fill: "backwards",
  });
}

reduced.addEventListener("change", () => {
  if (reduced.matches) {
    for (const effect of document.getAnimations()) effect.finish();
  }
});

// Animate only explicit navigation. Wheel, touch and keyboard scrolling take over immediately.
export function smoothLinks() {
  let tween;
  function cancel() {
    tween?.kill();
    tween = null;
  }
  for (const event of ["wheel", "touchstart", "pointerdown", "keydown", "popstate"]) {
    window.addEventListener(event, cancel, { passive: true });
  }
  reduced.addEventListener("change", cancel);
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (
      !link ||
      reduced.matches ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button
    )
      return;
    const target = document.querySelector(link.hash);
    if (!target) return;
    event.preventDefault();
    cancel();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    const top = target.getBoundingClientRect().top + scrollY;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const end = Math.min(top - margin, document.documentElement.scrollHeight - innerHeight);
    const progress = { y: scrollY };
    tween = gsap.to(progress, {
      y: end,
      duration: Math.min(1.5, 0.76 + Math.abs(scrollY - end) / 2300),
      ease: "power2.inOut",
      onUpdate: () => window.scrollTo(0, progress.y),
      onComplete() {
        target.focus({ preventScroll: true });
        tween = null;
      },
    });
  });
}
