import { PATHS, ROADS } from "./campusData.js";
// Procedural campus: textures, sky and vegetation are generated here, so no downloads
import * as THREE from "three";

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const label = (text, scale = 14) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, map: canvasTexture(512, 80, (g) => {
    g.fillStyle = "#102a43dd"; g.fillRect(0, 0, 512, 80);
    g.fillStyle = "#fff"; g.font = "bold 34px sans-serif"; g.textAlign = "center"; g.fillText(text, 256, 52, 496);
  }) }));
  s.scale.set(scale, scale * 80 / 512, 1);
  return s;
};


let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// One pattern gives colour, normal, roughness and ambient-occlusion maps
function pbr(color, grain, draw, strength = 2) {
  const S = 256, height = document.createElement("canvas"); height.width = height.height = S;
  const h = height.getContext("2d"); h.fillStyle = "#ccc"; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) { const v = 204 + (rnd() - 0.5) * grain; h.fillStyle = `rgb(${v},${v},${v})`; h.fillRect(rnd() * S, rnd() * S, 2, 2); }
  draw?.(h);
  const src = h.getImageData(0, 0, S, S).data, at = (x, y) => src[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  const make = (pixel, srgb) => {
    const t = canvasTexture(S, S, (g) => {
      const img = g.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) img.data.set([...pixel(x, y), 255], (y * S + x) * 4);
      g.putImageData(img, 0, 0);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!srgb) t.colorSpace = THREE.NoColorSpace;
    return t;
  };
  const base = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const shade = make((x, y) => [0, 0, 0].map(() => 255 * (0.35 + 0.65 * at(x, y)) + 20));
  return {
    map: make((x, y) => base.map((c) => c * (0.35 + 0.8 * at(x, y))), true),
    normalMap: make((x, y) => { const n = new THREE.Vector3((at(x - 1, y) - at(x + 1, y)) * strength, (at(x, y + 1) - at(x, y - 1)) * strength, 1).normalize(); return [n.x, n.y, n.z].map((v) => (v + 1) * 127.5); }),
    roughnessMap: shade, aoMap: shade,
  };
}
const joints = (rows, cols, stagger) => (g) => {
  g.fillStyle = "#777";
  for (let r = 0; r < rows; r++) { g.fillRect(0, (r * 256) / rows, 256, 3); for (let c = 0; c < cols; c++) g.fillRect(((c + (stagger && r % 2) / 2) * 256) / cols, (r * 256) / rows, 3, 256 / rows); }
};

// Box whose texture repeats every `tile` metres instead of stretching
function tiled(w, h, d, tile) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]].forEach(([a, b], f) => { for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * a) / tile, (uv.getY(i) * b) / tile); });
  return geo;
}

