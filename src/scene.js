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
  const add = (geo, material, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, typeof material === "string" ? mat(material) : material);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m);
    return m;
  };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const cyl = (r, h, m, x, y, z, p) => add(new THREE.CylinderGeometry(r, r, h, 10), m, x, y, z, p);

  box(230, 1, 200, mat("#ffffff", { map: noise("#5d8f45", ["#4d7c38", "#6fa052"], [30, 26]) }), 0, -0.5, 0);
  const asphalt = mat("#ffffff", { map: noise("#55585c", ["#45484c", "#686b6f"], [20, 2]) });
  for (const z of [40, 0, -40]) {
    box(184, 0.1, 7, asphalt, 0, 0.05, z);
    for (let x = -86; x < 90; x += 8) box(3, 0.02, 0.25, "#f4f4e8", x, 0.12, z);
    for (const side of [-4.5, 4.5]) box(184, 0.18, 2, "#b9ae9c", 0, 0.09, z + side);
    for (let x = -81; x <= 81; x += 27) {
      cyl(0.12, 5, "#333a40", x, 2.5, z + 5);
      add(new THREE.SphereGeometry(0.4), mat("#fff3c4", { emissive: "#ffd76a", emissiveIntensity: night ? 2 : 0.1 }), x, 5.1, z + 5);
      box(2.4, 0.2, 0.7, "#8a5a32", x + 4, 0.7, z + 6); box(2.4, 0.7, 0.15, "#8a5a32", x + 4, 1.1, z + 6.35);
    }
  }
  for (const [x, z, len] of [[0, 20, 122], [-88, 0, 82], [88, 0, 82]]) box(7, 0.12, len, "#55585c", x, 0.07, x ? z : 20);

  const tree = (x, z) => {
    cyl(0.3, 3, "#6b4a2f", x, 1.5, z);
    [[0, 4, 0, 1.9], [0.9, 3.5, 0.4, 1.3], [-0.8, 3.6, -0.3, 1.4]].forEach(([dx, y, dz, r]) => add(new THREE.IcosahedronGeometry(r, 1), "#2f6b34", x + dx, y, z + dz));
  };
  for (let x = -99; x <= 99; x += 11) { tree(x, -80); tree(x < 0 ? x - 4 : x + 4, 74); }
  for (let z = -68; z < 70; z += 12) { tree(-100, z); tree(100, z); }
  for (let z = 50; z <= 70; z += 9) for (const x of [-8, 8]) { tree(x, z); box(3, 0.5, 3, "#c94f6d", x * 1.8, 0.25, z); }

  const car = (x, z, color) => {
    box(2.2, 0.8, 4.2, color, x, 0.9, z); box(2, 0.7, 2.2, "#a9d3ea", x, 1.6, z - 0.2);
    for (const dx of [-1.1, 1.1]) for (const dz of [-1.4, 1.4]) cyl(0.45, 0.3, "#15171a", x + dx, 0.45, z + dz).rotation.z = Math.PI / 2;
  };

  // Entrance gate
  for (const x of [-7, 7]) { box(2.4, 8, 2.4, "#a4493d", x, 4, 80); box(3, 0.6, 3, "#eadfc8", x, 8.3, 80); }
  const sign = canvasTexture(1024, 100, (g) => {
    g.fillStyle = "#7b1e2b"; g.fillRect(0, 0, 1024, 100);
    g.fillStyle = "#ffe8a3"; g.font = "bold 52px serif"; g.textAlign = "center"; g.fillText("VELAMMAL ENGINEERING COLLEGE", 512, 68, 990);
  });
  box(17, 1.8, 0.8, mat("#ffffff", { map: sign }), 0, 9.4, 80);

  const env = new THREE.CubeTexture(Array.from({ length: 6 }, () => canvasTexture(64, 64, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 64); s.addColorStop(0, night ? "#1b1f5c" : "#4f9fe8"); s.addColorStop(0.6, night ? "#5b3fa8" : "#eaf6ff"); s.addColorStop(1, "#30402c");
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  }).image));
  env.colorSpace = THREE.SRGBColorSpace; env.needsUpdate = true;
  const glass = mat("#8fd8ff", { envMap: env, metalness: 0.9, roughness: 0.08, emissive: "#ffc766", emissiveIntensity: night ? 0.45 : 0 });
  for (const z of [40, 0, -40]) for (const x of [-9, 9]) for (let k = -3; k <= 3; k += 1.2) box(3, 0.02, 0.6, "#ffffff", x, 0.13, z + k);
  for (let i = 0; i < 260; i++) add(new THREE.SphereGeometry(0.28, 6, 4), ["#ff4d8d", "#ffd23f", "#b86bff"][i % 3], (i % 2 ? 1 : -1) * (11 + (i % 13) * 0.35), 0.3, 48 + (i * 7 % 23));
  for (let i = 0; i < 8; i++) {
    const x = 60 + i * 2.2;
    for (const dz of [-0.8, 0.8]) add(new THREE.TorusGeometry(0.5, 0.08, 6, 16), "#15171a", x, 0.6, 50 + dz).rotation.y = Math.PI / 2;
    box(0.12, 0.12, 1.6, "#00b8d9", x, 0.95, 50); box(0.3, 0.15, 0.5, "#222222", x, 1.3, 49.6); box(0.9, 0.1, 0.1, "#222222", x, 1.4, 50.7);
  }
  const puff = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: night ? 0.06 : 0.75, fog: false });
  for (let i = 0; i < 36; i++) add(new THREE.SphereGeometry(6 + (i % 4) * 2, 10, 8), puff, -190 + Math.floor(i / 4) * 47 + (i % 4) * 8, 75 + (i % 3) * 3, -170 - (i % 2) * 30).castShadow = false;
  if (night) {
    const stars = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 500 }, (_, i) => new THREE.Vector3(((i * 137) % 700) - 350, 60 + ((i * 71) % 220), ((i * 251) % 700) - 350)));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: "#ffffff", size: 2, sizeAttenuation: false, fog: false })));
  }
  const meshes = {};
  places.filter((p) => p.id !== "gate").forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p.position[0], 0, p.position[1]); g.userData.id = p.id; scene.add(g); meshes[p.id] = g;
    const name = label(p.name); name.position.y = p.open ? 6 : 16; g.add(name);
    if (p.id === "parking") {
      box(22, 0.1, 22, "#666a70", 0, 0.1, 0, g);
      for (let c = 0; c < 10; c++) car(p.position[0] - 8 + (c % 5) * 4, p.position[1] + (c < 5 ? -5 : 5), ["#c0392b", "#2d6cdf", "#eceff1", "#f2b134"][c % 4]);
      return;
    }
    if (p.id === "sports") {
      box(23, 0.1, 24, "#b9774a", 0, 0.1, 0, g); box(17, 0.05, 18, "#4f9a45", 0, 0.18, 0, g); box(17, 0.02, 0.2, "#fff", 0, 0.23, 0, g);
      for (const z of [-9, 9]) { for (const x of [-3, 3]) cyl(0.12, 2.4, "#fff", x, 1.2, z, g); box(6, 0.2, 0.2, "#fff", 0, 2.4, z, g); }
      return;
    }
    const wall = ["#e8d3ac", "#d9a58b", "#efe6d2", "#c9d3c0"][i % 4];
    const face = mat("#ffffff", { emissive: "#ffcc66", emissiveIntensity: night ? 0.5 : 0, map: canvasTexture(256, 192, (c) => {
      c.fillStyle = wall; c.fillRect(0, 0, 256, 192);
      for (let f = 0; f < 3; f++) for (let w = 0; w < 6; w++) {
        const x = 12 + w * 41, y = 12 + f * 62;
        c.fillStyle = "#f8f4ea"; c.fillRect(x - 3, y - 3, 30, 42);
        c.fillStyle = "#31536e"; c.fillRect(x, y, 24, 36);
        c.fillStyle = "#f8f4ea"; c.fillRect(x + 11, y, 2, 36);
      }
    }) });
    box(20, 12, 13, face, 0, 6, -1, g);
    box(21, 0.5, 14, "#8f4335", 0, 12.2, -1, g); box(6, 1.6, 5, wall, 4, 13.2, -3, g);
    for (const y of [4.1, 8.1]) { box(20.4, 0.25, 1.4, "#d8d0c0", 0, y, 6, g); box(20.4, 0.12, 0.12, "#444", 0, y + 1, 6.65, g); for (let x = -10; x <= 10; x += 2) box(0.1, 1, 0.1, "#444", x, y + 0.5, 6.65, g); }
    for (let f = 0; f < 3; f++) for (let w = 0; w < 6; w++) box(1.8, 2.1, 0.12, glass, -8.2 + w * 3.28, 10 - f * 3.9, 5.56, g);
    box(3, 3.4, 0.4, "#5a3520", 0, 1.9, 5.6, g); box(8, 0.5, 4, "#eadfc8", 0, 4.3, 7.4, g);
    for (const x of [-3.5, 3.5]) cyl(0.35, 4, "#f4efe2", x, 2.1, 9, g);
    for (let s = 0; s < 3; s++) box(8 - s, 0.22, 3 - s * 0.7, "#a8a39a", 0, 0.11 + s * 0.22, 8.4 - s * 0.35, g);
    box(2, 0.1, 9, "#b9ae9c", 0, 0.06, 13.5, g);
  });
  return meshes;
}
