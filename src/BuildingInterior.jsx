import React, { useEffect, useRef, useState } from "react";
import * as T from "three";
import "./interior.css";
import { createAvatar } from "./AvatarModels.js";

// Illustrative ground-floor layout, not a surveyed plan.
export default function BuildingInterior({ place, onExit, avatarSlot = "boy" }) {
  const host = useRef(null), movement = useRef({}), [room, setRoom] = useState("Entrance");
  const exit = useRef(onExit); exit.current = onExit;
  const mode = useRef("third"), [viewMode,setViewMode]=useState("third");
  const switchView=()=>{mode.current=mode.current==="third"?"first":"third";setViewMode(mode.current);};
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new T.WebGLRenderer({antialias:true}); }
    catch { setRoom("WebGL unavailable"); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    const scene = new T.Scene(); scene.background = new T.Color("#c6d9e4");
    const camera = new T.PerspectiveCamera(70, 1, 0.05, 120);
    const player = new T.Vector3(0,0,11);
    const avatar=createAvatar(avatarSlot); scene.add(avatar.root);
    camera.position.set(0,1.65,11);
    let yaw=0, pitch=0, drag=null, last=performance.now(), frame, zone="Entrance";
    const keys=movement.current, solids=[], resources=[];
    const material=(color,roughness=.75,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness}); resources.push(m); return m;};
    const wall=material("#e7e3d8"), trim=material("#536675"), floor=material("#c9c7bc",.38),
      wood=material("#a47650"), dark=material("#293640"), glass=material("#7393a4",.2,.45),
      white=material("#f3f2e9"), blue=material("#426c91"), screen=material("#244c68",.3,.2),
      green=material("#4c804b"), light=material("#fff0cb");
    light.emissive=new T.Color("#ffe7b4"); light.emissiveIntensity=1.2;
    const box=(x,y,z,w,h,d,m,solid=false)=>{
      const g=new T.BoxGeometry(w,h,d); resources.push(g);
      const o=new T.Mesh(g,m); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; scene.add(o);
      if(solid) solids.push({x,z,w,d}); return o;
    };
    const sign=(text,x,y,z,rot=0)=>{
      const c=document.createElement("canvas"); c.width=512;c.height=128;
      const ctx=c.getContext("2d");ctx.fillStyle="#173650";ctx.fillRect(0,0,512,128);
      ctx.fillStyle="#fff";ctx.font="bold 42px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,256,64,480);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;resources.push(tex);
      const m=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});resources.push(m);
      const g=new T.PlaneGeometry(2.8,.7);resources.push(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.y=rot;scene.add(o);
    };
    // Corridor runs north/south. Side rooms have open doorways.
    box(0,-.12,0,24,.24,28,floor);
    box(0,3.4,0,24,.2,28,white);
    box(-12,1.7,0,.2,3.4,28,wall,true);box(12,1.7,0,.2,3.4,28,wall,true);
    box(0,1.7,-14,24,3.4,.2,wall,true);
    // Entry wall with open central doorway.
    box(-6.7,1.7,14,10.6,3.4,.2,wall,true);box(6.7,1.7,14,10.6,3.4,.2,wall,true);
    box(0,3.05,14,2.8,.7,.2,trim);
    sign("EXIT",0,2.7,13.85,Math.PI);
    // Partition walls with open doorways at z = +/-7.
    for(const side of [-1,1]){
      const x=side*2.2;
      for(const [z,d] of [[-11,6],[0,10],[11,6]]) box(x,1.7,z,.18,3.4,d,wall,true);
      for(const z of [-7,7]) {
        box(x,2.95,z,.2,.9,2,trim);
        box(x,1.25,z-1,.25,2.5,.12,trim,true);box(x,1.25,z+1,.25,2.5,.12,trim,true);
      }
      box(side*7,1.7,0,9.6,3.4,.18,wall,true);
      for(const z of [-10,-4,4,10]){
        box(side*11.85,1.9,z,.12,1.6,2.5,trim);
        box(side*11.76,1.9,z,.08,1.4,2.25,glass);
      }
    }
    const isLibrary=/library/i.test(place.name), isCanteen=/canteen/i.test(place.name);
    const roomNames=isLibrary?["Reading room","Bookshelves","Study room","Reading lounge"]:isCanteen?["Dining hall","Food counter","Seating","Dining hall"]:["Classroom","Computer lab","Classroom","Study room"];
    let n=0;
    for(const side of [-1,1]) for(const z of [7,-7]){
      const x=side*7, name=roomNames[n++];
      sign(name,x,2.8,z+1.1,0);
      const shelves=isLibrary && name==="Bookshelves";
      if(shelves){
        for(let j=0;j<3;j++){
          const sx=x-2+j*2;box(sx,1.1,z,.75,2.2,4,wood,true);
          for(let k=0;k<4;k++) for(let b=0;b<6;b++) box(sx+.4,.35+k*.48,z-1.6+b*.55,.1,.35,.38,[blue,white,trim,wood][(b+k)%4]);
        }
      }else{
        box(x,2,z-3.5,4,1.5,.12,dark);box(x,2,z-3.4,3.7,1.2,.05,green);
        for(let row=0;row<3;row++) for(let col=0;col<2;col++){
          const dx=x-1.8+col*3.6,dz=z-1.7+row*1.7;
          box(dx,.78,dz,2,.13,.8,wood,true);
          for(const a of [-.8,.8]) box(dx+a,.38,dz,.09,.76,.6,dark);
          box(dx,.45,dz+.75,.65,.12,.6,blue,true);box(dx,.8,dz+1,.65,.65,.1,blue);
          if(name==="Computer lab"){box(dx,1.05,dz-.15,.8,.5,.1,screen);box(dx,.83,dz-.15,.2,.1,.2,dark);}
        }
      }
    }
    for(let z=-12;z<=12;z+=4){
      box(0,3.27,z,1.2,.08,.4,light);
      const l=new T.PointLight("#fff1d6",16,8,2);l.position.set(0,3,z);scene.add(l);
    }
    scene.add(new T.HemisphereLight("#e5f2ff","#a49b88",1.5));
    const sun=new T.DirectionalLight("#fff0dc",1.4);sun.position.set(8,15,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;scene.add(sun);
    const resize=()=>{renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/Math.max(1,el.clientHeight);camera.updateProjectionMatrix();};
    const obs=new ResizeObserver(resize);obs.observe(el);resize();
    const key=(e)=>{const k=e.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","e","escape"].includes(k)){e.preventDefault();keys[k]=e.type==="keydown";if(e.type==="keydown"&&!e.repeat&&(k==="escape"||(k==="e"&&Math.abs(player.x)<1.8&&player.z>11)))exit.current();}};
    const blur=()=>{Object.keys(keys).forEach(k=>keys[k]=false);drag=null;};
    const down=e=>{drag=[e.clientX,e.clientY];renderer.domElement.setPointerCapture(e.pointerId);};
    const move=e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.003;pitch=Math.max(-1.1,Math.min(1.1,pitch-(e.clientY-drag[1])*.003));drag=[e.clientX,e.clientY];};
    const up=()=>{drag=null;};
    window.addEventListener("keydown",key);window.addEventListener("keyup",key);window.addEventListener("blur",blur);
    const canvas=renderer.domElement;canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);
    const hit=(x,z)=>x<-11.65||x>11.65||z<-13.65||z>13.65||solids.some(b=>Math.abs(x-b.x)<b.w/2+.24&&Math.abs(z-b.z)<b.d/2+.24);
    const loop=(now)=>{
      const dt=Math.min(.05,(now-last)/1000);last=now;
      let f=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0),s=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
      const norm=Math.hypot(f,s)||1;f/=norm;s/=norm;
      const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*3*dt,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*3*dt;
      if(!hit(player.x+dx,player.z))player.x+=dx;
      if(!hit(player.x,player.z+dz))player.z+=dz;
      const moving=!!(f||s);
      avatar.root.position.copy(player);
      avatar.root.rotation.y=moving?Math.atan2(-dx,-dz):yaw;
      avatar.animate(now/1000,moving);
      avatar.root.visible=mode.current==="third";
      const look=new T.Vector3(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,"YXZ"));
      const eye=player.clone().add(new T.Vector3(0,1.65,0));
      if(mode.current==="first") camera.position.copy(eye);
      else {
        const back=new T.Vector3(Math.sin(yaw)*4.5,.65,Math.cos(yaw)*4.5);
        // Sample the camera boom against the same walls and furniture as the player.
        let fraction=1;
        for(let i=1;i<=20;i++){const t=i/20; if(hit(eye.x+back.x*t,eye.z+back.z*t)){fraction=Math.max(0,(i-1)/20);break;}}
        camera.position.copy(eye).addScaledVector(back,fraction);
      }
      if(mode.current==="first") camera.rotation.set(pitch,yaw,0,"YXZ");
      else camera.lookAt(eye.clone().addScaledVector(look,1.5).add(new T.Vector3(0,-.65,0)));
      const x=player.x,z=player.z;
      const next=Math.abs(x)<2.2?(z>9?"Entrance":"Main corridor"):roomNames[(x<0?0:2)+(z>0?0:1)];
      if(next!==zone){zone=next;setRoom(next);}
      renderer.render(scene,camera);frame=requestAnimationFrame(loop);
    };frame=requestAnimationFrame(loop);
    return()=>{cancelAnimationFrame(frame);obs.disconnect();window.removeEventListener("keydown",key);window.removeEventListener("keyup",key);window.removeEventListener("blur",blur);
      canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);
      avatar.dispose();resources.forEach(r=>r.dispose());renderer.dispose();canvas.remove();};
  },[place.id, avatarSlot]);
  return <div className="interior-shell" role="dialog" aria-label={`${place.name} interior`}>
    <div className="interior-stage" ref={host}/>
    <div className="interior-info"><strong>{place.name} · {room}</strong><span>Sample ground floor · WASD / arrows to walk · drag to look</span></div>
    <button className="interior-exit" onClick={onExit}>Exit building</button>
    <button className="interior-view" onClick={switchView}>{viewMode==="third"?"Switch to first person":"Switch to third person"}</button>
    <div className="interior-pad">{[["a","Left"],["w","Forward"],["s","Back"],["d","Right"]].map(([k,label])=>
      <button key={k} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);movement.current[k]=true;}}
        onPointerUp={()=>movement.current[k]=false} onPointerCancel={()=>movement.current[k]=false}>{label}</button>)}</div>
    <div className="interior-hint">Return to the entrance and press E, or use Exit building.</div>
  </div>;
}
