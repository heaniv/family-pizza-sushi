import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const output = path.resolve("dist");
const html = fs.readFileSync(path.join(output, "index.html"), "utf8");

test("local page assets exist in the build output", () => {
  for (const match of html.matchAll(/(?:href|src)="([^#][^"]*)"/g)) {
    assert.ok(fs.existsSync(path.join(output, match[1])), match[1]);
  }
});

test("anchor targets and outbound links are valid", () => {
  const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), match[1]);
  }
  assert.ok(
    !/href="(?:#|javascript:)/.test(html.replace(/href="#([^"]+)"/g, "")),
  );
  for (const match of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(match[0], /rel="noopener noreferrer"/);
  }
});

test("portfolio cannot accept personal details or orders", async () => {
  assert.match(html, /Демо для портфоліо/);
  assert.doesNotMatch(
    html,
    /<form|<input|tel:|telegram.org|application\/ld\+json/i,
  );
  assert.deepEqual(fs.readdirSync(output).sort(), [
    "index.html",
    "menu.css",
    "menu.js",
  ]);
  for (const file of ["../api/orders.js", "../api/telegram/webhook.js"]) {
    const { default: endpoint } = await import(file);
    assert.equal(
      (
        await endpoint.fetch(
          new Request("https://example.org/", { method: "POST" }),
        )
      ).status,
      410,
    );
  }
});
