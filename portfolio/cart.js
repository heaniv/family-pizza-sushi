import { animate } from "./motion.js";

const cart = new Map();
const items = document.querySelector("#items");
const count = document.querySelector("#count");
const clear = document.querySelector("#clear");
const total = document.querySelector("#total");
const dialog = document.querySelector("dialog");
const feedback = new WeakMap();

function update(message) {
  let amount = 0;
  let quantity = 0;
  for (const item of cart.values()) {
    amount += item.price * item.quantity;
    quantity += item.quantity;
  }
  clear.disabled = quantity === 0;
  document.querySelector("#empty").hidden = quantity > 0;
  total.hidden = !quantity;
  total.querySelector("strong").textContent = amount + " ₴";
  count.textContent = quantity;
  dialog.querySelector("a span").textContent = "(" + quantity + ")";
  const status = dialog.open
    ? dialog.querySelector("[role=status]")
    : document.querySelector("#status");
  status.textContent = message + ". У кошику: " + quantity + ". Разом: " + amount + " ₴.";
  animate(count, [
    { transform: "scale(1)" },
    { transform: "scale(1.24)" },
    { transform: "scale(1)" },
  ]);
}

function createItem(dish) {
  const row = document.querySelector("#row").content.firstElementChild.cloneNode(true);
  row.querySelector(".item-name").textContent = dish.name;
  const labels = {
    decrease: "Зменшити кількість",
    increase: "Збільшити кількість",
    remove: "Видалити",
  };
  for (const button of row.querySelectorAll("button")) {
    const action = button.dataset.action;
    button.setAttribute("aria-label", labels[action] + ": " + dish.name);
    button.addEventListener("click", () => {
      const current = cart.get(dish.id);
      change(
        current,
        action === "remove" ? 0 : current.quantity + (action === "increase" ? 1 : -1),
      );
    });
  }
  items.append(row);
  animate(row, [
    { opacity: 0, transform: "translateY(4px)" },
    { opacity: 1, transform: "none" },
  ]);
  const item = { ...dish, quantity: 0, row };
  cart.set(item.id, item);
  return item;
}

function removeRow(row) {
  row.inert = true;
  const fade = animate(row, [{ opacity: 1 }, { opacity: 0 }]);
  if (fade)
    fade.finished.then(
      () => row.remove(),
      () => row.remove(),
    );
  else row.remove();
}

function change(item, quantity) {
  const { row, id, name, price } = item;
  if (quantity > 0) {
    item.quantity = quantity;
    row.querySelector(".quantity").textContent = quantity;
    row.querySelector("strong").textContent = quantity * price + " ₴";
    update(name + " × " + quantity);
    return;
  }
  cart.delete(id);
  removeRow(row);
  update("Видалено: " + name);
  const next = items.querySelector("li:not([inert]) button") || document.querySelector("#empty a");
  next.focus({ preventScroll: true });
}

export function resetFeedback(button) {
  clearTimeout(feedback.get(button));
  button.classList.remove("done");
  button.querySelector("span").textContent = "Додати";
}

export function add(dish, button) {
  const item = cart.get(dish.id) || createItem(dish);
  change(item, item.quantity + 1);
  clearTimeout(feedback.get(button));
  button.querySelector("span").textContent = "Додано";
  button.classList.add("done");
  feedback.set(
    button,
    setTimeout(() => resetFeedback(button), 1050),
  );
}

clear.addEventListener("click", () => {
  for (const { row } of cart.values()) removeRow(row);
  cart.clear();
  update("Кошик очищено");
  document.querySelector("#empty a").focus({ preventScroll: true });
});
