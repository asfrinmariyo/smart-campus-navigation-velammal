import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import Assistant from "./Assistant.jsx";
import BuildingInterior from "./BuildingInterior.jsx";
import { createAvatar } from "./AvatarModels.js";
import { createCrowd } from "./Crowd.js";
import { PLACES } from "./campusData.js";
import { buildGraph, aStar, length, directions } from "./path.js";
import { buildCampus } from "./scene.js";
import "./campus3d.css";

// Fog thins with height, so distant ground softens while rooftops stay clear
THREE.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\nvarying float vFogDepth; varying float vFogY;\n#endif";
THREE.ShaderChunk.fog_vertex = "#ifdef USE_FOG\nvFogDepth = -mvPosition.z; vFogY = (inverse(viewMatrix) * mvPosition).y;\n#endif";
THREE.ShaderChunk.fog_pars_fragment = "#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vFogDepth; varying float vFogY;\n#endif";
THREE.ShaderChunk.fog_fragment = "#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - 0.7 * clamp(vFogY / 40.0, 0.0, 1.0)));\n#endif";

export default function Campus3D() {
  const host = useRef(), api = useRef({});
  const [places, setPlaces] = useState(PLACES);
  const [from, setFrom] = useState("gate");
  const [to, setTo] = useState("");
  const [view, setView] = useState("3d");
  const [dark, setDark] = useState(false);
  const [floor, setFloor] = useState(0);
  const [open, setOpen] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { fetch("/api/campus").then((r) => r.json()).then((d) => Array.isArray(d) && setPlaces(d)).catch(() => {}); }, []);

  const [go, setGo] = useState(false);
  const [interior, setInterior] = useState(null);
  const [avatarSlot, setAvatarSlot] = useState("boy");
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [thirdPerson, setThirdPerson] = useState(true);
  const target = places.find((p) => p.id === to);
  const path = useMemo(() => {
    if (!go) return [];
    const start = places.find((p) => p.id === from);
    return start && target && from !== to ? aStar(buildGraph(), start.door, target.door) : [];
  }, [places, from, to, go]);
  const meters = length(path);

  useEffect(() => {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
    catch { setError("3D needs WebGL. Use the Street map tab."); return; }
    const el = host.current, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2000);
    const small = matchMedia("(max-width: 760px)").matches;
    scene.fog = new THREE.Fog(dark ? "#1b2447" : "#cfe2f2", 450, 1300);
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = dark ? 1.15 : 1;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // the scene is static
    el.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight("#dcefff", "#6b6a4a", dark ? 1.1 : 0.7));
    const sun = new THREE.DirectionalLight(dark ? "#8aa2ff" : "#ffedc9", dark ? 1.2 : 2.6);
    sun.position.set(190, 230, 140); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    Object.assign(sun.shadow.camera, { left: -340, right: 340, top: 300, bottom: -300, far: 900 });
    scene.add(sun);
    const meshes = buildCampus(scene, places, dark);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.15;
    const routeGroup = new THREE.Group(); scene.add(routeGroup);
    const avatar = createAvatar(avatarSlot); scene.add(avatar.root);
    const crowd = createCrowd(scene);
    Object.assign(api.current, { camera, controls, meshes, routeGroup, keys: {}, yaw: 0, avatar });

    const resize = () => { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(el); resize();
    const key = (e) => { if (document.querySelector(".interior-shell")) return; if (!/INPUT|SELECT/.test(e.target.tagName)) api.current.keys[e.key.toLowerCase()] = e.type === "keydown"; };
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
        if (a.eye) camera.position.copy(a.eye);
        const { x: px, z: pz } = camera.position;
        const step = ((k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0)) * dt * 12;
        camera.position.x -= Math.sin(a.yaw) * step; camera.position.z -= Math.cos(a.yaw) * step;
        if (a.follow && a.curve) {
          a.travel = Math.min(1, a.travel + dt * 12 / a.curveLength);
          const at = a.curve.getPointAt(a.travel), ahead = a.curve.getPointAt(Math.min(1, a.travel + 4 / a.curveLength));
          camera.position.set(at.x, 1.8, at.z);
          if (ahead.distanceTo(at) > 0.1) a.yaw = Math.atan2(at.x - ahead.x, at.z - ahead.z);
        } else {
          const hit = (x, z) => places.some((p) => !["sports", "two", "four", "gate"].includes(p.id) && Math.abs(x - p.position[0]) < p.w / 2 + 1 && Math.abs(z - p.position[1]) < p.d / 2 + 1);
          const { x, z } = camera.position;
          if (hit(x, z)) camera.position.set(px, 1.8, pz);
        }
        a.eye = camera.position.clone();
        camera.rotation.set(0, a.yaw, 0, "YXZ");
        // Camera position is the walking eye; keep a separate avatar at ground level.
        const moving = !!(k.w || k.s || k.arrowup || k.arrowdown || (a.follow && a.travel < 1));
        avatar.root.position.set(camera.position.x, 0, camera.position.z);
        avatar.root.rotation.y = a.yaw;
        avatar.root.visible = !!a.thirdPerson;
        avatar.animate(clock.elapsedTime, moving);
        if (a.thirdPerson) {
          const back = new THREE.Vector3(Math.sin(a.yaw)*6, 0.65, Math.cos(a.yaw)*6);
          const eye = camera.position.clone();
          let fraction = 1;
          for(let i=1;i<=16;i++){ const t=i/16, x=eye.x+back.x*t,z=eye.z+back.z*t;
            if(places.some(p=>!["sports","two","four","gate"].includes(p.id)&&Math.abs(x-p.position[0])<p.w/2+.5&&Math.abs(z-p.position[1])<p.d/2+.5)){fraction=(i-1)/16;break;}}
          camera.position.addScaledVector(back,fraction);
          camera.lookAt(eye.x - Math.sin(a.yaw)*0.7, 0.85, eye.z - Math.cos(a.yaw)*0.7);
        }
      } else {
        if (a.intro < 1) {
          a.intro = Math.min(1, a.intro + dt / 4);
          const t = 1 - (1 - a.intro) ** 3, angle = (1 - t) * 2.4;
          camera.position.set(Math.sin(angle) * (390 + 200 * (1 - t)), 300 + 200 * (1 - t), Math.cos(angle) * (390 + 200 * (1 - t)));
        }
        controls.update();
      }
      crowd.update(dt, a.eye, !!a.walking);
      if (a.pin) a.pin.position.y = a.pinY + Math.sin(clock.elapsedTime * 3) * 1.2;
      if (a.curve) { a.stripes.offset.x -= dt * 2; a.marker.position.copy(a.curve.getPointAt((clock.elapsedTime * 25 / a.curveLength) % 1)); }
      for (const group of scene.userData.details) group.visible = camera.position.distanceTo(group.parent.position) < 330; // level of detail
      renderer.render(scene, camera);
    });
    setReady(true);
    return () => {
      renderer.setAnimationLoop(null); crowd.dispose(); avatar.dispose(); scene.remove(avatar.root); observer.disconnect(); removeEventListener("keydown", key); removeEventListener("keyup", key);
      controls.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const k of ["map", "normalMap", "roughnessMap", "aoMap"]) o.material?.[k]?.dispose(); o.material?.dispose(); });
      scene.background?.dispose?.();
      renderer.dispose(); renderer.domElement.remove(); api.current = {};
    };
  }, [places, dark, avatarSlot, avatarRevision]);

  useEffect(() => {
    const a = api.current;
    if (!a.camera) return;
    a.eye = null; a.walking = view === "walk"; a.controls.enabled = !a.walking;
    a.controls.enableRotate = view !== "2d";
    if (a.walking) { a.camera.position.set(target && path.length ? path[0][0] : places[0].door[0], 1.8, path.length ? path[0][1] : places[0].door[1]); a.yaw = Math.PI; return; }
    if (a.intro === undefined) a.intro = view === "3d" && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
    else a.intro = 1;
    a.camera.position.set(0, view === "2d" ? 560 : 300, view === "2d" ? 0.1 : 390);
    a.controls.target.set(0, 0, 0);
  }, [view, places, dark]);

  useEffect(() => { api.current.thirdPerson = thirdPerson; }, [thirdPerson, view, places, dark, avatarSlot, avatarRevision]);

  useEffect(() => {
    const a = api.current;
    if (!a.routeGroup) return;
    a.routeGroup.clear(); a.curve = null;
    if (path.length < 2) return;
    const curve = new THREE.CurvePath();
    const points = path.map(([x, z]) => new THREE.Vector3(x, 0.8, z));
    points.slice(1).forEach((p, i) => curve.add(new THREE.LineCurve3(points[i], p)));
    const c = document.createElement("canvas"); c.width = 32; c.height = 4;
    const g = c.getContext("2d"); g.fillStyle = "#0066ff"; g.fillRect(0, 0, 32, 4); g.fillStyle = "#7fd4ff"; g.fillRect(0, 0, 12, 4);
    const stripes = new THREE.CanvasTexture(c); stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.x = curve.getLength() / 8; stripes.colorSpace = THREE.SRGBColorSpace;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 800, 1.2), new THREE.MeshBasicMaterial({ map: stripes }));
    const marker = new THREE.Mesh(new THREE.SphereGeometry(3), new THREE.MeshBasicMaterial({ color: "#0066ff" }));
    tube.scale.y = 0.2; tube.position.y = 0.35; // flat ribbon, so it never blocks the walking view
    a.routeGroup.add(tube, marker);
    a.stripes = stripes; a.travel = 0;
    Object.assign(a, { curve, marker, curveLength: curve.getLength() });
  }, [path, places, dark]);

  useEffect(() => {
    const a = api.current, group = a.meshes?.[to];
    if (!group) return;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(target.w + 3, target.h + 2, target.d + 3)), new THREE.LineBasicMaterial({ color: "#0066ff" }));
    edges.position.y = target.h / 2 + 1;
    const pin = new THREE.Mesh(new THREE.ConeGeometry(4, 9, 4), new THREE.MeshBasicMaterial({ color: "#e0115f" }));
    pin.rotation.x = Math.PI; a.pin = pin; a.pinY = target.h + 20; pin.position.y = a.pinY;
    group.add(edges, pin);
    return () => { group.remove(edges, pin); a.pin = null; };
  }, [to, places, dark]);

  const choose = (id) => { setTo(id); setFloor(0); };
  const reset = () => { setGo(false); setTo(""); setFrom("gate"); api.current.follow = false; };
  const hold = (k) => ({ onPointerDown: () => { api.current.follow = false; api.current.keys[k] = true; }, onPointerUp: () => { api.current.keys[k] = false; }, onPointerLeave: () => { api.current.keys[k] = false; } });
  const steps = path.length ? directions(path, target.name) : [];
  const speak = () => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(steps.join(" "))); };
  const options = places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);

  return (
    <div className={`c3 ${view === "walk" ? "walking" : ""} ${dark ? "dark" : ""} ${open ? "" : "closed"}`}>
      <aside>
        <h1>Velammal Engineering College</h1>
        <p>Surapet, Chennai. Layout traced from the campus map, not surveyed.</p>
        <label>🔎 Search places
          <input list="places" placeholder="Start typing a building…" onChange={(e) => { const p = places.find((x) => x.name.toLowerCase() === e.target.value.toLowerCase()); if (p) choose(p.id); }} />
          <datalist id="places">{places.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        </label>
        <section className="card"><h2>Student avatar</h2>
          <label>Character <select value={avatarSlot} onChange={e=>setAvatarSlot(e.target.value)}><option value="boy">Boy</option><option value="girl">Girl</option></select></label>
          <p>Both student models are included. Select a character before walking.</p>
        </section>
        {view === "walk" && <p>Move with W A S D or arrow keys. Drag to look. Buildings are solid.</p>}
        <Assistant places={places} onPick={(p) => choose(p.id)} />
        <label>Start<select value={from} onChange={(e) => setFrom(e.target.value)}>{options}</select></label>
        <label>Destination<select value={to} onChange={(e) => choose(e.target.value)}><option value="">Choose a place</option>{options}</select></label>
        <button onClick={() => { setGo(true); api.current.travel = 0; }} disabled={!target || from === to}>Navigate</button>{" "}
        <button onClick={reset}>Reset route</button>
        {target && (
          <section className="card">
            <h2>{target.name}</h2>
            {!target.open && target.floorsCount > 0 && <button onClick={() => setInterior(target)}>Explore sample interior</button>}
            <p>{target.description}{target.floorsCount ? ` Floors (unverified): ${target.floorsCount}.` : ""}</p>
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
        {view === "walk" && <div className="pad">
          <button {...hold("a")}>Turn left</button><button {...hold("w")}>Forward</button><button {...hold("s")}>Back</button><button {...hold("d")}>Turn right</button>
          {path.length > 0 && <button onClick={() => { api.current.follow = true; api.current.travel = 0; }}>Follow route</button>}
        </div>}
        <div className="float">
          <button aria-expanded={open} onClick={() => setOpen(!open)}>☰ Panel</button>
          {[["3d", "Orbit"], ["2d", "Top-down"], ["walk", "Walk mode"]].map(([id, text]) => <button key={id} className={view === id ? "on" : ""} onClick={() => setView(id)}>{text}</button>)}
          {view === "walk" && <button onClick={()=>setThirdPerson(!thirdPerson)}>{thirdPerson?"First person":"Third person"}</button>}
          <button onClick={() => setDark(!dark)}>{dark ? "Light mode" : "Dark mode"}</button>
          <button onClick={() => document.fullscreenElement ? document.exitFullscreen() : host.current.parentElement.requestFullscreen?.()}>Fullscreen</button>
        </div>
      </main>
      {interior && <BuildingInterior place={interior} avatarSlot={avatarSlot} onExit={() => setInterior(null)} />}
    </div>
  );
}
