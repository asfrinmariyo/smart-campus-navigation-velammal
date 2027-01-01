import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeStudent } from './StudentAvatar.js';

// Session-only local files. No model is uploaded to a server.
const models = { boy: '/models/boy.glb', girl: '/models/girl.glb' };
export function setAvatarFile(slot, file) {
  if (!['boy','girl'].includes(slot) || !file) return;
  models[slot] = file;
}
export function hasAvatar(slot) { return !!models[slot]; }
export function createAvatar(slot='boy') {
  const root = new T.Group();
  const fallback = makeStudent(); root.add(fallback.root);
  let disposed = false, mixer = null, model = null, actions = {}, active = null;
  const file = models[slot];
  if (file) (typeof file === 'string' ? fetch(import.meta.env.BASE_URL.replace(/\/$/,'') + file).then(r=>{if(!r.ok)throw new Error('Model download failed');return r.arrayBuffer();}) : file.arrayBuffer()).then(data => {
    if (disposed) return;
    new GLTFLoader().parse(data, '', gltf => {
      const obj = gltf.scene;
      if (disposed) { clean(obj); return; }
      // Normalize height, center horizontally, place feet at ground level.
      const bounds = new T.Box3().setFromObject(obj), size = bounds.getSize(new T.Vector3());
      if (!Number.isFinite(size.y) || size.y < 0.001) { clean(obj); return; }
      const center = bounds.getCenter(new T.Vector3());
      const scale = 1.75 / size.y;
      const wrapper = new T.Group(); wrapper.scale.setScalar(scale);
      wrapper.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
      wrapper.add(obj); const facing = new T.Group(); facing.rotation.y = Math.PI; facing.add(wrapper); root.add(facing); model = wrapper;
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      mixer = new T.AnimationMixer(obj);
      const clips = gltf.animations || [];
      const idle = clips.find(c=>/idle|stand|breath/i.test(c.name));
      const walk = clips.find(c=>/walk/i.test(c.name));
      if (idle) actions.idle=mixer.clipAction(idle);
      if (walk) actions.walk=mixer.clipAction(walk);
      if (actions.idle) { actions.idle.play(); active=actions.idle; } else if(actions.walk) { actions.walk.play(); actions.walk.paused=true; active=actions.walk; }
      fallback.root.visible=false;
    }, undefined, err => console.warn('Avatar GLB could not be loaded', err));
  }).catch(err=>console.warn('Avatar file could not be read',err));
  let last = null;
  return {root, animate(t,moving){
    if (!model) { fallback.animate(t,moving); return; }
    const dt=last===null?0:Math.min(.1,Math.max(0,t-last)); last=t;
    const next=moving?(actions.walk||actions.idle):actions.idle;
    if(next && next!==active){ if(active)active.fadeOut(.2);next.reset().fadeIn(.2).play();active=next; }
    if (!actions.idle && actions.walk) actions.walk.paused = !moving;
    mixer?.update(dt);
  }, dispose(){disposed=true; fallback.dispose(); if(mixer){mixer.stopAllAction();mixer.uncacheRoot(model.children[0]);} if(model)clean(model); }};
}
function clean(obj){ const gs=new Set(),ms=new Set(),ts=new Set();obj.traverse(o=>{if(o.geometry)gs.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose()); }
