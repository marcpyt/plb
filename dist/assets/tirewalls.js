import { es as Geometry, po as Attribute, il as Instances, L as Material, F as Color, _r as Matrix, xn as Rotation, P as Vector, uu as Box } from "./engine.js";

// Przekrój opony leżącej na boku. Promień i szerokość dostaje każda instancja.
// Ciemniejszy otwór, barki i rowek pośrodku bieżnika są częścią tej samej siatki.
function tireGeometry(top){
  const profile=[[.49,-.4,.28],[.75,-.5,.57],[.94,-.42,.85],[1,-.28,1],[1,-.055,.94],
    [.975,0,.49],[1,.055,.94],[1,.28,1],[.94,.42,.87],[.75,.5,.75],[.49,.4,.45],[.46,.26,.23],[.46,-.26,.2]];
  // Objęte stosem opony mają uproszczone barki i wnętrze.
  if(!top)profile.splice(0,profile.length,[.52,-.5,.21],[.91,-.44,.63],[1,-.28,1],[1,.28,1],[.91,.44,.63],[.52,.5,.21]);
  const n=top?14:10,m=profile.length,xyz=[],rgb=[],faces=[];
  for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n;
    for(let j=0;j<m;j++){
      const [radius,y,c]=profile[j];
      xyz.push(radius*Math.cos(a),y,radius*Math.sin(a));
      rgb.push(c,c,c);
      const u=i*m+j,v=((i+1)%n)*m+j,d=(j+1)%m-j;
      faces.push(u,u+d,v,v,u+d,v+d);
    }
  }
  const geo=new Geometry();
  geo.setAttribute("position",new Attribute(xyz,3));
  geo.setAttribute("color",new Attribute(rgb,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  return geo;
}
function sequence(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// Rozstaw co ok. 76 cm wzdłuż całej łamanej. Drobne odchylenia są takie same
// dla wszystkich graczy, także po odwróceniu kierunku wyścigu.
export function wallStacks(track){
  const rand=sequence(937), stacks=[];
  for(const line of track.data.barriers){
    const arc=[0];
    for(let k=1;k<line.length;k++){
      arc.push(arc[k-1]+Math.hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1]));
    }
    const length=arc.at(-1), count=Math.ceil(length/.76);
    for(let i=0,k=1;i<=count;i++){
      const d=length*i/count;
      while(k<line.length-1 && arc[k]<d)k++;
      const [ax,az]=line[k-1], dx=line[k][0]-ax,dz=line[k][1]-az, len=arc[k]-arc[k-1];
      const t=(d-arc[k-1])/len, jitter=(rand()-.5)*.11/len;
      const x=ax+dx*t+dz*jitter,z=az+dz*t-dx*jitter;
      if(stacks.some(p=>(p.x-x)**2+(p.z-z)**2<.54**2))continue; // wspólne końce i rozwidlenia
      const layers=rand()>.72?5:4, height=layers===5?.926+rand()*.07:.81+rand()*.119;
      stacks.push({x,z,base:track.heightTri(x,z),height,layers,radius:.393+rand()*.026});
    }
  }
  return stacks;
}
export function installWalls(track,scene,physics,world,types,surface){
  const stacks=wallStacks(track),rand=sequence(581);
  const rubber=new Material({vertexColors:true,roughness:.93});
  const tops=new Instances(tireGeometry(true),rubber,stacks.length);
  const lower=new Instances(tireGeometry(false),rubber,stacks.reduce((sum,p)=>sum+p.layers-1,0));
  const transform=new Matrix(),pos=new Vector(),size=new Vector(),axis=new Vector(),rotation=new Rotation(),color=new Color();
  const colors=[0x302f2c,0x353433,0x292a2a,0x393834,0x242526,0x353637];
  let upperIndex=0,lowerIndex=0;
  for(const {x,z,base,height:h,layers,radius:r} of stacks){
    const lift=h/layers,lean=(rand()-.5)*.075,tilt=(rand()-.5)*.075;
    const stripe=rand()<.067;
    for(let j=0;j<layers;j++){
      const t=j/(layers-1),radius=r*(.974+rand()*.052);
      pos.set(x+lean*t+(rand()-.5)*.03,base+(j+.5)*lift,z+tilt*t+(rand()-.5)*.03);
      size.set(radius,lift*1.03,radius);
      rotation.setFromAxisAngle(axis.set(rand()-.5,0,rand()-.5).normalize(),(rand()-.5)*.07);
      const top=j===layers-1,tires=top?tops:lower,index=top?upperIndex++:lowerIndex++;
      tires.setMatrixAt(index,transform.compose(pos,rotation,size));
      tires.setColorAt(index,color.setHex(stripe && j===layers-2?0xc2bca8:colors[Math.floor(rand()*colors.length)]));
    }
    // Jeden nieruchomy walec na stos, zagłębiony w podłożu o 10 cm.
    const shape=physics.ColliderDesc.cylinder((h+.1)/2,r)
      .setTranslation(x+lean*.5,base+(h-.1)/2,z+tilt*.5).setFriction(.52).setRestitution(.18);
    types.set(world.createCollider(shape).handle,"tireWall");
  }
  for(const tires of [tops,lower]){
    tires.castShadow=tires.receiveShadow=true;
    scene.add(tires);
  }

  // Niewielkie odłamki tylko na oznaczonych płatach gruzu.
  const bits=new Instances(new Box(1,1,1),new Material({roughness:1}),950);
  const palette=[0x857867,0x746e64,0xaca394,0x686258,0x70665c];
  let used=0;
  for(const p of track.P){
    for(let j=0;j<11 && used<950;j++){
      const x=p.x+(rand()-.5)*9,z=p.z+(rand()-.5)*9;
      if(surface.rubble[surface.at(x,z)]/255<.45+rand()*.45)continue;
      const length=.045+.145*rand()**2;
      size.set(length,.018+length*.23,length*(.55+rand()*.37));
      pos.set(x,track.heightTri(x,z)+.004,z);
      rotation.setFromAxisAngle(axis.set(rand()*.18,1,rand()*.18).normalize(),rand()*6.28);
      bits.setMatrixAt(used,transform.compose(pos,rotation,size));
      bits.setColorAt(used++,color.setHex(palette[Math.floor(rand()*palette.length)]));
    }
  }
  bits.count=used;
  bits.receiveShadow=true;
  if(used)scene.add(bits);
}
