import { PATHS, ROADS } from "./campusData.js";
// Procedural campus: no external models or textures, so it works offline
import * as THREE from "three";

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const noise = (base, dots, repeat) => {
  const t = canvasTexture(128, 128, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  return t;
};
export const label = (text, scale = 14) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, map: canvasTexture(512, 80, (g) => {
    g.fillStyle = "#102a43dd"; g.fillRect(0, 0, 512, 80);
    g.fillStyle = "#fff"; g.font = "bold 34px sans-serif"; g.textAlign = "center"; g.fillText(text, 256, 52, 496);
  }) }));
  s.scale.set(scale, scale * 80 / 512, 1);
  return s;
};

export function buildCampus(scene, places, night) {
  const mats = {};
  const mat = (color, extra) => extra ? new THREE.MeshStandardMaterial({ color, ...extra }) : (mats[color] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const add = (geo, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(geo, typeof m === "string" ? mat(m) : m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o);
    return o;
  };
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (w, h, d, m, x, y, z, p) => { const o = add(unit, m, x, y, z, p); o.scale.set(w, h, d); return o; };
  const cyl = (r, h, m, x, y, z, p) => add(new THREE.CylinderGeometry(r, r, h, 8), m, x, y, z, p);
  box(620, 1, 520, mat("#ffffff", { map: noise("#6a9c4a", ["#5b8a3d", "#7bac58"], [60, 50]) }), 0, -0.5, 0);

  const strip = (line, width, color, y, dashed) => line.slice(1).forEach(([x2, z2], i) => {
    const [x1, z1] = line[i], len = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(x2 - x1, z2 - z1);
    box(width, 0.1, len + width / 2, color, (x1 + x2) / 2, y, (z1 + z2) / 2).rotation.y = turn;
    if (dashed) for (let d = 3; d < len; d += 8) box(0.3, 0.05, 3, "#f4f4e8", x1 + (x2 - x1) * d / len, y + 0.08, z1 + (z2 - z1) * d / len).rotation.y = turn;
  });
  ROADS.forEach((l) => strip(l, 14, "#44484e", 0.06, true));
  PATHS.forEach((l) => { strip(l, 6, "#d6d0c4", 0.08); strip(l, 4, "#55585c", 0.12); });

  const inside = (x, z, m) => places.some((p) => Math.abs(x - p.position[0]) < p.w / 2 + m && Math.abs(z - p.position[1]) < p.d / 2 + m);
  const nearLine = (x, z) => [...PATHS, ...ROADS].some((l, n) => l.slice(1).some(([bx, bz], i) => {
    const [ax, az] = l[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < (n < PATHS.length ? 5 : 10);
  }));
  const spots = [];
  for (let x = -290; x < 290; x += 12) for (let z = -245; z < 245; z += 12) {
    const jx = x + ((x * 7 + z * 3) % 5), jz = z + ((x + z * 11) % 5);
    if (!inside(jx, jz, 5) && !nearLine(jx, jz)) spots.push([jx, jz]);
  }
  const dummy = new THREE.Object3D();
  const instances = (geo, color, y) => {
    const m = new THREE.InstancedMesh(geo, mat(color), spots.length);
    spots.forEach(([x, z], i) => { dummy.position.set(x, y, z); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.castShadow = true; scene.add(m);
  };
  instances(new THREE.CylinderGeometry(0.35, 0.45, 3, 6), "#6b4a2f", 1.5);
  instances(new THREE.IcosahedronGeometry(2.6, 1), "#2f6b34", 4.6);

  PATHS.forEach((l) => l.forEach(([x, z], i) => { if (i % 2) return;
    cyl(0.15, 6, "#333a40", x + 3.6, 3, z + 3.6);
    add(new THREE.SphereGeometry(0.5), mat("#fff3c4", { emissive: "#ffd76a", emissiveIntensity: night ? 2 : 0.1 }), x + 3.6, 6.2, z + 3.6);
    if (!inside(x - 4, z + 3.6, 1)) box(2.4, 0.6, 0.7, "#8a5a32", x - 4, 0.5, z + 3.6);
  }));

  const glass = mat("#5f93b8", { metalness: 0.6, roughness: 0.15, emissive: "#ffc766", emissiveIntensity: night ? 0.6 : 0 });
  const puff = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: night ? 0.06 : 0.75, fog: false });
  const ball = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 32; i++) {
    const c = add(ball, puff, -420 + Math.floor(i / 4) * 120 + (i % 4) * 18, 190 + (i % 3) * 7, -420 - (i % 2) * 70);
    c.scale.setScalar(16 + (i % 4) * 5); c.castShadow = c.receiveShadow = false;
  }
  const meshes = {};
  places.forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p.position[0], 0, p.position[1]); g.userData.id = p.id; scene.add(g); meshes[p.id] = g;
    const name = label(p.name, 30); name.position.y = p.h + (p.id === "gate" ? 10 : 8); g.add(name);
    const { w, d, h } = p;
    if (p.id === "gate") {
      for (const x of [-16, -8, 8, 16]) { box(4, 14, 6, "#d9a62e", x, 7, 0, g); box(5, 1, 7, "#b5482f", x, 1, 0, g); }
      for (let t = 0; t < 5; t++) { box(38 - t * 6, 2.4, 7 - t * 0.8, t % 2 ? "#b5482f" : "#e0b23c", 0, 15.2 + t * 2.4, 0, g); for (let x = -16 + t * 3; x <= 16 - t * 3; x += 4) box(1.4, 1.6, 7.4 - t * 0.8, "#f3d574", x, 15.2 + t * 2.4, 0, g); }
      for (const x of [-6, 0, 6]) add(new THREE.ConeGeometry(1, 3, 8), "#ffd23f", x, 27.5, 0, g);
    } else if (p.id === "sports") {
      box(w, 0.2, d, "#5aa446", 0, 0.1, 0, g);
      for (const z of [-d / 2 + 3, 0, d / 2 - 3]) box(w - 6, 0.05, 0.5, "#fff", 0, 0.23, z, g);
      for (const x of [-w / 2 + 3, w / 2 - 3]) box(0.5, 0.05, d - 6, "#fff", x, 0.23, 0, g);
      add(new THREE.TorusGeometry(16, 0.3, 4, 48), "#fff", 0, 0.2, 0, g).rotation.x = Math.PI / 2;
    } else if (p.id === "two" || p.id === "four") {
      box(w, 0.2, d, "#6b7077", 0, 0.1, 0, g);
      const car = p.id === "four";
      for (let x = -w / 2 + 4, n = 0; x < w / 2 - 3; x += car ? 5 : 2.6, n++) {
        box(0.2, 0.05, 10, "#fff", x - (car ? 2.5 : 1.3), 0.23, 0, g);
        if (n % 3 === 2) continue;
        const c = ["#c0392b", "#2d6cdf", "#eceff1", "#333a40"][n % 4];
        box(car ? 2.2 : 0.5, car ? 1 : 0.7, car ? 4.5 : 2, c, x, 0.9, 0, g);
        if (car) box(2, 0.8, 2.4, glass, x, 1.8, 0, g);
        for (const z of [-1, 1]) cyl(0.5, car ? 2.4 : 0.2, "#15171a", x, 0.5, z * (car ? 1.5 : 0.9), g).rotation.z = Math.PI / 2;
      }
    } else if (p.id === "temple") {
      box(w, 1, d, "#d8d0c0", 0, 0.5, 0, g); box(w * 0.6, 6, d * 0.6, "#efe3c4", 0, 4, 0, g);
      for (let t = 0; t < 4; t++) box(w * (0.65 - t * 0.12), 2, d * (0.65 - t * 0.12), t % 2 ? "#b5482f" : "#e0b23c", 0, 8 + t * 2, 0, g);
      add(new THREE.ConeGeometry(1, 3, 8), "#ffd23f", 0, 16.5, 0, g);
    } else {
      box(w, h, d, p.color, 0, h / 2, 0, g);
      box(w + 1.5, 0.6, d + 1.5, "#8f4335", 0, h + 0.3, 0, g);
      for (const z of [-d / 2, d / 2]) box(w, 1.2, 0.3, "#f4efe2", 0, h + 1.2, z, g);
      box(8, 3, 6, p.color, w / 4 - (i % 3) * 4, h + 2, 0, g);
      for (let f = 0; f < p.floorsCount; f++) for (const side of [-1, 1]) {
        box(w + 0.6, 0.3, 0.6, "#f8f4ea", 0, f * 4 + 4, side * d / 2, g);
        for (let x = -w / 2 + 4; x <= w / 2 - 4; x += 6) { box(3.2, 2.4, 0.2, "#f8f4ea", x, f * 4 + 2.1, side * (d / 2 + 0.05), g); box(2.7, 2, 0.2, glass, x, f * 4 + 2.1, side * (d / 2 + 0.15), g); }
      }
      const front = p.door[1] > p.position[1] ? 1 : -1, z = front * d / 2;
      box(4, 3.4, 0.6, "#5a3520", 0, 1.7, z + front * 0.2, g);
      box(10, 0.5, 4, "#eadfc8", 0, 4.2, z + front * 2, g);
      for (const x of [-4, 4]) cyl(0.4, 4, "#f4efe2", x, 2, z + front * 3.5, g);
      for (let s = 0; s < 3; s++) box(9 - s, 0.25, 3 - s * 0.8, "#a8a39a", 0, 0.12 + s * 0.25, z + front * (2 - s * 0.4), g);
      const board = label(p.name.toUpperCase(), 14); board.material.depthTest = true; board.position.set(0, 5.6, z + front * 1.2); g.add(board);
    }
  });
  return meshes;
}
