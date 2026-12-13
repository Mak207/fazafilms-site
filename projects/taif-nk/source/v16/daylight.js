import * as T from 'three'
import {Sky} from 'three/addons/objects/Sky.js'
export function daylightEnvironment(renderer){
 const sky=new Sky(),scene=new T.Scene();sky.scale.setScalar(1000);scene.add(sky);
 const u=sky.material.uniforms;u.turbidity.value=3.0;u.rayleigh.value=1.35;u.mieCoefficient.value=.003;u.mieDirectionalG.value=.77;
 u.sunPosition.value.set(-.65,.85,.4).normalize();
 // The lower hemisphere is the industrial yard, not another bright sky.
 // Broad neutral structures give metal legible reflections without introducing
 // invented objects into the visible plant model.
 const ground=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshBasicMaterial({color:0x303b37}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-4;scene.add(ground);
 const masses=[];
 for(const [x,z,w,h,d,color]of [[-65,-20,28,21,75,0x263336],[48,-72,75,25,25,0x435252],[78,45,20,16,52,0x344746]]){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));m.position.set(x,h/2-4,z);scene.add(m);masses.push(m);
 }
 const p=new T.PMREMGenerator(renderer),target=p.fromScene(scene,.035,.1,2200);p.dispose();sky.geometry.dispose();sky.material.dispose();
 for(const m of [ground,...masses]){m.geometry.dispose();m.material.dispose()}
 return target.texture;
}
