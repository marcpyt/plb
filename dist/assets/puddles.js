// Poziom wody wynika z zamkniętej niecki na tej samej siatce co teren i fizyka.
export function terrainPuddles(track) {
  const {heights:h, dist, data, roadHalf, P} = track;
  const w = Math.round(Math.sqrt(h.length)), cell = data.size / (w-1), half = data.size/2;
  const x = i => (i%w)*cell-half, z = i => Math.floor(i/w)*cell-half;
  const edges = [1,1-w,-w,-1,w-1,w]; // przekątna jak w heightTri
  const radius = 2.3, margin = Math.ceil(radius/cell)+1, hollows = [], result = [];
  function fill(seed, level) {
    const wet = new Set([seed]);
    for (const i of wet) {
      if ((x(i)-x(seed))**2+(z(i)-z(seed))**2 > radius**2 || dist[i]>roadHalf+.25) return;
      for (const d of edges) if (h[i+d]<level) wet.add(i+d);
    }
    return wet;
  }
  for (let k=margin*w; k<h.length-margin*w; k++) {
    if (dist[k]>roadHalf-.55 || k%w<margin || k%w>=w-margin) continue;
    if (edges.some(d=>h[k+d]<h[k] || (d<0 && h[k+d]===h[k]))) continue;
    const cx=x(k), cz=z(k);
    if ((cx-P[0].x)**2+(cz-P[0].z)**2<18**2) continue;
    // Odrzucamy niecki z odpływem i zbyt rozległe rozlewiska.
    for (const depth of [.065,.045,.025]) {
      const level=h[k]+depth, wet=fill(k,level);
      if (!wet || wet.size*cell*cell>8) continue;
      if (wet.size*cell*cell>=.55) hollows.push({cx,cz,wet,level,score:depth*Math.sqrt(wet.size)});
      break;
    }
  }
  hollows.sort((a,b)=>b.score-a.score);
  for (const {cx,cz,wet,level} of hollows) {
    if (result.some(p=>(cx-p.cx)**2+(cz-p.cz)**2<50**2)) continue;
    const position=[], uv=[], index=[], vertices=new Map();
    function vertex(i) {
      if (!vertices.has(i)) {
        vertices.set(i,position.length/3);
        position.push(x(i),level,z(i));
        uv.push(.5+.5*Math.max(0,1-(level-h[i])/.04),.5);
      }
      return vertices.get(i);
    }
    // Jeden płaski trójkąt na każdą zalaną ścianę. Brzegi zasłania sam teren.
    for (const i of wet) for (let j=0;j<6;j++) {
      const a=i+edges[j], b=i+edges[(j+1)%6];
      if ((a<i && wet.has(a)) || (b<i && wet.has(b))) continue;
      index.push(vertex(i),vertex(a),vertex(b));
    }
    function depthAt(px,pz) {
      if ((px-cx)**2+(pz-cz)**2>(radius+cell*1.42)**2) return 0;
      const u=(px+half)/cell, v=(pz+half)/cell, col=Math.floor(u), row=Math.floor(v);
      const i=row*w+col, corner=u-col+v-row<=1 ? i : i+w+1;
      if (!wet.has(corner) && !wet.has(i+1) && !wet.has(i+w)) return 0;
      return Math.max(0,Math.min(1,(level-track.heightTri(px,pz))/.065));
    }
    result.push({type:"puddle",cx,cz,order:result.length,visible:true,position,uv,index,depthAt});
    if (result.length>=Math.min(6,Math.floor(track.length/100))) break;
  }
  return result;
}
