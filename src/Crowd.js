
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PATHS } from './campusData.js';

// Outdoor ambient NPCs. Each follows a short, existing walkway segment.
const cast = [
  {file:'judge', greeting:'Hello! Welcome to campus.'},
  {file:'hiker', greeting:'Hi! How are you?'},
  {file:'guitarist', greeting:'Hey! Have a great day!'},
  {file:'teacher', greeting:'Hello! Welcome to the college.'}
];
function bubble(text) {
  const c=document.createElement('canvas'); c.width=512;c.height=112;
  const g=c.getContext('2d');g.fillStyle='#102a43ee';g.beginPath();
  g.roundRect(4,4,504,104,20);g.fill();g.fillStyle='white';g.font='bold 28px sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,56,480);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const material=new T.SpriteMaterial({map,depthTest:true,transparent:true});
  const s=new T.Sprite(material);s.scale.set(2.8,.6125,1);return s;
}
function release(root) {
  root.traverse(o=>{if(o.isMesh){o.geometry?.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(!m)return;for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();});}});
}
export function createCrowd(scene) {
  const group=new T.Group();scene.add(group);
  let disposed=false, started=false;
  const agents=[];
  const segments=[];
  for(const line of PATHS) for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(len>=25)segments.push({a,b,len});
  }
  const loader=new GLTFLoader();
  function start(){
    if(started||disposed||!segments.length)return;started=true;
    cast.forEach((person,i)=>{
      const seg=segments[Math.floor(i*segments.length/cast.length)];
      loader.load(import.meta.env.BASE_URL+'models/npc/'+person.file+'.glb', gltf=>{
        if(disposed){release(gltf.scene);return;}
        const obj=gltf.scene;
        const bounds=new T.Box3().setFromObject(obj), size=bounds.getSize(new T.Vector3()), center=bounds.getCenter(new T.Vector3());
        if(!Number.isFinite(size.y)||size.y<.001){release(obj);return;}
        const scale=1.75/size.y, wrapper=new T.Group(), root=new T.Group();
        wrapper.scale.setScalar(scale);wrapper.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
        wrapper.add(obj);root.add(wrapper);group.add(root);
        obj.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});
        const mixer=new T.AnimationMixer(obj), clips=gltf.animations||[];
        const walk=clips.find(c=>/walk/i.test(c.name))||clips[0];
        const action=walk?mixer.clipAction(walk):null;if(action)action.play();
        const label=bubble(person.greeting);label.position.y=2.25;root.add(label);label.visible=false;
        agents.push({root,obj,mixer,action,label,seg,phase:.18+i*.17,dir:1,pause:0,near:false,greet:0});
      },undefined,err=>console.warn('NPC model failed:',person.file,err));
    });
  }
  return {
    update(dt,player,enabled){
      group.visible=enabled;
      if(!enabled)return;
      start();
      for(const n of agents){
        const {a,b,len}=n.seg;
        if(n.greet>0 && n.near) { /* pause to greet */ }
        else if(n.pause>0)n.pause=Math.max(0,n.pause-dt);
        else {
          n.phase+=n.dir*1.35*dt/len;
          if(n.phase>=.92){n.phase=.92;n.dir=-1;n.pause=1.4;}
          if(n.phase<=.08){n.phase=.08;n.dir=1;n.pause=1.4;}
        }
        const x=a[0]+(b[0]-a[0])*n.phase,z=a[1]+(b[1]-a[1])*n.phase;
        n.root.position.set(x,0,z);
        // GLB characters face local +Z; turn toward the direction of travel.
        n.root.rotation.y=Math.atan2((b[0]-a[0])*n.dir,(b[1]-a[1])*n.dir);
        if(n.action)n.action.paused=n.pause>0;
        n.mixer.update(dt);
        const distance=player?Math.hypot(player.x-x,player.z-z):Infinity;
        const near=distance<6;
        if(near&&!n.near)n.greet=4;
        n.near=near;n.greet=Math.max(0,n.greet-dt);
        n.label.visible=near&&n.greet>0;
        if(n.label.visible && player){
          n.root.rotation.y=Math.atan2(player.x-x,player.z-z);
          if(n.action)n.action.paused=true;
        }
      }
    },
    dispose(){
      disposed=true;
      for(const n of agents){n.mixer.stopAllAction();n.mixer.uncacheRoot(n.obj);
        n.label.material.map.dispose();n.label.material.dispose();release(n.obj);}
      scene.remove(group);
    }
  };
}
