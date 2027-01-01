import * as T from 'three';
// Lightweight original procedural student; dimensions in metres, facing local -Z.
export function makeStudent() {
  const root=new T.Group(), body=new T.Group(); root.add(body);
  const mats=[]; const mat=(c)=>{const m=new T.MeshStandardMaterial({color:c,roughness:.78});mats.push(m);return m;};
  const skin=mat('#ad7655'), hair=mat('#211c20'), shirt=mat('#337aa0'), pants=mat('#263349'), shoe=mat('#20262d'), bag=mat('#80513c'), white=mat('#e4e8e6');
  const geos=[];
  const part=(parent,geo,m,x,y,z)=>{geos.push(geo);const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;};
  const box=(p,m,x,y,z,w,h,d)=>part(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  const sphere=(p,m,x,y,z,a,b,c)=>{const o=part(p,new T.SphereGeometry(1,12,10),m,x,y,z);o.scale.set(a,b,c);return o;};
  box(body,shirt,0,1.17,0,.46,.52,.24);box(body,pants,0,.88,0,.37,.2,.23);
  sphere(body,skin,0,1.57,-.01,.145,.19,.145);sphere(body,hair,0,1.68,.025,.155,.12,.15);
  box(body,bag,0,1.19,.18,.34,.4,.17);box(body,white,0,1.39,.01,.19,.05,.22);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const leg=new T.Group();leg.position.set(side*.105,.86,0);body.add(leg);legs.push(leg);
    box(leg,pants,0,-.36,0,.16,.68,.18);box(leg,shoe,0,-.76,-.045,.18,.14,.31);
    const arm=new T.Group();arm.position.set(side*.29,1.39,0);body.add(arm);arms.push(arm);
    box(arm,shirt,0,-.17,0,.16,.34,.19);box(arm,skin,0,-.42,0,.12,.22,.13);
  }
  return {root,animate(t,moving){const s=moving?Math.sin(t*9)*.55:0;legs[0].rotation.x=s;legs[1].rotation.x=-s;arms[0].rotation.x=-s*.7;arms[1].rotation.x=s*.7;body.position.y=moving?Math.abs(Math.sin(t*9))*.025:0;},dispose(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}};
}
