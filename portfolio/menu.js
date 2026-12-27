import { add, resetFeedback } from "./cart.js";
import { animate, motion, revealHeading, smoothLinks } from "./motion.js";
import { refreshViewer } from "./viewer.js";

const mobile = matchMedia("(max-width: 760px)");
const nav = document.querySelector("nav");
const toggle = document.querySelector("#nav-toggle");
const hero = document.querySelector(".feature");
const preview = document.querySelector("#preview");
const previewToggle = document.querySelector("#preview-toggle");
const dialog = document.querySelector("dialog");
const detail = dialog.querySelector(".viewer");
const detailAdd = dialog.querySelector(".add");
const cards = [...document.querySelectorAll("article")];
let opener;
let selected;

function setNav(open) {
  toggle.setAttribute("aria-expanded", open);
  nav.classList.toggle("open", open);
  if (open) nav.querySelector("a").focus();
}

toggle.addEventListener("click", () => setNav(!nav.classList.contains("open")));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setNav(false);
    toggle.focus();
  }
});
function dismissNav(event) {
  if (!nav.contains(event.target) && !toggle.contains(event.target)) setNav(false);
}
document.addEventListener("focusin", dismissNav);
document.addEventListener("pointerdown", dismissNav);
nav.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  setNav(false);
  if (link.hash === "#demo") document.querySelector("details").open = true;
  if (mobile.matches && link.hash === "#home") toggle.focus();
});

function choose(group, onSelect) {
  const buttons = [...group.children];
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      for (const option of buttons) option.setAttribute("aria-pressed", option === button);
      group.style.setProperty("--offset", index * 100 + "%");
      onSelect(button);
    });
  });
}

const descriptions = {
  hero: "Маргарита на темній тарілці, макі з авокадо та роли з лососем",
  margherita: "Піца Маргарита",
  rolls: "Макі з авокадо та роли з лососем",
};
function swap(viewer, view, alt = descriptions[view]) {
  const frame = viewer.querySelector(".frame");
  const poster = frame.querySelector("img");
  const wasVisible = !viewer.hidden && viewer.offsetWidth > 0;
  let previous;
  if (wasVisible && viewer.dataset.view !== view) {
    previous = poster.cloneNode();
    previous.className = "outgoing";
    previous.alt = "";
  }
  viewer.dataset.view = view;
  poster.alt = alt;
  poster.src = "posters/" + view + ".webp";
  refreshViewer();
  if (previous) {
    frame.append(previous);
    const fade = animate(previous, [{ opacity: 1 }, { opacity: 0 }], motion.layout);
    if (fade) fade.finished.finally(() => previous.remove());
    else previous.remove();
  }
}

function adaptHero() {
  setNav(false);
  const choice = hero.querySelector("[aria-pressed=true]").dataset.viewChoice;
  swap(hero, mobile.matches ? choice : "hero");
}
if (mobile.matches) {
  hero.dataset.view = "margherita";
  hero.querySelector("img").src = "posters/margherita.webp";
  hero.querySelector("img").alt = descriptions.margherita;
}
hero.querySelector("source").remove();
mobile.addEventListener("change", adaptHero);
choose(hero.querySelector(".switch"), (button) => swap(hero, button.dataset.viewChoice));

choose(document.querySelector(".filters"), (button) => {
  const filter = button.dataset.filter;
  let index = 0;
  for (const card of cards) {
    card.hidden = filter !== "all" && card.dataset.category !== filter;
    if (!card.hidden) {
      animate(
        card.querySelector("canvas, img"),
        [
          { opacity: 0.15, transform: "translateY(5px) scale(.97)" },
          { opacity: 1, transform: "none" },
        ],
        0.19,
        index++ * 14,
      );
    }
  }
  swap(preview, { all: "hero", pizza: "margherita", rolls: "rolls" }[filter]);
});
previewToggle.addEventListener("click", () => {
  if (preview.hidden) swap(preview, preview.dataset.view);
  preview.hidden = !preview.hidden;
  previewToggle.setAttribute("aria-expanded", !preview.hidden);
  refreshViewer();
});

function openDish(dish, button) {
  selected = dish;
  opener = button;
  dialog.querySelector("#dish-name").textContent = dish.name;
  dialog.querySelector("#ingredients").textContent = dish.ingredients;
  dialog.querySelector("strong").textContent = dish.price + " ₴";
  dialog.querySelector("a span").textContent =
    "(" + document.querySelector("#count").textContent + ")";
  dialog.querySelector("[role=status]").textContent = "";
  resetFeedback(detailAdd);
  swap(detail, dish.id, dish.name);
  dialog.showModal();
  dialog.scrollTop = 0;
  refreshViewer();
}

for (const card of cards) {
  const dish = {
    id: card.dataset.dish,
    name: card.querySelector("h3").textContent,
    ingredients: card.querySelector("p").textContent,
    price: parseInt(card.querySelector("strong").textContent, 10),
  };
  const button = card.querySelector(".add");
  button.setAttribute("aria-label", "Додати: " + dish.name + ", " + dish.price + " ₴");
  button.addEventListener("click", () => add(dish, button));
  card.addEventListener("click", (event) => {
    if (event.target.closest(".photo, h3")) openDish(dish, card.querySelector(".inspect"));
  });
}

detailAdd.addEventListener("click", () => add(selected, detailAdd));
dialog.querySelector(".close").addEventListener("click", () => dialog.close());
dialog.querySelector("a").addEventListener("click", () => {
  opener = null;
  dialog.close();
});
dialog.addEventListener("close", () => {
  refreshViewer();
  opener?.focus({ preventScroll: true });
});

document.body.classList.add("enhanced");
if (window.gsap) {
  revealHeading();
  smoothLinks();
}
