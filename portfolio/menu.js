const cart = new Map();
const items = document.querySelector("#items");
const clear = document.querySelector("#clear");

function render() {
  let total = 0;
  let count = 0;
  const lines = [];
  for (const [name, { quantity, price }] of cart) {
    total += quantity * price;
    count += quantity;
    lines.push(name + " × " + quantity);
  }
  document.querySelector("#count").textContent = count;
  clear.disabled = count === 0;
  items.textContent = count
    ? lines.join("\n") + "\n\nРазом: " + total + " ₴"
    : "Оберіть страву з меню.";
}

for (const row of document.querySelectorAll("article")) {
  const name = row.querySelector("h3").textContent;
  const button = row.querySelector("button");
  const price = Number.parseInt(button.textContent, 10);
  button.setAttribute("aria-label", "Додати: " + name + ", " + price + " ₴");
  button.addEventListener("click", () => {
    const quantity = (cart.get(name)?.quantity ?? 0) + 1;
    cart.set(name, { price, quantity });
    render();
  });
}

clear.addEventListener("click", () => {
  cart.clear();
  render();
});
