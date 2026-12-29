// node works-look.mjs site hand pattern zoom w h x y out [new|public|before|old|terrain] [ss]
import {site} from './ground.mjs';import {plan} from './plan.mjs';import {build} from './world.mjs';import {render} from './cast.mjs';
import {camera} from '../buildings/camera.mjs';import {png} from '../buildings/image.mjs';
const [id,hand,pattern,zoom,w,h,x,y,out,mode='new',ss=2]=process.argv.slice(2),g=site(id);
const reserves=id==='north'?[{center:[330,257],radius:23}]:[];
const P=mode==='terrain'?null:plan(g,hand,pattern,{vector:true,player:{protectedRoutes:true,streetSplines:true,reserves,earthworks:mode!=='old'&&mode!=='before'}});
const world=build(g,mode==='public'||mode==='old'?{...P,lots:[]}:P,{bare:mode==='new'||mode==='before'}),cam=camera(0,+zoom),z=g.h.at(+x,+y);
const u=x*cam.right[0]+y*cam.right[1],v=x*cam.up[0]+y*cam.up[1]+z*cam.up[2];
png(out,await render(world,{u0:u-w/2/cam.ppm,v1:v+h/2/cam.ppm,w:+w,h:+h},cam,{ss:+ss,threads:3}));
