// Diagnostic close-up of the proposed public works without private buildings.
import {build} from './world.mjs';
import {camera,dot} from '../buildings/camera.mjs';
import {png} from '../buildings/image.mjs';
import {render} from './cast.mjs';
export async function crossingView(g,P,file) {
  const world=build(g,{...P,lots:[]}),cam=camera(0,5);
  const {pts:[a,b],bridge}=P.net.edges.find(e=>e.bridge);
  const target=[(a[0]+b[0])/2,(a[1]+b[1])/2,(bridge.z0+bridge.z1)/2];
  const w=980,h=460,u0=dot(target,cam.right)-w/2/cam.ppm,v1=dot(target,cam.up)+h/2/cam.ppm;
  png(file,await render(world,{u0,v1,w,h},cam,{ss:2,threads:3}));
}
