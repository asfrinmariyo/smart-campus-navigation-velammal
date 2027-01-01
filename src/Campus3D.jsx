import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import Assistant from "./Assistant.jsx";
import { PLACES } from "./campusData.js";
import { buildGraph, aStar, length, directions } from "./path.js";
import { buildCampus } from "./scene.js";
import "./campus3d.css";

export default function Campus3D() {
  const host = useRef(), api = useRef({});
  const [places, setPlaces] = useState(PLACES);
  const [from, setFrom] = useState("gate");
  const [to, setTo] = useState("");
  const [view, setView] = useState("3d");
  const [dark, setDark] = useState(true);
  const [floor, setFloor] = useState(0);
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { fetch("/api/campus").then((r) => r.json()).then((d) => Array.isArray(d) && setPlaces(d)).catch(() => {}); }, []);

  const target = places.find((p) => p.id === to);
  const path = useMemo(() => {
    const start = places.find((p) => p.id === from);
    return start && target && from !== to ? aStar(buildGraph(places), start.door, target.door) : [];
  }, [places, from, to]);
  const meters = length(path);

  useEffect(() => {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
    catch { setError("3D needs WebGL. Use the Street map tab."); return; }
    const el = host.current, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
    scene.background = new THREE.Color(dark ? "#0b1530" : "#a9d6f5");
    scene.fog = new THREE.Fog(scene.background, 250, 600);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight("#dcefff", "#5b6b45", dark ? 0.9 : 1.4));
    const sun = new THREE.DirectionalLight(dark ? "#8aa2ff" : "#fff1d0", dark ? 0.9 : 2.2);
    sun.position.set(70, 110, 60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, far: 320 });
    scene.add(sun);
    const meshes = buildCampus(scene, places, dark);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.15;
    const routeGroup = new THREE.Group(); scene.add(routeGroup);
    Object.assign(api.current, { camera, controls, meshes, routeGroup, keys: {}, yaw: 0 });

    const resize = () => { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(el); resize();
    const key = (e) => { if (!/INPUT|SELECT/.test(e.target.tagName)) api.current.keys[e.key.toLowerCase()] = e.type === "keydown"; };
    addEventListener("keydown", key); addEventListener("keyup", key);
    let dragX = null;
    let down = null;
    const ray = new THREE.Raycaster();
    renderer.domElement.onpointerdown = (e) => { dragX = e.clientX; down = [e.clientX, e.clientY]; api.current.intro = 1; };
    renderer.domElement.addEventListener("wheel", () => { api.current.intro = 1; });
    renderer.domElement.addEventListener("click", (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, camera);
      let o = ray.intersectObjects(Object.values(meshes), true).find((h) => h.object.isMesh)?.object;
      while (o && !o.userData.id) o = o.parent;
      if (o) { setTo(o.userData.id); setFloor(0); }
    });
    renderer.domElement.onpointermove = (e) => { if (dragX !== null) { api.current.yaw -= (e.clientX - dragX) * 0.005; dragX = e.clientX; } };
    renderer.domElement.onpointerup = renderer.domElement.onpointerleave = () => { dragX = null; };

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const a = api.current, dt = Math.min(clock.getDelta(), 0.05), k = a.keys;
      if (a.walking) {
        a.yaw += ((k.a || k.arrowleft ? 1 : 0) - (k.d || k.arrowright ? 1 : 0)) * dt * 1.8;
        const step = ((k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0)) * dt * 12;
        camera.position.x -= Math.sin(a.yaw) * step; camera.position.z -= Math.cos(a.yaw) * step;
        camera.rotation.set(0, a.yaw, 0, "YXZ");
      } else {
        if (a.intro < 1) {
          a.intro = Math.min(1, a.intro + dt / 4);
          const t = 1 - (1 - a.intro) ** 3, angle = (1 - t) * 2.4;
          camera.position.set(Math.sin(angle) * (160 + 110 * (1 - t)), 95 + 100 * (1 - t), Math.cos(angle) * (160 + 110 * (1 - t)));
        }
        controls.update();
      }
      if (a.pin) a.pin.position.y = a.pinY + Math.sin(clock.elapsedTime * 3) * 1.2;
      if (a.curve) a.marker.position.copy(a.curve.getPointAt((clock.elapsedTime * 14 / a.curveLength) % 1));
      renderer.render(scene, camera);
    });
    setReady(true);
    return () => {
      renderer.setAnimationLoop(null); observer.disconnect(); removeEventListener("keydown", key); removeEventListener("keyup", key);
      controls.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      renderer.dispose(); renderer.domElement.remove(); api.current = {};
    };
  }, [places, dark]);

  useEffect(() => {
    const a = api.current;
    if (!a.camera) return;
    a.walking = view === "walk"; a.controls.enabled = !a.walking;
    a.controls.enableRotate = view !== "2d";
    if (a.walking) { a.camera.position.set(0, 1.8, 72); a.yaw = 0; return; }
    if (a.intro === undefined) a.intro = view === "3d" && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
    else a.intro = 1;
    a.camera.position.set(0, view === "2d" ? 230 : 95, view === "2d" ? 0.1 : 160);
    a.controls.target.set(0, 0, 0);
  }, [view, places, dark]);

  useEffect(() => {
    const a = api.current;
    if (!a.routeGroup) return;
    a.routeGroup.clear(); a.curve = null;
    if (path.length < 2) return;
    const curve = new THREE.CurvePath();
    const points = path.map(([x, z]) => new THREE.Vector3(x, 0.8, z));
    points.slice(1).forEach((p, i) => curve.add(new THREE.LineCurve3(points[i], p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.6), new THREE.MeshBasicMaterial({ color: "#ff8a00" }));
    const marker = new THREE.Mesh(new THREE.SphereGeometry(1.6), new THREE.MeshBasicMaterial({ color: "#e0115f" }));
    a.routeGroup.add(tube, marker);
    Object.assign(a, { curve, marker, curveLength: curve.getLength() });
  }, [path, places, dark]);

  useEffect(() => {
    const a = api.current, group = a.meshes?.[to];
    if (!group) return;
    const height = target.open ? 1 : 3.8;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(22, height, 15), new THREE.MeshBasicMaterial({ color: "#ffd400", transparent: true, opacity: 0.35, depthWrite: false }));
    glow.position.set(0, target.open ? 0.5 : floor * 4 + 2, -1);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(22, target.open ? 1 : 13, 15)), new THREE.LineBasicMaterial({ color: "#00f0ff" }));
    edges.position.set(0, target.open ? 0.6 : 6.4, -1);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(2, 4.5, 4), new THREE.MeshBasicMaterial({ color: "#ff2fd0" }));
    pin.rotation.x = Math.PI; a.pin = pin; a.pinY = target.open ? 12 : 22; pin.position.y = a.pinY;
    group.add(glow, edges, pin);
    return () => { group.remove(glow, edges, pin); a.pin = null; };
  }, [to, floor, places, dark]);

  const choose = (id) => { setTo(id); setFloor(0); };
  const steps = path.length ? directions(path, target.name) : [];
  const speak = () => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(steps.join(" "))); };
  const options = places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);

  return (
    <div className={`c3 ${dark ? "dark" : ""} ${open ? "" : "closed"}`}>
      <aside>
        <h1>Velammal Engineering College</h1>
        <p>Surapet, Chennai. Demonstration model, not a surveyed layout.</p>
        <label>🔎 Search places
          <input list="places" placeholder="Start typing a department…" onChange={(e) => { const p = places.find((x) => x.name.toLowerCase() === e.target.value.toLowerCase()); if (p) choose(p.id); }} />
          <datalist id="places">{places.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        </label>
        {view === "walk" && <p>Move with W A S D or arrow keys. Drag to look. Walls are not solid.</p>}
        <Assistant places={places} onPick={(p) => choose(p.id)} />
        <label>Start<select value={from} onChange={(e) => setFrom(e.target.value)}>{options}</select></label>
        <label>Destination<select value={to} onChange={(e) => choose(e.target.value)}><option value="">Choose a place</option>{options}</select></label>
        {target && (
          <section className="card">
            <h2>{target.name}</h2>
            {steps.length > 0 && <>
              <p><b>{Math.round(meters)} m</b>, about {Math.max(1, Math.round(meters / 78))} min walking</p>
              <ol>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              <button onClick={speak}>Read directions aloud</button>
            </>}
            {target.floors.length > 0 && <>
              <label>Floor (sample)<select value={floor} onChange={(e) => setFloor(Number(e.target.value))}>{target.floors.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}</select></label>
              <p>Enter by the main door{floor ? `, take the stairs to ${target.floors[floor].name}` : ""}. Rooms: {target.floors[floor].rooms.join(", ")}.</p>
            </>}
          </section>
        )}
      </aside>
      <main>
        <div className="stage" ref={host}>{error}</div>
        {!ready && !error && <div className="loader" role="status">Building campus…</div>}
        <div className="float">
          <button aria-expanded={open} onClick={() => setOpen(!open)}>☰ Panel</button>
          {[["3d", "3D"], ["2d", "2D"], ["walk", "Walk"]].map(([id, text]) => <button key={id} className={view === id ? "on" : ""} onClick={() => setView(id)}>{text}</button>)}
          <button onClick={() => setDark(!dark)}>{dark ? "Light mode" : "Dark mode"}</button>
        </div>
      </main>
    </div>
  );
}
