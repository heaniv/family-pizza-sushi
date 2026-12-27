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
