// Klasyfikacja orientacyjna w pikselach ortofotomapy. Na płycie zacieniony beton
// pozostaje betonem. Materiał luźny wyznaczamy z przebiegu dróg, barwy i rzeźby.
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(a,b,v){
  const t=clamp((v-a)/(b-a));
  return t*t*(3-2*t);
}
// Kontur placu. Pomijamy wyspy drzew w środku i po północnej stronie.
const apron=[[579,545],[644,500],[672,451],[656,390],[695,419],[753,447],[837,424],
 [906,396],[971,381],[1064,652],[872,743],[814,783],[775,739],[719,722],[652,706],[610,651]];
const island=[[634,540],[656,529],[683,538],[704,570],[729,623],[761,696],[714,681],[672,653],[649,606]];
const islands2025=[[682,639],[704,617],[730,613],[747,646],[755,689],[735,692],[698,677]];
function inside(poly,x,y){
  let odd=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j];
    if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a)odd=!odd;
  }
  return odd;
}
// [środek, półosie, obrót, krycie]. Nanos na spoinach i w bramach placu,
// rozsypany gruz na krawędziach ubytków, grunt na drodze wokół lasku.
const dust=[
 [264,462,20,47,.23,.69],[321,405,54,13,-.25,.48],[451,382,46,16,-.32,.56],
 [589,331,41,12,.2,.56],[672,398,32,14,1.14,.66],[302,632,34,12,-.83,.72],
 [432,946,52,15,-.07,.62],[512,974,27,17,.47,.86],[802,879,34,15,-.93,.7],
 [851,742,38,12,-.75,.65],[988,665,42,10,-.44,.45],[951,395,39,12,1.27,.46]
];
const debris=[
 [306,400,24,7,-.34,.73],[284,537,18,8,.69,.78],[299,650,20,9,-.85,.85],
 [416,934,23,9,.33,.79],[469,950,19,10,.2,.85],[497,965,17,6,.45,.72],
 [855,746,21,9,-.84,.85],[677,442,22,9,1.22,.71],[1006,626,23,8,1.16,.65]
];
function brush(dest,strokes){
  for(const [x,y,a,b,angle,value] of strokes){
    const c=Math.cos(angle),s=Math.sin(angle),r=Math.ceil(Math.max(a,b))+4;
    for(let v=y-r;v<=y+r;v++)for(let u=x-r;u<=x+r;u++){
      const i=v*1281+u,dx=u-x,dy=v-y;
      const d=((dx*c+dy*s)/a)**2+((dy*c-dx*s)/b)**2;
      if(d<1)dest[i]=Math.max(dest[i],Math.round(255*value*(1-smooth(.09,1,d))));
    }
  }
}
export function wrakiSurface(track,image){
  const w=1281, n=w*w, road=new Uint8Array(n),earth=new Uint8Array(n),rubble=new Uint8Array(n);
  const old=track.data.historical;
  const h=track.heights;
  let pixels;
  if(image){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=1280;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image,0,0,1280,1280);
    pixels=ctx.getImageData(0,0,1280,1280).data;
  }
  brush(earth,dust);
  brush(rubble,debris);
  if(old){
    brush(earth,[[649,521,30,18,-.4,.85],[728,565,45,13,1.19,.67],[847,607,50,12,1.3,.79],
      [899,517,26,10,1.12,.72],[701,689,34,9,.44,.74]]);
    brush(rubble,[[647,521,16,10,.3,.76],[745,605,27,9,1.16,.88],[796,626,16,9,-.7,.74],
      [877,649,26,12,1.3,.88],[916,548,32,8,1.27,.9],[995,575,26,8,1.21,.69]]);
  }else{
    brush(earth,[[609,572,48,13,1.3,.58],[684,611,42,18,-.51,1],[761,574,44,12,-.65,.53],
      [896,561,40,9,1.23,.54],[737,704,28,12,.27,.54],[1003,586,53,12,1.25,.55]]);
    brush(rubble,[[694,613,24,9,-.59,.94],[644,583,20,9,.02,.69],[859,582,28,8,1.21,.82],
      [951,554,15,7,1.25,.72],[1004,610,27,10,1.15,.88],[744,694,21,9,.44,.84]]);
  }
  for(let v=245;v<=1035;v++)for(let u=189;u<=1100;u++){
    const i=v*w+u,d=track.dist[i];
    const pad=u>575 && v>375 && v<785 && inside(apron,u,v) && !inside(old?island:islands2025,u,v);
    if(!pad && d>5.1)continue;
    const west=smooth(604,687,v)*(1-smooth(905,945,v))*(1-smooth(364,453,u));
    const south=smooth(461,532,u)*(1-smooth(855,878,u))*smooth(698,815,v);
    const north=smooth(334,477,u)*(1-smooth(606,686,u))*(1-smooth(365,412,v));
    const verge=Math.max(west,south,north*.45);
    const off=4*(v*1280+u);
    const red=pixels?pixels[off]:203,green=pixels?pixels[off+1]:201,blue=pixels?pixels[off+2]:193;
    const warm=smooth(11,37,red-blue)*smooth(62,157,red);
    const gravel=Math.abs(h[i]-.25*(h[i-4]+h[i+4]+h[i-4*w]+h[i+4*w]));
    const rough=smooth(.018,.103,gravel);
    const noise=Math.sin(u*.39+Math.cos(v*.32))*Math.cos(v*.61+.1*u);
    const broken=clamp(rubble[i]/255*(.93+.26*noise)+rough*(pad?.51:.43));
    const loose=Math.max(west*.96,south*.84,north*.39,earth[i]/255);
    const soil=clamp(loose*(.97+.1*noise)+warm*(pad?.15:.37)+rough*.18);
    const slab=pad && !(green>red+6 && green>blue+8);
    const width=track.roadHalf-verge*1.41;
    const lane=1-smooth(width-.4,width+1.17+.19*noise,d);
    road[i]=Math.round(255*Math.max(lane,slab?1:0));
    earth[i]=Math.round(255*soil*(1-broken));
    rubble[i]=Math.round(255*broken);
  }
  const at=(x,z)=>Math.max(0,Math.min(1280,Math.round(640+z*4)))*w+Math.max(0,Math.min(1280,Math.round(640+x*4)));
  return {at,road,earth,rubble,
    concrete(x,z){
      const i=at(x,z);
      return road[i]>127 && earth[i]+rubble[i]<115;
    },
    grip(x,z,asphalt,dirt){
      const i=at(x,z), coverage=road[i]/255, gravel=rubble[i]/255,soil=earth[i]/255;
      const mix=asphalt*(1-soil-gravel)+dirt*(soil+.81*gravel);
      return dirt+(mix-dirt)*coverage;
    }
  };
}