// Sky gradient and clouds, used as both backdrop and reflection/lighting environment
function sky(night) {
  const t = canvasTexture(1024, 512, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 512);
    (night ? ["#02061a", "#101c45", "#27315c", "#15181f"] : ["#2f74c8", "#79b4ea", "#dcecf8", "#a9bd98"]).forEach((c, i) => s.addColorStop([0, 0.33, 0.5, 0.62][i], c));
    g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
    for (let c = 0; c < 45; c++) {
      const cx = 60 + rnd() * 900, cy = 90 + rnd() * 140;
      for (let i = 0; i < 25; i++) {
        const x = cx + (rnd() - 0.5) * 110, y = cy + (rnd() - 0.5) * 22, r = 8 + rnd() * 20;
        const p = g.createRadialGradient(x, y, 0, x, y, r);
        p.addColorStop(0, night ? "rgba(90,100,140,.08)" : "rgba(255,255,255,.28)"); p.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = p; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    if (night) for (let i = 0; i < 400; i++) { g.fillStyle = "#fff"; g.fillRect(rnd() * 1024, rnd() * 230, 1, 1); }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

export function buildCampus(scene, places, night) {
  seed = 7;
  scene.background = scene.environment = sky(night);
  scene.environmentIntensity = night ? 0.5 : 0.6;
  const textured = (set, extra) => new THREE.MeshStandardMaterial({ ...set, roughness: 1, ...extra });
  const plaster = pbr("#ffffff", 35, null, 1);
  const mats = {
    grass: textured(pbr("#6f9a45", 130)), asphalt: textured(pbr("#55585d", 110)),
    paving: textured(pbr("#c9c0b0", 40, joints(8, 8))), concrete: textured(pbr("#c4c0b8", 55, joints(2, 2))),
    brick: textured(pbr("#b9654a", 60, joints(12, 5, true), 3)),
    roof: textured(pbr("#a8533c", 45, joints(10, 8, true), 4)),
    glass: new THREE.MeshStandardMaterial({ color: "#5d87a6", metalness: 0.85, roughness: 0.08, emissive: "#ffc46b", emissiveIntensity: night ? 0.55 : 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#fff3c4", emissive: "#ffd76a", emissiveIntensity: night ? 3 : 0 }),
  };
  const mat = (k) => (mats[k] ||= k.startsWith("wall")
    ? textured(plaster, { color: k.slice(4) }) : new THREE.MeshStandardMaterial({ color: k, roughness: 0.75 }));
  const add = (geo, m, x, y, z, parent = scene, cast = true) => {
    const o = new THREE.Mesh(geo, typeof m === "string" ? mat(m) : m);
    o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o);
    return o;
  };
  // Repeated parts are collected, then drawn as one InstancedMesh per geometry, material and parent
  const batches = new Map(), dummy = new THREE.Object3D();
  const put = (geo, m, parent, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0) => {
    const key = geo.uuid + m + parent.uuid;
    if (!batches.has(key)) batches.set(key, { geo, m, parent, list: [] });
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, rz); dummy.updateMatrix();
    batches.get(key).list.push(dummy.matrix.clone());
  };
  const unit = new THREE.BoxGeometry(1, 1, 1), pole = new THREE.CylinderGeometry(1, 1, 1, 8), ball = new THREE.IcosahedronGeometry(1, 1);
  const box = (w, h, d, m, x, y, z, p = scene, ry = 0) => put(unit, m, p, x, y, z, w, h, d, ry);
  const cyl = (r, h, m, x, y, z, p = scene) => put(pole, m, p, x, y, z, r, h, r);

  // Soft contact shadows
  const blob = canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, "#000a"); r.addColorStop(1, "#0000"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  mats.contact = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  add(tiled(620, 1, 520, 24), "grass", 0, -0.5, 0, scene, false);
  const strip = (line, width, m, y, dashed) => line.slice(1).forEach(([x2, z2], i) => {
    const [x1, z1] = line[i], len = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(x2 - x1, z2 - z1);
    add(tiled(width, 0.1, len + width / 2, 6), m, (x1 + x2) / 2, y + i * 0.001, (z1 + z2) / 2, scene, false).rotation.y = turn;
    if (dashed) for (let d = 3; d < len; d += 8) box(0.3, 0.05, 3, "#f4f4e8", x1 + ((x2 - x1) * d) / len, y + 0.09, z1 + ((z2 - z1) * d) / len, scene, turn);
  });
  ROADS.forEach((l) => { strip(l, 17, "concrete", 0.03); strip(l, 14, "asphalt", 0.08, true); });
  PATHS.forEach((l) => { strip(l, 7, "concrete", 0.1); strip(l, 5.8, "paving", 0.14); });
  for (let x = -3; x <= 3; x += 1.5) { const [gx, gz] = places[0].position; box(0.7, 0.04, 5, "#ffffff", gx + x, 0.22, gz + 14); }

  const inside = (x, z, m) => places.some((p) => Math.abs(x - p.position[0]) < p.w / 2 + m && Math.abs(z - p.position[1]) < p.d / 2 + m);
  const nearLine = (x, z, extra = 0) => [...PATHS, ...ROADS].some((l, n) => l.slice(1).some(([bx, bz], i) => {
    const [ax, az] = l[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < (n < PATHS.length ? 4.5 : 10) + extra;
  }));

  // Vegetation: coconut palms, neem, gulmohar, bushes and grass tufts
  const frond = new THREE.ConeGeometry(0.7, 5, 4).rotateZ(-Math.PI / 2).translate(2.5, 0, 0).scale(1, 0.12, 1);
  const tuft = new THREE.ConeGeometry(0.25, 0.8, 4);
  const greens = ["#3f7a32", "#2f6530", "#558a36"];
  for (let x = -295; x < 295; x += 12.5) for (let z = -250; z < 250; z += 12.5) {
    const px = x + rnd() * 7, pz = z + rnd() * 7, k = rnd(), s = 0.75 + rnd() * 0.55, turn = rnd() * 6;
    for (let i = 0; i < 4; i++) { const gx = px + rnd() * 10 - 5, gz = pz + rnd() * 10 - 5; if (!inside(gx, gz, 1) && !nearLine(gx, gz)) put(tuft, greens[i % 3], scene, gx, 0.35, gz, 1, s, 1); }
    if (inside(px, pz, 5) || nearLine(px, pz, 1)) continue;
    put(flat, "contact", scene, px, 0.2, pz, 7 * s, 1, 7 * s);
    if (k < 0.25) {
      for (let i = 0; i < 5; i++) put(pole, "#8a6f52", scene, px + i * i * 0.05, 1 + i * 2 * s, pz, 0.38 - i * 0.03, 2.1 * s, 0.38 - i * 0.03, 0, -i * 0.04);
      for (let i = 0; i < 8; i++) put(frond, greens[i % 3], scene, px + 0.9, 9.4 * s, pz, s, s, s, turn + i * 0.8, i % 2 ? -0.35 : 0.1);
    } else if (k < 0.8) {
      const flame = k > 0.72;
      cyl(0.35 * s, 3.6 * s, "#5f432c", px, 1.8 * s, pz);
      for (let i = 0; i < 6; i++) put(ball, flame && i % 2 ? "#d2532b" : greens[(i + (k > 0.5)) % 3], scene,
        px + Math.cos(turn + i) * 1.5 * s, (4.2 + rnd() * 1.6) * s, pz + Math.sin(turn + i) * 1.5 * s, 1.7 * s, (flame ? 0.9 : 1.5) * s, 1.7 * s, rnd() * 6);
    } else for (let i = 0; i < 3; i++) put(ball, greens[i], scene, px + i * 1.2, 0.6 * s, pz + (i % 2), s, 0.8 * s, s);
  }

  // Streetlights and benches beside the walkways
  PATHS.forEach((l) => l.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = l[i], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, ry = Math.atan2(bx - ax, bz - az);
    for (let d = 10; d < len - 6; d += 28) {
      const x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
      if (!inside(x + nx * 3.8, z + nz * 3.8, 0.5)) { cyl(0.12, 6, "#2f363d", x + nx * 3.8, 3, z + nz * 3.8); put(ball, "lamp", scene, x + nx * 3.8, 6.1, z + nz * 3.8, 0.4, 0.3, 0.4); }
      if (!inside(x - nx * 3.9, z - nz * 3.9, 1)) {
        const sx = x - nx * 3.9, sz = z - nz * 3.9;
        box(0.7, 0.15, 2.4, "#8a5a32", sx, 0.6, sz, scene, ry); box(0.12, 0.7, 2.4, "#8a5a32", sx - nx * 0.35, 1.1, sz - nz * 0.35, scene, ry); box(0.5, 0.55, 2, "#30363c", sx, 0.3, sz, scene, ry);
      }
    }
  }));

  const meshes = {}, details = [];
  places.forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p.position[0], 0, p.position[1]); g.userData.id = p.id; scene.add(g); meshes[p.id] = g;
    const name = label(p.name, 30); name.position.y = p.h + (p.id === "gate" ? 10 : 8); g.add(name);
    const { w, d, h } = p;
    if (p.id === "gate") {
      for (const x of [-16, -8, 8, 16]) { add(tiled(4, 14, 6, 4), "wall#e3b44a", x, 7, 0, g); box(5, 1.2, 7, "concrete", x, 0.6, 0, g); for (const y of [4, 9, 13]) box(4.6, 0.4, 6.6, "#b5482f", x, y, 0, g); }
      for (let t = 0; t < 5; t++) {
        box(38 - t * 6, 2.4, 7 - t * 0.8, t % 2 ? "#b5482f" : "#e0b23c", 0, 15.2 + t * 2.4, 0, g);
        for (let x = -16 + t * 3; x <= 16 - t * 3; x += 2.5) { box(0.9, 1.6, 7.4 - t * 0.8, "#f3d574", x, 15.2 + t * 2.4, 0, g); put(ball, "#2f8f86", g, x, 16.6 + t * 2.4, 0, 0.5, 0.4, (7 - t * 0.8) / 1.9); }
      }
      for (const x of [-6, -2, 2, 6]) add(new THREE.ConeGeometry(0.8, 3, 8), "#ffd23f", x, 27.8, 0, g);
    } else if (p.id === "sports") {
      add(tiled(w, 0.2, d, 18), "grass", 0, 0.1, 0, g, false);
      for (const z of [-d / 2 + 3, 0, d / 2 - 3]) box(w - 6, 0.05, 0.5, "#ffffff", 0, 0.23, z, g);
      for (const x of [-w / 2 + 3, w / 2 - 3]) { box(0.5, 0.05, d - 6, "#ffffff", x, 0.23, 0, g); for (const z of [-5, 5]) cyl(0.15, 3, "#ffffff", x, 1.5, z, g); box(0.25, 0.25, 10, "#ffffff", x, 3, 0, g); }
      add(new THREE.TorusGeometry(16, 0.3, 4, 48), "#ffffff", 0, 0.2, 0, g, false).rotation.x = Math.PI / 2;
    } else if (p.id === "two" || p.id === "four") {
      add(tiled(w, 0.2, d, 6), "asphalt", 0, 0.12, 0, g, false);
      const car = p.id === "four";
      for (let x = -w / 2 + 4, n = 0; x < w / 2 - 3; x += car ? 5 : 2.6, n++) {
        box(0.2, 0.05, 10, "#ffffff", x - (car ? 2.5 : 1.3), 0.25, 0, g);
        if (n % 3 === 2) continue;
        const c = ["#c0392b", "#2d6cdf", "#eceff1", "#333a40"][n % 4];
        put(flat, "contact", g, x, 0.26, 0, car ? 4 : 1.5, 1, car ? 7 : 3);
        box(car ? 2.2 : 0.5, car ? 0.9 : 0.6, car ? 4.5 : 2, c, x, 0.9, 0, g);
        if (car) { box(2, 0.7, 2.4, "glass", x, 1.7, 0, g); box(2.05, 0.12, 2, c, x, 2.1, 0, g); }
        for (const z of [-1, 1]) for (const dx of car ? [-1.1, 1.1] : [0]) put(pole, "#15171a", g, x + dx, 0.5, z * (car ? 1.5 : 0.9), 0.48, 0.35, 0.48, 0, Math.PI / 2);
      }
    } else if (p.id === "temple") {
      add(tiled(w, 1, d, 4), "concrete", 0, 0.5, 0, g); add(tiled(w * 0.6, 6, d * 0.6, 4), "wall#efe3c4", 0, 4, 0, g);
      for (const x of [-0.25, 0, 0.25]) cyl(0.4, 5, "#e8ddc4", x * w, 3.5, d * 0.38, g);
      for (let t = 0; t < 4; t++) box(w * (0.65 - t * 0.12), 2, d * (0.65 - t * 0.12), t % 2 ? "#b5482f" : "#e0b23c", 0, 8 + t * 2, 0, g);
      add(new THREE.ConeGeometry(1, 3, 8), "#ffd23f", 0, 16.5, 0, g);
    } else {
      const front = p.door[1] > p.position[1] ? 1 : -1, z = (front * d) / 2;
      const fine = new THREE.Group(); g.add(fine); details.push(fine);
      const contact = add(flat, "contact", 0, 0.21, 0, g, false); contact.scale.set(w * 1.35, 1, d * 1.6);
      add(tiled(w, h, d, 6), "wall" + p.color, 0, h / 2, 0, g);
      add(tiled(w + 0.5, 1.2, d + 0.5, 3), "brick", 0, 0.6, 0, g);
      add(tiled(w + 1.6, 0.5, d + 1.6, 5), "roof", 0, h + 0.25, 0, g);
      for (const s of [-1, 1]) { box(w, 1.1, 0.35, "concrete", 0, h + 1, (s * d) / 2, g); box(0.35, 1.1, d, "concrete", (s * w) / 2, h + 1, 0, g); }
      add(tiled(8, 3, 6, 4), "wall" + p.color, w / 4 - (i % 3) * 4, h + 2, 0, g);
      for (const x of [-w / 4, w / 5]) cyl(1.2, 2, "#2b3036", x, h + 1.5, -z * 0.4, g);
      for (const s of [-1, 1]) for (let x = -w / 2; x <= w / 2 + 0.1; x += w / Math.round(w / 12)) box(0.7, h, 0.7, i % 2 ? "brick" : "concrete", x, h / 2, (s * d) / 2, g);
      for (let f = 0; f < p.floorsCount; f++) {
        const y = f * 4 + 2.3;
        for (const s of [-1, 1]) {
          box(w + 0.7, 0.3, 0.9, "concrete", 0, f * 4 + 4, (s * d) / 2, g);
          for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 4) {
            const wz = s * (d / 2 + 0.06);
            box(2.6, 2.4, 0.12, "#f4f1e8", x, y, wz, g); box(2.3, 2.1, 0.12, "glass", x, y, wz + s * 0.05, g);
            box(0.1, 2.1, 0.08, "#f4f1e8", x, y, wz + s * 0.13, fine); box(2.3, 0.1, 0.08, "#f4f1e8", x, y + 0.4, wz + s * 0.13, fine);
            box(2.9, 0.18, 0.5, "concrete", x, y - 1.3, wz + s * 0.2, fine);
          }
          for (let z2 = -d / 2 + 3; z2 <= d / 2 - 3; z2 += 4) box(0.15, 2.1, 2, "glass", s * (w / 2 + 0.06), y, z2, g);
        }
        if (f && f === p.floorsCount - 1) { box(w, 0.12, 0.12, "#3b4248", 0, f * 4 + 1.1, z + front * 0.8, fine); for (let x = -w / 2; x <= w / 2; x += 1.5) box(0.08, 1.1, 0.08, "#3b4248", x, f * 4 + 0.55, z + front * 0.8, fine); }
      }
      box(4.4, 3.6, 0.5, "#f4f1e8", 0, 1.8, z + front * 0.2, g); for (const x of [-1, 1]) box(1.8, 3.2, 0.5, "glass", x, 1.6, z + front * 0.3, g);
      add(tiled(11, 0.5, 4.5, 3), "concrete", 0, 4.3, z + front * 2.2, g);
      for (const x of [-4.5, 4.5]) { cyl(0.4, 4.2, "#f4efe2", x, 2.1, z + front * 3.9, g); box(0.1, 0.1, 3.5, "#3b4248", x, 1.4, z + front * 2.2, fine); cyl(0.07, 1.4, "#3b4248", x, 0.7, z + front * 3.5, fine); }
      for (let s = 0; s < 4; s++) add(tiled(10 - s * 0.4, 0.22, 3.4 - s * 0.7, 3), "concrete", 0, 0.11 + s * 0.22, z + front * (2.1 - s * 0.35), g);
      const board = label(p.name.toUpperCase(), 14); board.material.depthTest = true; board.position.set(0, 5.6, z + front * 1.2); g.add(board);
    }
  });

  for (const { geo, m, parent, list } of batches.values()) {
    const mesh = new THREE.InstancedMesh(geo, mat(m), list.length);
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = m !== "contact" && geo !== tuft; mesh.receiveShadow = m !== "contact";
    parent.add(mesh);
  }
  scene.userData.details = details;
  return meshes;
}
