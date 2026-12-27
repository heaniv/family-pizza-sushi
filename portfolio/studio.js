import {
  WebGLRenderer,
  Scene,
  Group,
  OrthographicCamera,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  GLTFLoader,
} from "./vendor/three.js";

const loader = new GLTFLoader();
const assets = new Map();

async function model(name) {
  if (!assets.has(name)) {
    const source = loader.loadAsync("models/" + name + ".glb").then(({ scene }) => {
      scene.traverse((part) => {
        if (!part.isMesh) return;
        const { material } = part;
        if (part.geometry.attributes.uv && name !== "box" && !material.map) {
          throw new Error("Missing texture");
        }
        if (material.map) material.map.anisotropy = 4;
      });
      return scene;
    });
    assets.set(name, source);
    source.catch(() => assets.delete(name));
  }
  return (await assets.get(name)).clone();
}

// Soft contact shadows travel with the dishes, without a second render pass.
const shadows = new Map();
function shadow(kind, width, depth) {
  if (!shadows.has(kind)) {
    const pad = document.createElement("canvas");
    pad.width = pad.height = 512;
    const ctx = pad.getContext("2d");
    const round = kind === "plate" || kind === "roll";
    for (const [radius, blur, alpha] of [
      [167, 28, 0.28],
      [154, 9, 0.34],
      [148, 3, 0.46],
    ]) {
      ctx.fillStyle = "rgba(24,14,7," + alpha + ")";
      ctx.filter = "blur(" + blur + "px)";
      ctx.beginPath();
      ctx.roundRect(256 - radius, 256 - radius, radius * 2, radius * 2, round ? radius : 42);
      ctx.fill();
    }
    const material = new MeshBasicMaterial({
      map: new CanvasTexture(pad),
      transparent: true,
      depthWrite: false,
    });
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    shadows.set(kind, new Mesh(plane, material));
  }
  const mesh = shadows.get(kind).clone();
  mesh.scale.set(width * 1.56, 1, depth * 1.56);
  mesh.position.set(0.022 * width, -0.005, 0.044 * depth);
  return mesh;
}

function arrangeRolls(tray, variant) {
  const group = tray.getObjectByName("Rolls");
  for (const part of [...group.children]) {
    if (part.name === "Serving_tray") continue;
    if (variant !== "rolls" && !part.name.startsWith(variant)) {
      const match = group.getObjectByName(variant + "_" + part.name.split("_")[1]).clone();
      match.position.copy(part.position);
      match.rotation.y += 1.7;
      group.remove(part);
      group.add(match);
    }
    const shade = shadow("roll", 1, 1);
    shade.position.set(part.position.x + 0.02, 0.087, part.position.z + 0.025);
    group.add(shade);
  }
  tray.add(shadow("tray", 4.46, 2.44));
  tray.rotation.y = 0.32;
}

export function createStudio(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  const key = new DirectionalLight(0xfff6e8, 1.79);
  key.position.set(-4, 8, 3);
  const rim = new DirectionalLight(0xfff7f0, 1.12);
  rim.position.set(1, 4, -5);
  scene.add(new HemisphereLight(0xfffaff, 0xffe6dc, 1.21), key, rim);

  async function compose(view) {
    const both = view === "hero";
    const sushi = ["rolls", "maki", "salmon"].includes(view);
    const names = both ? ["margherita", "rolls"] : [sushi ? "rolls" : view];
    const parts = await Promise.all(names.map(model));
    const subjects = [];
    if (sushi || both) {
      const tray = parts.at(-1);
      const variant = { maki: "Maki", salmon: "Salmon" }[view] || "rolls";
      arrangeRolls(tray, variant);
      if (both) {
        tray.scale.setScalar(0.85);
        tray.position.set(1.02, 0.72, 2.49);
      }
    }
    if (view === "box") {
      parts[0].add(shadow("box", 3, 3));
      parts[0].rotation.y = -0.48;
    } else if (!sushi) {
      parts[0].add(shadow("plate", 4.84, 4.84));
      if (both) parts[0].position.set(-0.72, 0, -1.02);
    }
    for (const part of parts) {
      const pivot = new Group();
      pivot.position.copy(part.position);
      part.position.set(0, 0, 0);
      pivot.add(part);
      subjects.push(pivot);
    }
    const elev = both ? 0.81 : sushi ? 0.68 : view === "box" ? 0.53 : 0.86;
    const span = both ? 7.05 : sushi ? 5.8 : 5.66;
    const pose = { angle: 0, tilt: 0, zoom: 1 };

    function draw() {
      if (!subjects[0].parent) {
        scene.remove(...scene.children.filter((child) => child.isGroup));
        scene.add(...subjects);
      }
      for (const subject of subjects) subject.rotation.y = pose.angle;
      if (both) {
        const tray = subjects[1];
        const turn = Math.abs(Math.sin(0.32 + pose.angle));
        tray.scale.setScalar(1 - 0.18 * Math.max(0, turn - 0.32));
        tray.position.z = 2.49 - 0.35 * Math.max(0, turn - 0.32);
      }
      const center = both ? -0.04 : sushi ? 0.31 : 0.16;
      const pitch = elev + pose.tilt;
      camera.position.set(0, center + 12 * Math.sin(pitch), 12 * Math.cos(pitch));
      camera.lookAt(0, center, 0);
      const aspect = canvas.width / canvas.height;
      camera.right = span / 2;
      camera.left = -camera.right;
      camera.top = camera.right / aspect;
      camera.bottom = -camera.top;
      // Leave space for the back edge of the plate as the view approaches overhead.
      camera.zoom = both ? pose.zoom - Math.max(0, pose.tilt) * 0.52 : pose.zoom;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    function resize(width, height, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
    }
    return { subjects, pose, draw, resize, slice: parts[0].getObjectByName("Slice") };
  }
  return { compose };
}
