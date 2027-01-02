// Synteza na bieżąco z fazy wału korbowego. Jeden okres = 720 stopni obrotu wału.
// Niezależny tor audio nie pobiera mikrofonu i nie trafia do połączenia głosowego.
function pulses(ctx,cfg,hot){
  const n=128,cosine=new Float32Array(n),sine=new Float32Array(n);
  const six=cfg.layout==="V6",twin=cfg.layout==="V2",diesel=cfg.layout==="diesel";
  const timing=twin?[0,.375]:six?[0,1/6,2/6,3/6,4/6,5/6]:[0,.25,.5,.75];
  for(let k=1;k<n;k++){
    // Różne długości kolektorów dla cylindrów w dwóch rzędach.
    const slope=hot?.038:.088, rolloff=Math.exp(-k*slope/cfg.tone);
    const shape=rolloff*(1-Math.exp(-k*.48))*(1+.18*Math.cos(.53*k/cfg.tone));
    for(let i=0;i<timing.length;i++){
      const bank=i%2,delay=(six?.006:twin?.008:diesel?.003:.0018)*bank;
      const level=(1-(six?.28:.12)*bank)*(1+.09*Math.sin(i*1.72+cfg.tone*3));
      const phase=2*Math.PI*k*(timing[i]+delay)+Math.atan(k*.24);
      cosine[k]+=level*shape*Math.cos(phase);
      sine[k]+=level*shape*Math.sin(phase);
    }
  }
  return ctx.createPeriodicWave(cosine,sine);
}
export function createMotorAudio(){
  let ctx,output,voice,loudness=.46,enabled=true;
  const set=(param,value,time=.028)=>param.setTargetAtTime(value,ctx.currentTime,time);
  function master(){
    if(output)set(output.gain,enabled&&!document.hidden?loudness:0,.02);
  }
  function unlock(){
    try{
      if(!ctx){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)return false;
        ctx=new AC();
        const guard=ctx.createDynamicsCompressor();
        guard.threshold.value=-13;guard.ratio.value=5;guard.attack.value=.005;guard.release.value=.13;
        output=ctx.createGain();output.gain.value=0;
        output.connect(guard).connect(ctx.destination);master();
      }
      if(ctx.state!=="running")ctx.resume().catch(()=>{});
      return true;
    }catch{return false}
  }
  function drop(){
    if(!voice)return;
    const old=voice;voice=null;
    old.bus.gain.cancelScheduledValues(ctx.currentTime);
    set(old.bus.gain,0,.012);
    for(const node of old.sources)node.stop(ctx.currentTime+.09);
    setTimeout(()=>old.bus.disconnect(),170);
  }
  function create(cfg){
    const sources=[];
    function gain(parent,level=0){
      const o=ctx.createGain();o.gain.value=level;o.connect(parent);return o;
    }
    function filter(parent,mode,hz,q){
      const o=ctx.createBiquadFilter();o.type=mode;o.frequency.value=hz;o.Q.value=q;
      o.connect(parent);return o;
    }
    const bus=gain(output),body=filter(bus,"lowpass",3800,.52);
    const band=filter(body,"highpass",34,.57);
    function osc(parent,wave,hz){
      const o=ctx.createOscillator();
      if(typeof wave==="string")o.type=wave;else o.setPeriodicWave(wave);
      const volume=gain(parent);o.frequency.value=hz;o.connect(volume);o.start();sources.push(o);
      return {hz:o.frequency,amp:volume.gain};
    }
    const low=filter(band,"lowpass",620,.75),high=filter(band,"lowpass",2100,.9);
    const soft=osc(low,pulses(ctx,cfg,false),cfg.idle/120);
    const open=osc(high,pulses(ctx,cfg,true),cfg.idle/120);
    const rumble=osc(band,"sine",cfg.idle/30);
    const intake=filter(band,"bandpass",460,1.5);
    const chatter=filter(body,"bandpass",1900,2.4);
    const suction=gain(intake),rattle=gain(chatter);
    const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),y=noise.getChannelData(0);
    for(let i=0;i<y.length;i++)y[i]=Math.random()*2-1;
    const air=ctx.createBufferSource();air.buffer=noise;air.loop=true;
    air.connect(suction);air.connect(rattle);air.start();sources.push(air);
    // Odgłos zaworów i wtrysku jest modulowany częstotliwością zapłonów.
    const valves=osc(rattle.gain,"triangle",30);
    const blower=osc(body,"sine",400),turbo=osc(body,"sine",700);
    const gear=osc(body,"sine",300);
    return {cfg,bus,body,soft,open,low,high,rumble,intake,suction,rattle,valves,blower,turbo,gear,sources};
  }
  function play(d,cockpit=false){
    if(!ctx||!enabled||document.hidden||!d){drop();return}
    const cfg=d.cfg;
    if(voice?.cfg!==cfg){drop();voice=create(cfg)}
    const a=voice,l=d.load,frac=d.rpm/cfg.limit,t=ctx.currentTime;
    const diesel=cfg.layout==="diesel",bike=cfg.layout==="bike",v2=cfg.layout==="V2";
    const wobble=(.003+.010*(1-l)*(1-frac))*(Math.sin(t*21)+.43*Math.sin(t*48.1));
    const rpm=d.rpm*(1+wobble),cycle=rpm/120;
    const firing=cycle*(v2?2:cfg.layout==="V6"?6:4);
    set(a.bus.gain,(cockpit?.84:1)*(d.limiting?.57:1)*(.73+.24*frac),.016);
    set(a.body.frequency,cockpit?2450:6200);
    set(a.soft.hz,cycle,.018);set(a.open.hz,cycle,.018);
    set(a.low.frequency,330+cfg.tone*(rpm*.115+100*l));
    set(a.high.frequency,560+cfg.tone*(rpm*.28+1250*l));
    set(a.soft.amp,.46+.20*(1-l)+.08*Math.sin(t*13.9)*(1-frac));
    set(a.open.amp,.14+l*.76+.22*frac);
    set(a.rumble.hz,v2?cycle*2:firing);set(a.rumble.amp,.12+.12*l+.06*(1-frac));
    set(a.intake.frequency,250+cfg.tone*(370*frac+firing*.6));
    set(a.suction.gain,.04+.18*l+.07*frac);
    set(a.valves.hz,firing);set(a.valves.amp,diesel?.29:.054);
    set(a.rattle.gain,(diesel?.17:bike?.062:.036)*(.74+.65*l));
    const belt=cfg.charge==="super"?1:cfg.charge==="twin"?Math.max(0,1.1-frac*1.22):0;
    set(a.blower.hz,290+rpm*.274);set(a.blower.amp,belt*(.012+.052*l)*frac);
    set(a.turbo.hz,610+1890*d.boost+frac*370,.09);
    set(a.turbo.amp,d.boost*(diesel?.032:.019),.073);
    set(a.gear.hz,140+Math.abs(d.shaft)*28+rpm*.08);
    set(a.gear.amp,(d.reverse?.065:cfg.box==="SEQ"?.029:cfg.box==="CVT"?.021:.008)*Math.min(1,d.shaft/6));
  }
  document.addEventListener("visibilitychange",()=>{master();if(document.hidden)drop()});
  window.addEventListener("pagehide",drop);
  return {unlock,play,stop:drop,setVolume(v){loudness=v;master()},
    enable(v){enabled=v;if(!v)drop();master()}};
}
