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

test("viewer meshes, textures, and fallback renders ship together", () => {
  for (const name of ["box", "margherita", "pepperoni", "rolls"]) {
    const bytes = fs.readFileSync(path.join(output, "models", name + ".glb"));
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const gltf = JSON.parse(
      bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
    );
    assert.ok(gltf.meshes.length > 0);
    for (const image of gltf.images ?? []) {
      assert.equal(image.uri, name + ".webp");
      assert.ok(fs.existsSync(path.join(output, "models", image.uri)));
    }
    const pivot = { box: "Lid_hinge", margherita: "Slice" }[name];
    if (pivot) assert.ok(gltf.nodes.some((node) => node.name === pivot));
  }
  for (const name of [
    "box",
    "hero",
    "margherita",
    "pepperoni",
    "rolls",
    "maki",
    "salmon",
  ]) {
    assert.ok(fs.existsSync(path.join(output, "posters", name + ".webp")));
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
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  const config = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
  const headers = config.headers.find(
    (rule) => rule.source === "/(.*)",
  ).headers;
  const header = (name) => headers.find((entry) => entry.key === name).value;
  assert.equal(header("X-Robots-Tag"), "noindex, nofollow");
  const csp = header("Content-Security-Policy");
  assert.ok(csp.includes("default-src 'none'"));
  assert.ok(csp.includes("frame-ancestors 'none'"));
  assert.ok(html.includes(csp.replace(" frame-ancestors 'none';", "")));
  assert.doesNotMatch(
    html,
    /<form|<input|tel:|telegram.org|application\/ld\+json/i,
  );
  assert.deepEqual(fs.readdirSync(output).sort(), [
    "cart.js",
    "fonts",
    "index.html",
    "mark.svg",
    "menu.css",
    "menu.js",
    "models",
    "motion.js",
    "posters",
    "studio.js",
    "vendor",
    "viewer.js",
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
